import { AD_UNITS } from "@/constants/admob";
import {
  canRequestAds,
  getAdRequestOptions,
  getGoogleMobileAdsModule,
  getLastFullScreenAdClosedAt,
  initializeMobileAds,
  isFullScreenAdShowing,
  recordAdPaidEvent,
  releaseFullScreenAd,
  tryAcquireFullScreenAd,
  type GoogleMobileAdsModule,
} from "@/lib/googleMobileAds";
import { logger } from "@/lib/logger";

// Balanced cooldown: protects retention while capturing high-eCPM full-screen impressions.
const INTERSTITIAL_COOLDOWN_MS = 6 * 60 * 1000;
const INTERSTITIAL_LOAD_TIMEOUT_MS = 4500;

type LoadedInterstitial = ReturnType<GoogleMobileAdsModule["InterstitialAd"]["createForAdRequest"]>;

let preloadedAd: LoadedInterstitial | null = null;
let preloading = false;
let cleanupPreload: (() => void) | null = null;
let lastShownAt = 0;

function clearPreloaded(): void {
  cleanupPreload?.();
  cleanupPreload = null;
  preloadedAd = null;
}

/** Preload one interstitial in the background so shows are instant (0ms wait). */
export async function preloadInterstitialAd(): Promise<void> {
  if (preloading || preloadedAd) return;
  const ads = getGoogleMobileAdsModule();
  if (!ads || !AD_UNITS.INTERSTITIAL) return;

  preloading = true;
  try {
    await initializeMobileAds();
    if (!canRequestAds()) {
      preloading = false;
      return;
    }

    const ad = ads.InterstitialAd.createForAdRequest(AD_UNITS.INTERSTITIAL, getAdRequestOptions());
    const subs: (() => void)[] = [];
    const unsubscribeAll = () => subs.splice(0).forEach((fn) => fn());

    subs.push(
      ad.addAdEventListener(ads.AdEventType.LOADED, () => {
        preloadedAd = ad;
        preloading = false;
      })
    );
    subs.push(
      ad.addAdEventListener(ads.AdEventType.ERROR, () => {
        unsubscribeAll();
        if (preloadedAd === ad) clearPreloaded();
        preloading = false;
      })
    );
    subs.push(
      ad.addAdEventListener(ads.AdEventType.PAID, (event) => {
        if (event && typeof event === "object" && "value" in event) {
          recordAdPaidEvent("interstitial", AD_UNITS.INTERSTITIAL, event as { currency: string; precision: number; value: number });
        }
      })
    );

    cleanupPreload = unsubscribeAll;
    ad.load();
  } catch (error) {
    logger.warn("[Ads] Interstitial preload failed:", error);
    preloading = false;
  }
}

/** Show a frequency-capped interstitial on natural completion boundaries without interrupting playback. */
export async function maybeShowInterstitialAd(): Promise<boolean> {
  await initializeMobileAds();
  if (isFullScreenAdShowing()) return false;
  const now = Date.now();
  const lastAnyFullScreen = Math.max(lastShownAt, getLastFullScreenAdClosedAt());
  if (lastAnyFullScreen > 0 && now - lastAnyFullScreen < INTERSTITIAL_COOLDOWN_MS) {
    if (!preloadedAd) void preloadInterstitialAd();
    return false;
  }

  const ads = getGoogleMobileAdsModule();
  if (!ads || !AD_UNITS.INTERSTITIAL) return false;

  // Fast path: show already-preloaded interstitial instantly!
  if (preloadedAd) {
    if (!tryAcquireFullScreenAd()) return false;
    const ad = preloadedAd;
    clearPreloaded();
    return await new Promise<boolean>((resolve) => {
      let finished = false;
      const subs: (() => void)[] = [];
      const guardTimer = setTimeout(() => finish(true), 60000);
      const finish = (shown: boolean) => {
        if (finished) return;
        finished = true;
        clearTimeout(guardTimer);
        subs.splice(0).forEach((fn) => fn());
        releaseFullScreenAd(shown);
        if (shown) lastShownAt = Date.now();
        void preloadInterstitialAd();
        resolve(shown);
      };
      subs.push(ad.addAdEventListener(ads.AdEventType.CLOSED, () => finish(true)));
      subs.push(ad.addAdEventListener(ads.AdEventType.ERROR, () => finish(false)));
      void Promise.resolve()
        .then(() => ad.show())
        .catch((error) => {
          logger.warn("[Ads] Preloaded interstitial show() failed", error);
          finish(false);
        });
    });
  }

  // Fallback on-demand load if preload wasn't ready yet.
  if (!tryAcquireFullScreenAd()) return false;
  try {
    return await new Promise<boolean>((resolve) => {
      let finished = false;
      const subscriptions: (() => void)[] = [];
      let timer: ReturnType<typeof setTimeout>;

      const finish = (shown: boolean) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        subscriptions.splice(0).forEach((unsubscribe) => unsubscribe());
        releaseFullScreenAd(shown);
        if (shown) lastShownAt = Date.now();
        void preloadInterstitialAd();
        resolve(shown);
      };

      timer = setTimeout(() => finish(false), INTERSTITIAL_LOAD_TIMEOUT_MS);

      void (async () => {
        try {
          await initializeMobileAds();
          if (finished || !canRequestAds()) {
            finish(false);
            return;
          }
          const ad = ads.InterstitialAd.createForAdRequest(AD_UNITS.INTERSTITIAL, getAdRequestOptions());
          subscriptions.push(
            ad.addAdEventListener(ads.AdEventType.LOADED, () => {
              if (finished) return;
              clearTimeout(timer);
              timer = setTimeout(() => finish(true), 60000);
              void Promise.resolve()
                .then(() => ad.show())
                .catch((error) => {
                  logger.warn("[Ads] Interstitial ad could not be shown", error);
                  finish(false);
                });
            })
          );
          subscriptions.push(
            ad.addAdEventListener(ads.AdEventType.PAID, (event) => {
              if (event && typeof event === "object" && "value" in event) {
                recordAdPaidEvent("interstitial", AD_UNITS.INTERSTITIAL, event as { currency: string; precision: number; value: number });
              }
            })
          );
          subscriptions.push(ad.addAdEventListener(ads.AdEventType.CLOSED, () => finish(true)));
          subscriptions.push(ad.addAdEventListener(ads.AdEventType.ERROR, () => finish(false)));
          ad.load();
        } catch (error) {
          logger.warn("[Ads] Interstitial ad request failed", error);
          finish(false);
        }
      })();
    });
  } catch {
    releaseFullScreenAd(false);
    return false;
  }
}

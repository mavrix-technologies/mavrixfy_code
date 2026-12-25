import { AD_UNITS } from "@/constants/admob";
import {
  canRequestAds,
  getAdRequestOptions,
  getGoogleMobileAdsModule,
  initializeMobileAds,
  isFullScreenAdShowing,
  recordAdPaidEvent,
  releaseFullScreenAd,
  tryAcquireFullScreenAd,
  type GoogleMobileAdsModule,
} from "@/lib/googleMobileAds";
import { logger } from "@/lib/logger";

export type RewardResult = "earned" | "unavailable" | "cancelled" | "failed";

type LoadedRewarded = ReturnType<GoogleMobileAdsModule["RewardedAd"]["createForAdRequest"]>;

let preloadedAd: LoadedRewarded | null = null;
let preloading = false;
let cleanupPreload: (() => void) | null = null;

function clearPreloaded(): void {
  cleanupPreload?.();
  cleanupPreload = null;
  preloadedAd = null;
}

/** Preload one rewarded video ad so downloads / quality unlocks play immediately. */
export async function preloadRewardedAd(): Promise<void> {
  if (preloading || preloadedAd) return;
  const ads = getGoogleMobileAdsModule();
  if (!ads || !AD_UNITS.REWARDED) return;

  preloading = true;
  try {
    await initializeMobileAds();
    if (!canRequestAds()) {
      preloading = false;
      return;
    }

    const ad = ads.RewardedAd.createForAdRequest(AD_UNITS.REWARDED, getAdRequestOptions());
    const subs: (() => void)[] = [];
    const unsubscribeAll = () => subs.splice(0).forEach((fn) => fn());

    subs.push(
      ad.addAdEventListener(ads.RewardedAdEventType.LOADED, () => {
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
          recordAdPaidEvent("rewarded", AD_UNITS.REWARDED, event as { currency: string; precision: number; value: number });
        }
      })
    );

    cleanupPreload = unsubscribeAll;
    ad.load();
  } catch (error) {
    logger.warn("[Ads] Rewarded preload failed:", error);
    preloading = false;
  }
}

export async function runRewardedAd(): Promise<RewardResult> {
  await initializeMobileAds();
  if (isFullScreenAdShowing()) return "cancelled";
  const ads = getGoogleMobileAdsModule();
  if (!ads || !AD_UNITS.REWARDED) return "unavailable";

  // Fast path: show preloaded rewarded ad immediately.
  if (preloadedAd) {
    if (!tryAcquireFullScreenAd()) return "cancelled";
    const ad = preloadedAd;
    clearPreloaded();
    return await new Promise<RewardResult>((resolve) => {
      let finished = false;
      let earned = false;
      const subs: (() => void)[] = [];
      const guardTimer = setTimeout(() => finish(earned ? "earned" : "failed"), 180000);
      const finish = (result: RewardResult) => {
        if (finished) return;
        finished = true;
        clearTimeout(guardTimer);
        subs.splice(0).forEach((fn) => fn());
        releaseFullScreenAd(result === "earned" || result === "cancelled");
        void preloadRewardedAd();
        resolve(result);
      };
      subs.push(ad.addAdEventListener(ads.RewardedAdEventType.EARNED_REWARD, () => { earned = true; }));
      subs.push(ad.addAdEventListener(ads.AdEventType.CLOSED, () => finish(earned ? "earned" : "cancelled")));
      subs.push(ad.addAdEventListener(ads.AdEventType.ERROR, () => finish("failed")));
      void Promise.resolve()
        .then(() => ad.show())
        .catch((error) => {
          logger.warn("[Ads] Preloaded rewarded ad show() failed", error);
          finish("failed");
        });
    });
  }

  if (!tryAcquireFullScreenAd()) return "cancelled";
  try {
    return await new Promise<RewardResult>((resolve) => {
      let finished = false;
      let earned = false;
      const subscriptions: (() => void)[] = [];
      let timer: ReturnType<typeof setTimeout>;
      const finish = (result: RewardResult) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        subscriptions.splice(0).forEach((unsubscribe) => unsubscribe());
        releaseFullScreenAd(result === "earned" || result === "cancelled");
        void preloadRewardedAd();
        resolve(result);
      };
      timer = setTimeout(() => finish("failed"), 10000);
      void (async () => {
        try {
          await initializeMobileAds();
          if (finished || !canRequestAds()) {
            finish("unavailable");
            return;
          }
          const ad = ads.RewardedAd.createForAdRequest(AD_UNITS.REWARDED, getAdRequestOptions());
          subscriptions.push(
            ad.addAdEventListener(ads.RewardedAdEventType.LOADED, () => {
              if (finished) return;
              clearTimeout(timer);
              timer = setTimeout(() => finish(earned ? "earned" : "failed"), 180000);
              void Promise.resolve()
                .then(() => ad.show())
                .catch((error) => {
                  logger.warn("[Ads] Rewarded ad could not be shown", error);
                  finish("failed");
                });
            })
          );
          subscriptions.push(
            ad.addAdEventListener(ads.AdEventType.PAID, (event) => {
              if (event && typeof event === "object" && "value" in event) {
                recordAdPaidEvent("rewarded", AD_UNITS.REWARDED, event as { currency: string; precision: number; value: number });
              }
            })
          );
          subscriptions.push(ad.addAdEventListener(ads.RewardedAdEventType.EARNED_REWARD, () => { earned = true; }));
          subscriptions.push(ad.addAdEventListener(ads.AdEventType.CLOSED, () => finish(earned ? "earned" : "cancelled")));
          subscriptions.push(ad.addAdEventListener(ads.AdEventType.ERROR, () => finish("failed")));
          ad.load();
        } catch (error) {
          logger.warn("[Ads] Rewarded ad request failed", error);
          finish("failed");
        }
      })();
    });
  } catch {
    releaseFullScreenAd(false);
    return "failed";
  }
}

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
import { logAdEvent, reportAdLoadFailure } from "./adDiagnostics";

const INTERSTITIAL_COOLDOWN_MS = 6 * 60 * 1000;
const INTERSTITIAL_EXPIRY_MS = 60 * 60 * 1000;
const INTERSTITIAL_WAIT_TIMEOUT_MS = 4500;

type LoadedInterstitial = ReturnType<GoogleMobileAdsModule["InterstitialAd"]["createForAdRequest"]>;

let currentAd: LoadedInterstitial | null = null;
let loadedAt = 0;
let isLoading = false;
let lastShownAt = 0;
let cleanupListeners: (() => void) | null = null;
const waiters = new Set<(ready: boolean) => void>();

function notifyWaiters(ready: boolean): void {
  waiters.forEach((cb) => cb(ready));
  waiters.clear();
}

function destroyHeldAd(): void {
  cleanupListeners?.();
  cleanupListeners = null;
  const held = currentAd;
  currentAd = null;
  loadedAt = 0;
  isLoading = false;
  if (held) {
    try {
      held.destroy();
    } catch {
      // Ignore already-destroyed errors.
    }
  }
}

function isAdAvailable(now = Date.now()): boolean {
  if (!currentAd || loadedAt <= 0) return false;
  if (now - loadedAt >= INTERSTITIAL_EXPIRY_MS || !currentAd.loaded) {
    destroyHeldAd();
    return false;
  }
  return true;
}

export function isInterstitialAdLoaded(): boolean {
  return isAdAvailable();
}

/** Preload one interstitial using the official direct InterstitialAd API (no retry storms). */
export async function preloadInterstitialAd(): Promise<void> {
  if (isLoading || isAdAvailable()) return;
  const ads = getGoogleMobileAdsModule();
  if (!ads || !AD_UNITS.INTERSTITIAL) return;

  isLoading = true;
  try {
    await initializeMobileAds();
    if (!canRequestAds()) {
      isLoading = false;
      notifyWaiters(false);
      return;
    }

    destroyHeldAd();
    isLoading = true;
    const ad = ads.InterstitialAd.createForAdRequest(AD_UNITS.INTERSTITIAL, getAdRequestOptions());
    currentAd = ad;

    cleanupListeners = ad.addAdEventsListener(({ type, payload }) => {
      if (currentAd !== ad) return;
      switch (type) {
        case ads.AdEventType.LOADED:
          loadedAt = Date.now();
          isLoading = false;
          logAdEvent("interstitial", `Loaded unit=${AD_UNITS.INTERSTITIAL}`);
          notifyWaiters(true);
          break;
        case ads.AdEventType.PAID:
          if (payload && typeof payload === "object" && "value" in payload) {
            recordAdPaidEvent("interstitial", AD_UNITS.INTERSTITIAL, payload as { currency: string; precision: number; value: number });
          }
          break;
        case ads.AdEventType.ERROR:
          reportAdLoadFailure("interstitial", AD_UNITS.INTERSTITIAL, payload);
          destroyHeldAd();
          notifyWaiters(false);
          break;
        default:
          break;
      }
    });

    logAdEvent("interstitial", `Loading unit=${AD_UNITS.INTERSTITIAL}`);
    ad.load();
  } catch (error) {
    reportAdLoadFailure("interstitial", AD_UNITS.INTERSTITIAL, error);
    destroyHeldAd();
    notifyWaiters(false);
  }
}

function waitForLoad(timeoutMs: number): Promise<boolean> {
  if (isAdAvailable()) return Promise.resolve(true);
  return new Promise<boolean>((resolve) => {
    let done = false;
    const finish = (ready: boolean) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      waiters.delete(finish);
      resolve(ready);
    };
    const timer = setTimeout(() => finish(false), timeoutMs);
    waiters.add(finish);
    if (!isLoading) void preloadInterstitialAd();
  });
}

async function presentHeldAd(): Promise<boolean> {
  if (!isAdAvailable() || !currentAd) return false;
  if (!tryAcquireFullScreenAd()) return false;

  const ads = getGoogleMobileAdsModule();
  if (!ads) {
    releaseFullScreenAd(false);
    return false;
  }

  const ad = currentAd;
  cleanupListeners?.();
  cleanupListeners = null;
  currentAd = null;
  loadedAt = 0;

  return await new Promise<boolean>((resolve) => {
    let finished = false;
    let unsubscribe: (() => void) | null = null;
    const finish = (shown: boolean) => {
      if (finished) return;
      finished = true;
      clearTimeout(guardTimer);
      unsubscribe?.();
      try {
        ad.destroy();
      } catch {
        // Ignore already-destroyed errors.
      }
      releaseFullScreenAd(shown);
      if (shown) lastShownAt = Date.now();
      void preloadInterstitialAd();
      resolve(shown);
    };

    const guardTimer = setTimeout(() => finish(true), 60_000);
    unsubscribe = ad.addAdEventsListener(({ type, payload }) => {
      if (type === ads.AdEventType.OPENED) {
        logAdEvent("interstitial", "Shown");
      } else if (type === ads.AdEventType.CLOSED) {
        finish(true);
      } else if (type === ads.AdEventType.ERROR) {
        reportAdLoadFailure("interstitial_show", AD_UNITS.INTERSTITIAL, payload);
        finish(false);
      }
    });

    void Promise.resolve()
      .then(() => ad.show())
      .catch((error) => {
        reportAdLoadFailure("interstitial_show", AD_UNITS.INTERSTITIAL, error);
        finish(false);
      });
  });
}

/** Show a frequency-capped interstitial on natural completion boundaries. */
export async function maybeShowInterstitialAd(): Promise<boolean> {
  await initializeMobileAds();
  if (isFullScreenAdShowing()) return false;
  const now = Date.now();
  const lastAnyFullScreen = Math.max(lastShownAt, getLastFullScreenAdClosedAt());
  if (lastAnyFullScreen > 0 && now - lastAnyFullScreen < INTERSTITIAL_COOLDOWN_MS) {
    if (!isAdAvailable(now)) void preloadInterstitialAd();
    return false;
  }

  const ads = getGoogleMobileAdsModule();
  if (!ads || !AD_UNITS.INTERSTITIAL) return false;

  if (isAdAvailable(now)) return presentHeldAd();
  const ready = await waitForLoad(INTERSTITIAL_WAIT_TIMEOUT_MS);
  return ready ? presentHeldAd() : false;
}

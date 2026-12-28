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
import { logAdEvent, reportAdLoadFailure } from "./adDiagnostics";

export type RewardResult = "earned" | "unavailable" | "cancelled" | "failed";

const REWARDED_EXPIRY_MS = 60 * 60 * 1000;
const REWARDED_WAIT_TIMEOUT_MS = 10_000;

type LoadedRewarded = ReturnType<GoogleMobileAdsModule["RewardedAd"]["createForAdRequest"]>;

let currentAd: LoadedRewarded | null = null;
let loadedAt = 0;
let isLoading = false;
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
  if (now - loadedAt >= REWARDED_EXPIRY_MS || !currentAd.loaded) {
    destroyHeldAd();
    return false;
  }
  return true;
}

/** Preload one rewarded video ad using the official direct RewardedAd API (no retry storms). */
export async function preloadRewardedAd(): Promise<void> {
  if (isLoading || isAdAvailable()) return;
  const ads = getGoogleMobileAdsModule();
  if (!ads || !AD_UNITS.REWARDED) return;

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
    const ad = ads.RewardedAd.createForAdRequest(AD_UNITS.REWARDED, getAdRequestOptions());
    currentAd = ad;

    cleanupListeners = ad.addAdEventsListener(({ type, payload }) => {
      if (currentAd !== ad) return;
      switch (type) {
        case ads.RewardedAdEventType.LOADED:
          loadedAt = Date.now();
          isLoading = false;
          logAdEvent("rewarded", `Loaded unit=${AD_UNITS.REWARDED}`);
          notifyWaiters(true);
          break;
        case ads.AdEventType.PAID:
          if (payload && typeof payload === "object" && "value" in payload) {
            recordAdPaidEvent("rewarded", AD_UNITS.REWARDED, payload as { currency: string; precision: number; value: number });
          }
          break;
        case ads.AdEventType.ERROR:
          reportAdLoadFailure("rewarded", AD_UNITS.REWARDED, payload);
          destroyHeldAd();
          notifyWaiters(false);
          break;
        default:
          break;
      }
    });

    logAdEvent("rewarded", `Loading unit=${AD_UNITS.REWARDED}`);
    ad.load();
  } catch (error) {
    reportAdLoadFailure("rewarded", AD_UNITS.REWARDED, error);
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
    if (!isLoading) void preloadRewardedAd();
  });
}

async function presentHeldAd(): Promise<RewardResult> {
  if (!isAdAvailable() || !currentAd) return "unavailable";
  if (!tryAcquireFullScreenAd()) return "cancelled";

  const ads = getGoogleMobileAdsModule();
  if (!ads) {
    releaseFullScreenAd(false);
    return "unavailable";
  }

  const ad = currentAd;
  cleanupListeners?.();
  cleanupListeners = null;
  currentAd = null;
  loadedAt = 0;

  return await new Promise<RewardResult>((resolve) => {
    let finished = false;
    let earned = false;
    let unsubscribe: (() => void) | null = null;
    const finish = (result: RewardResult) => {
      if (finished) return;
      finished = true;
      clearTimeout(guardTimer);
      unsubscribe?.();
      try {
        ad.destroy();
      } catch {
        // Ignore already-destroyed errors.
      }
      releaseFullScreenAd(result === "earned" || result === "cancelled");
      void preloadRewardedAd();
      resolve(result);
    };

    const guardTimer = setTimeout(() => finish(earned ? "earned" : "failed"), 180_000);
    unsubscribe = ad.addAdEventsListener(({ type, payload }) => {
      if (type === ads.AdEventType.OPENED) {
        logAdEvent("rewarded", "Shown");
      } else if (type === ads.RewardedAdEventType.EARNED_REWARD) {
        earned = true;
      } else if (type === ads.AdEventType.CLOSED) {
        finish(earned ? "earned" : "cancelled");
      } else if (type === ads.AdEventType.ERROR) {
        reportAdLoadFailure("rewarded_show", AD_UNITS.REWARDED, payload);
        finish("failed");
      }
    });

    void Promise.resolve()
      .then(() => ad.show())
      .catch((error) => {
        reportAdLoadFailure("rewarded_show", AD_UNITS.REWARDED, error);
        finish("failed");
      });
  });
}

export async function runRewardedAd(): Promise<RewardResult> {
  await initializeMobileAds();
  if (isFullScreenAdShowing()) return "cancelled";
  const ads = getGoogleMobileAdsModule();
  if (!ads || !AD_UNITS.REWARDED) return "unavailable";

  if (isAdAvailable()) return presentHeldAd();
  const ready = await waitForLoad(REWARDED_WAIT_TIMEOUT_MS);
  return ready ? presentHeldAd() : "failed";
}

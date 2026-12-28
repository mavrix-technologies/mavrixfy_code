import { AD_UNITS, hasDedicatedAppOpenUnit } from "@/constants/admob";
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
import { getPlaybackEngineSnapshot, isPlaybackRequested } from "@/services/audio/PlaybackEngine";
import { logAdEvent, reportAdLoadFailure } from "./adDiagnostics";

// Google's official App Open ad expiration window is 4 hours.
export const APP_OPEN_EXPIRY_MS = 4 * 60 * 60 * 1000;
const RESUME_COOLDOWN_MS = 30 * 60 * 1000;
const MIN_BACKGROUND_MS = 30 * 1000;
const COLD_OPEN_WAIT_TIMEOUT_MS = 4000;

type LoadedAppOpenAd = ReturnType<GoogleMobileAdsModule["AppOpenAd"]["createForAdRequest"]>;

let currentAd: LoadedAppOpenAd | null = null;
let loadedAt = 0;
let isLoading = false;
let coldOpenAttempted = false;
let lastAppOpenShownAt = 0;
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
  if (now - loadedAt >= APP_OPEN_EXPIRY_MS || !currentAd.loaded) {
    destroyHeldAd();
    return false;
  }
  return true;
}

export function isAppOpenAdLoaded(): boolean {
  return isAdAvailable();
}

/**
 * Official Google AppOpenAdManager-style preload: holds at most one fresh ad,
 * destroys on error/expiry, and does not run background retry loops.
 */
export async function preloadAppOpenAd(): Promise<void> {
  if (isLoading || isAdAvailable()) return;
  const ads = getGoogleMobileAdsModule();
  if (!ads || !hasDedicatedAppOpenUnit()) return;

  const unitId = AD_UNITS.APP_OPEN;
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
    const ad = ads.AppOpenAd.createForAdRequest(unitId, getAdRequestOptions());
    currentAd = ad;

    cleanupListeners = ad.addAdEventsListener(({ type, payload }) => {
      if (currentAd !== ad) return;
      switch (type) {
        case ads.AdEventType.LOADED:
          loadedAt = Date.now();
          isLoading = false;
          logAdEvent("app_open", `Loaded unit=${unitId}`);
          notifyWaiters(true);
          break;
        case ads.AdEventType.PAID:
          if (payload && typeof payload === "object" && "value" in payload) {
            recordAdPaidEvent("app_open", unitId, payload as { currency: string; precision: number; value: number });
          }
          break;
        case ads.AdEventType.ERROR:
          reportAdLoadFailure("app_open", unitId, payload);
          destroyHeldAd();
          notifyWaiters(false);
          break;
        default:
          break;
      }
    });

    logAdEvent("app_open", `Loading unit=${unitId}`);
    ad.load();
  } catch (error) {
    reportAdLoadFailure("app_open", unitId, error);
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
    if (!isLoading) void preloadAppOpenAd();
  });
}

async function presentHeldAd(): Promise<boolean> {
  if (!canRequestAds() || !isAdAvailable() || !currentAd) return false;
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
    let settled = false;
    let unsubscribe: (() => void) | null = null;
    const finish = (shown: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(guardTimer);
      unsubscribe?.();
      try {
        ad.destroy();
      } catch {
        // Ignore already-destroyed errors.
      }
      releaseFullScreenAd(shown);
      if (shown) lastAppOpenShownAt = Date.now();
      void preloadAppOpenAd();
      resolve(shown);
    };

    const guardTimer = setTimeout(() => finish(true), 60_000);
    unsubscribe = ad.addAdEventsListener(({ type, payload }) => {
      if (type === ads.AdEventType.OPENED) {
        logAdEvent("app_open", "Shown");
      } else if (type === ads.AdEventType.CLOSED) {
        finish(true);
      } else if (type === ads.AdEventType.ERROR) {
        reportAdLoadFailure("app_open_show", AD_UNITS.APP_OPEN, payload);
        finish(false);
      }
    });

    void Promise.resolve()
      .then(() => ad.show())
      .catch((error) => {
        reportAdLoadFailure("app_open_show", AD_UNITS.APP_OPEN, error);
        finish(false);
      });
  });
}

/** Offer one App Open ad on cold start (never interrupts login, onboarding, or music playback). */
export async function showAppOpenAdOnColdStart(waitTimeoutMs = COLD_OPEN_WAIT_TIMEOUT_MS): Promise<boolean> {
  if (coldOpenAttempted || !hasDedicatedAppOpenUnit()) return false;
  coldOpenAttempted = true;

  if (isFullScreenAdShowing()) return false;
  if (isPlaybackRequested(getPlaybackEngineSnapshot())) {
    void preloadAppOpenAd();
    return false;
  }

  const ready = await waitForLoad(waitTimeoutMs);
  if (!ready || isPlaybackRequested(getPlaybackEngineSnapshot())) return false;
  return presentHeldAd();
}

/** Offer an App Open ad on warm resume after MIN_BACKGROUND_MS, respecting cooldown and playback. */
export async function maybeShowAppOpenAdOnResume(backgroundDurationMs: number): Promise<boolean> {
  if (backgroundDurationMs < MIN_BACKGROUND_MS) return false;
  if (isFullScreenAdShowing()) return false;
  if (isPlaybackRequested(getPlaybackEngineSnapshot())) return false;

  const now = Date.now();
  const lastAnyFullScreen = Math.max(lastAppOpenShownAt, getLastFullScreenAdClosedAt());
  if (lastAnyFullScreen > 0 && now - lastAnyFullScreen < RESUME_COOLDOWN_MS) {
    if (!isAdAvailable(now)) void preloadAppOpenAd();
    return false;
  }

  if (!isAdAvailable(now)) {
    void preloadAppOpenAd();
    return false;
  }

  return presentHeldAd();
}

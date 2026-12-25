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
import { logger } from "@/lib/logger";
import { getPlaybackEngineSnapshot, isPlaybackRequested } from "@/services/audio/PlaybackEngine";

// Google's official App Open ad expiration window is 4 hours.
const APP_OPEN_EXPIRY_MS = 4 * 60 * 60 * 1000;
// Warm-resume cooldown so returning quickly from a notification or payment app isn't annoying.
const RESUME_COOLDOWN_MS = 30 * 60 * 1000;
// Only treat a resume as a real re-open if the app was backgrounded long enough.
const MIN_BACKGROUND_MS = 30 * 1000;
// Cold-open wait budget right after splash logo finishes (so offline/no-fill never stalls launch).
const COLD_OPEN_WAIT_TIMEOUT_MS = 3500;

type LoadedFullScreenAd = ReturnType<GoogleMobileAdsModule["AppOpenAd"]["createForAdRequest"]>;

let preloadedAd: LoadedFullScreenAd | null = null;
let preloadedAt = 0;
let preloading = false;
let coldOpenAttempted = false;
let lastAppOpenShownAt = 0;
let cleanupPreloadListeners: (() => void) | null = null;
const loadWaiters = new Set<(ready: boolean) => void>();

function notifyLoadWaiters(ready: boolean): void {
  loadWaiters.forEach((cb) => cb(ready));
  loadWaiters.clear();
}

function clearPreloaded(): void {
  cleanupPreloadListeners?.();
  cleanupPreloadListeners = null;
  preloadedAd = null;
  preloadedAt = 0;
}

function isPreloadedFresh(): boolean {
  return Boolean(preloadedAd && preloadedAt > 0 && Date.now() - preloadedAt < APP_OPEN_EXPIRY_MS);
}

/** Preload an App Open ad for the launch screen or the next foreground session. */
export async function preloadAppOpenAd(): Promise<void> {
  if (preloading || isPreloadedFresh()) return;
  const ads = getGoogleMobileAdsModule();
  if (!ads) return;

  if (!hasDedicatedAppOpenUnit()) return;
  const unitId = AD_UNITS.APP_OPEN;

  preloading = true;
  try {
    await initializeMobileAds();
    if (!canRequestAds()) {
      preloading = false;
      notifyLoadWaiters(false);
      return;
    }

    clearPreloaded();
    const ad = ads.AppOpenAd.createForAdRequest(unitId, getAdRequestOptions());

    const subs: (() => void)[] = [];
    const unsubscribeAll = () => subs.splice(0).forEach((fn) => fn());

    subs.push(
      ad.addAdEventListener(ads.AdEventType.LOADED, () => {
        preloadedAd = ad;
        preloadedAt = Date.now();
        preloading = false;
        notifyLoadWaiters(true);
      })
    );
    subs.push(
      ad.addAdEventListener(ads.AdEventType.ERROR, (error) => {
        logger.warn(`[Ads] Launch ad (app_open) failed to load:`, error);
        unsubscribeAll();
        if (preloadedAd === ad) clearPreloaded();
        preloading = false;
        notifyLoadWaiters(false);
      })
    );
    subs.push(
      ad.addAdEventListener(ads.AdEventType.PAID, (event) => {
        if (event && typeof event === "object" && "value" in event) {
          recordAdPaidEvent("app_open", unitId, event as { currency: string; precision: number; value: number });
        }
      })
    );

    cleanupPreloadListeners = unsubscribeAll;
    ad.load();
  } catch (error) {
    logger.warn("[Ads] Launch ad preload threw:", error);
    preloading = false;
    notifyLoadWaiters(false);
  }
}

function waitForPreload(timeoutMs: number): Promise<boolean> {
  if (isPreloadedFresh()) return Promise.resolve(true);
  return new Promise<boolean>((resolve) => {
    let done = false;
    const finish = (ready: boolean) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      loadWaiters.delete(finish);
      resolve(ready);
    };
    const timer = setTimeout(() => finish(false), timeoutMs);
    loadWaiters.add(finish);
    if (!preloading) {
      void preloadAppOpenAd();
    }
  });
}

async function presentLoadedAppOpenAd(): Promise<boolean> {
  if (!canRequestAds() || !isPreloadedFresh() || !preloadedAd) return false;
  if (!tryAcquireFullScreenAd()) return false;

  const ads = getGoogleMobileAdsModule();
  if (!ads) {
    releaseFullScreenAd(false);
    return false;
  }

  const ad = preloadedAd;
  clearPreloaded();

  return await new Promise<boolean>((resolve) => {
    let settled = false;
    const subs: (() => void)[] = [];
    let guardTimer: ReturnType<typeof setTimeout>;

    const finish = (shown: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(guardTimer);
      subs.splice(0).forEach((fn) => fn());
      releaseFullScreenAd(shown);
      if (shown) {
        lastAppOpenShownAt = Date.now();
      }
      // Immediately preload the next launch ad for instant warm-resume shows.
      void preloadAppOpenAd();
      resolve(shown);
    };

    guardTimer = setTimeout(() => finish(true), 60000);
    subs.push(ad.addAdEventListener(ads.AdEventType.CLOSED, () => finish(true)));
    subs.push(
      ad.addAdEventListener(ads.AdEventType.ERROR, (error) => {
        logger.warn(`[Ads] Launch ad (app_open) failed while showing:`, error);
        finish(false);
      })
    );

    void Promise.resolve()
      .then(() => ad.show())
      .catch((error) => {
        logger.warn(`[Ads] Launch ad (app_open) show() rejected:`, error);
        finish(false);
      });
  });
}

/**
 * Show one App Open ad straight from the opening
 * splash screen (at most once per app process launch). Never interrupts login,
 * onboarding, or active audio playback.
 */
export async function showAppOpenAdOnColdStart(waitTimeoutMs = COLD_OPEN_WAIT_TIMEOUT_MS): Promise<boolean> {
  if (coldOpenAttempted || !hasDedicatedAppOpenUnit()) return false;
  coldOpenAttempted = true;

  if (isFullScreenAdShowing()) return false;
  if (isPlaybackRequested(getPlaybackEngineSnapshot())) {
    void preloadAppOpenAd();
    return false;
  }

  const ready = await waitForPreload(waitTimeoutMs);
  if (!ready) return false;
  if (isPlaybackRequested(getPlaybackEngineSnapshot())) return false;
  return presentLoadedAppOpenAd();
}

/**
 * Show an App Open ad when returning from background after MIN_BACKGROUND_MS,
 * respecting RESUME_COOLDOWN_MS and active playback state.
 */
export async function maybeShowAppOpenAdOnResume(backgroundDurationMs: number): Promise<boolean> {
  if (backgroundDurationMs < MIN_BACKGROUND_MS) return false;
  if (isFullScreenAdShowing()) return false;
  if (isPlaybackRequested(getPlaybackEngineSnapshot())) return false;

  const now = Date.now();
  const lastAnyFullScreen = Math.max(lastAppOpenShownAt, getLastFullScreenAdClosedAt());
  if (lastAnyFullScreen > 0 && now - lastAnyFullScreen < RESUME_COOLDOWN_MS) {
    if (!isPreloadedFresh()) void preloadAppOpenAd();
    return false;
  }

  if (!isPreloadedFresh()) {
    void preloadAppOpenAd();
    return false;
  }

  return presentLoadedAppOpenAd();
}

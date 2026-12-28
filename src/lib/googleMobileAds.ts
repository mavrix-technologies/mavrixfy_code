import { useSyncExternalStore } from "react";
import { logEvent } from "@/lib/analytics";
import { logger } from "@/lib/logger";
import { logAdEvent } from "@/services/ads/adDiagnostics";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { AppState, Platform } from "react-native";

export type GoogleMobileAdsModule = typeof import("react-native-google-mobile-ads");
export type GoogleNativeAd = import("react-native-google-mobile-ads").NativeAd;
export type AdPaidPayload = {
  currency?: string;
  currencyCode?: string;
  precision: number;
  value: number;
};

let cachedModule: GoogleMobileAdsModule | null | undefined;
let warnedMissingModule = false;
let adsInitialized = false;
let initialization: Promise<void> | null = null;
let consentResolved = false;
let canRequestAdsFlag = false;
let privacyOptionsRequired = false;
let privacyFormOpen = false;
let nonPersonalizedOnly = false;
let fullScreenAdShowing = false;
let lastFullScreenClosedAt = 0;

/**
 * Add physical test device IDs from logcat (`adb logcat | grep "Use RequestConfiguration"`)
 * when testing ads on real hardware in dev builds.
 */
const TEST_DEVICE_IDS: string[] = [];

export function getGoogleMobileAdsModule(): GoogleMobileAdsModule | null {
  if (
    Platform.OS === "web" ||
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.appOwnership === "expo"
  ) {
    return null;
  }

  if (cachedModule !== undefined) {
    return cachedModule;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedModule = require("react-native-google-mobile-ads") as GoogleMobileAdsModule;
  } catch {
    cachedModule = null;

    if (__DEV__ && !warnedMissingModule) {
      warnedMissingModule = true;
      logger.warn(
        "Google Mobile Ads native module is unavailable in this build. Ads will be hidden until a dev or release build includes react-native-google-mobile-ads."
      );
    }
  }

  return cachedModule;
}

/** Shared lock preventing App Open, Interstitial, and Rewarded ads from overlapping. */
export function isFullScreenAdShowing(): boolean {
  return fullScreenAdShowing;
}

export function tryAcquireFullScreenAd(): boolean {
  if (!canRequestAds() || fullScreenAdShowing || privacyFormOpen) return false;
  fullScreenAdShowing = true;
  return true;
}

export function releaseFullScreenAd(shown = false): void {
  fullScreenAdShowing = false;
  if (shown) {
    lastFullScreenClosedAt = Date.now();
  }
}

export function getLastFullScreenAdClosedAt(): number {
  return lastFullScreenClosedAt;
}

const consentListeners = new Set<() => void>();
function subscribeToConsent(listener: () => void) {
  consentListeners.add(listener);
  return () => { consentListeners.delete(listener); };
}
function notifyConsentChanged() {
  consentListeners.forEach(listener => listener());
}
export function useCanRequestAds() {
  return useSyncExternalStore(subscribeToConsent, canRequestAds, () => false);
}

export function canRequestAds(): boolean {
  return adsInitialized && canRequestAdsFlag && !privacyFormOpen;
}

/** Build policy-compliant RequestOptions reflecting UMP consent & iOS ATT status. */
export function getAdRequestOptions(extra?: Record<string, unknown>) {
  return {
    requestNonPersonalizedAdsOnly: nonPersonalizedOnly,
    ...extra,
  };
}

/** Log impression-level ad revenue (value in currency units reported by SDK). */
export function recordAdPaidEvent(format: string, unitId: string, event: AdPaidPayload): void {
  const currency = event.currency ?? event.currencyCode ?? "USD";
  if (__DEV__) {
    console.log(`[Ads][Paid] ${format} ${event.value.toFixed(6)} ${currency} (precision=${event.precision})`);
  }
  // AdMob reports native impressions automatically when linked to Firebase.
  if (Platform.OS !== "web") return;
  logEvent("ad_impression", {
    ad_platform: "admob",
    ad_format: format,
    ad_unit_id: unitId,
    currency,
    value: event.value,
  });
}

type ConsentInfo = Awaited<ReturnType<GoogleMobileAdsModule["AdsConsent"]["getConsentInfo"]>>;

function updateConsentState(mod: GoogleMobileAdsModule, info: ConsentInfo) {
  canRequestAdsFlag = Boolean(info?.canRequestAds);
  privacyOptionsRequired =
    info?.privacyOptionsRequirementStatus === mod.AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
}

async function resolveNonPersonalizedPreference(mod: GoogleMobileAdsModule): Promise<boolean> {
  try {
    const gdprApplies =
      typeof mod.AdsConsent.getGdprApplies === "function"
        ? await mod.AdsConsent.getGdprApplies()
        : false;
    if (!gdprApplies) return false;
    if (typeof mod.AdsConsent.getUserChoices !== "function") return true;
    const choices = await mod.AdsConsent.getUserChoices();
    return !choices.selectPersonalisedAds || !choices.storeAndAccessInformationOnDevice;
  } catch (error) {
    logger.warn("[Ads] Could not read UMP user choices; defaulting to non-personalized:", error);
    return true;
  }
}

export async function requiresAdPrivacyOptions(): Promise<boolean> {
  await initializeMobileAds();
  return privacyOptionsRequired;
}

export async function showAdPrivacyOptions(): Promise<void> {
  const mod = getGoogleMobileAdsModule();
  if (!mod || !privacyOptionsRequired || privacyFormOpen || fullScreenAdShowing) return;
  privacyFormOpen = true;
  notifyConsentChanged();
  try {
    await mod.AdsConsent.showPrivacyOptionsForm();
  } finally {
    try {
      updateConsentState(mod, await mod.AdsConsent.getConsentInfo());
      const npaFromUmp = canRequestAdsFlag ? await resolveNonPersonalizedPreference(mod) : true;
      nonPersonalizedOnly = Platform.OS === "ios" ? nonPersonalizedOnly || npaFromUmp : npaFromUmp;
    } catch (error) {
      canRequestAdsFlag = false;
      logger.warn("[Ads] Could not refresh UMP consent:", error);
    } finally {
      privacyFormOpen = false;
      notifyConsentChanged();
      void initializeMobileAds();
    }
  }
}

function waitForActiveApp(): Promise<void> {
  if (AppState.currentState === "active") return Promise.resolve();
  return new Promise((resolve) => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      listener.remove();
      resolve();
    });
  });
}

function isNullActivityError(error: unknown): boolean {
  const text = error instanceof Error ? `${error.message} ${(error as { code?: unknown }).code ?? ""}` : String(error ?? "");
  return /null-activity|current Activity was null/i.test(text);
}

async function runUmpGather(mod: GoogleMobileAdsModule): Promise<ConsentInfo> {
  if (typeof mod.AdsConsent.gatherConsent === "function") {
    return mod.AdsConsent.gatherConsent();
  }
  await mod.AdsConsent.requestInfoUpdate();
  return mod.AdsConsent.loadAndShowConsentFormIfRequired();
}

async function gatherConsentAndTracking(mod: GoogleMobileAdsModule): Promise<void> {
  if (consentResolved) return;

  let gathered = false;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      await waitForActiveApp();
      updateConsentState(mod, await runUmpGather(mod));
      gathered = true;
      break;
    } catch (error) {
      logAdEvent("UMP", `Consent attempt ${attempt} failed`, {
        message: error instanceof Error ? error.message : String(error),
      });
      logger.warn("[Ads] UMP consent update failed:", error);
      if (attempt < 2 && isNullActivityError(error)) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        continue;
      }
      // Official UMP fallback: honor cached consent from a prior session if update fails (e.g. offline).
      try {
        updateConsentState(mod, await mod.AdsConsent.getConsentInfo());
      } catch {
        canRequestAdsFlag = false;
      }
      break;
    }
  }

  if (gathered) {
    consentResolved = true;
  }

  nonPersonalizedOnly = canRequestAdsFlag ? await resolveNonPersonalizedPreference(mod) : true;
  logAdEvent("UMP", "Consent check complete", {
    gathered,
    canRequestAds: canRequestAdsFlag,
    nonPersonalizedOnly,
    privacyOptionsRequired,
  });

  if (Platform.OS !== "ios" || !canRequestAdsFlag) return;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const tracking = require("expo-tracking-transparency") as typeof import("expo-tracking-transparency");
    let permission = await tracking.getTrackingPermissionsAsync();
    if (permission.status === "undetermined") {
      const mayRequestTracking =
        !(await mod.AdsConsent.getGdprApplies()) ||
        (await mod.AdsConsent.getUserChoices()).storeAndAccessInformationOnDevice;
      if (mayRequestTracking) {
        await waitForActiveApp();
        permission = await tracking.requestTrackingPermissionsAsync();
      }
    }
    nonPersonalizedOnly = nonPersonalizedOnly || !permission.granted;
  } catch (error) {
    nonPersonalizedOnly = true;
    logger.warn("[Ads] ATT permission check failed:", error);
  }
}

/**
 * Official Google Mobile Ads initialization sequence:
 * gather UMP consent (+ iOS ATT) first, initialize only when canRequestAds() is true.
 */
export function initializeMobileAds(): Promise<void> {
  if (adsInitialized) return Promise.resolve();
  if (initialization) return initialization;
  const mod = getGoogleMobileAdsModule();
  if (!mod) return Promise.resolve();

  initialization = (async () => {
    try {
      await gatherConsentAndTracking(mod);
      if (!canRequestAdsFlag) {
        logAdEvent("Init", "Skipping MobileAds.initialize(): canRequestAds is false");
        return;
      }

      const { default: mobileAds, MaxAdContentRating } = mod;
      await mobileAds().setRequestConfiguration({
        maxAdContentRating: MaxAdContentRating.PG,
        tagForChildDirectedTreatment: false,
        tagForUnderAgeOfConsent: false,
        testDeviceIdentifiers: __DEV__ ? ["EMULATOR", ...TEST_DEVICE_IDS] : TEST_DEVICE_IDS,
      });
      await mobileAds().initialize();
      adsInitialized = true;
      logAdEvent("Init", "Google Mobile Ads initialized", { nonPersonalizedOnly, testMode: __DEV__ });
      notifyConsentChanged();
    } catch (e) {
      logAdEvent("Init", "Failed to initialize AdMob", {
        message: e instanceof Error ? e.message : String(e),
      });
      logger.warn("[Ads] Failed to initialize AdMob:", e);
    }
  })().finally(() => {
    initialization = null;
  });
  return initialization;
}

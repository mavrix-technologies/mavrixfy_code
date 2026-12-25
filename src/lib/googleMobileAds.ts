import { useSyncExternalStore } from "react";
import { logEvent } from "@/lib/analytics";
import { logger } from "@/lib/logger";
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

function updateConsentState(mod: GoogleMobileAdsModule, info: Awaited<ReturnType<GoogleMobileAdsModule["AdsConsent"]["getConsentInfo"]>>) {
  canRequestAdsFlag = info.canRequestAds;
  privacyOptionsRequired =
    info.privacyOptionsRequirementStatus === mod.AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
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

async function gatherConsentAndTracking(mod: GoogleMobileAdsModule): Promise<void> {
  if (consentResolved) return;

  let gathered = false;
  try {
    await waitForActiveApp();
    updateConsentState(mod, await mod.AdsConsent.gatherConsent());
    gathered = true;
  } catch (error) {
    logger.warn("[Ads] UMP consent update failed:", error);
    try {
      updateConsentState(mod, await mod.AdsConsent.getConsentInfo());
    } catch {
      canRequestAdsFlag = false;
    }
  }
  // Allow retrying UMP consent on the next online attempt if this call failed (e.g. offline launch).
  if (!gathered) return;
  consentResolved = true;

  if (Platform.OS !== "ios") return;
  nonPersonalizedOnly = true;
  if (!canRequestAdsFlag) return;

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
    nonPersonalizedOnly = !permission.granted;
  } catch (error) {
    logger.warn("[Ads] ATT permission check failed:", error);
  }
}

/**
 * Initialize Google Mobile Ads once (with UMP consent + iOS ATT first).
 * Safe to call repeatedly across components and services.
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
        logger.warn("[Ads] Consent does not allow requesting ads right now.");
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
      notifyConsentChanged();
    } catch (e) {
      logger.warn("[Ads] Failed to initialize AdMob:", e);
    }
  })().finally(() => {
    initialization = null;
  });
  return initialization;
}

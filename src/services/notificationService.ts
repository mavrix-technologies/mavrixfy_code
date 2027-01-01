/**
 * Enterprise Notification Service — Mavrixfy
 *
 * Responsibilities:
 *  - Permission handling
 *  - Device registration (token + metadata → Firestore)
 *  - Version checking (Firestore latestVersion)
 *  - Notification channel setup (Android)
 */

import { IS_ANDROID,IS_IOS } from "@/constants/platform";
import { logNotificationOpen } from "@/lib/analytics";
import { getDeviceCountryCode } from "@/lib/countryPreferences";
import { db } from "@/lib/firebase";
import { logger } from "@/lib/logger";
import { isRunningInExpoGo } from "expo";
import Constants from "expo-constants";
import * as Device from "expo-device";
import { doc,getDoc,serverTimestamp,setDoc } from "firebase/firestore";
import { NativeModules,Platform } from "react-native";
import appConfig from "../../app.json";

type NotificationsType = typeof import("expo-notifications");
let notificationsModule: NotificationsType | null = null;

function getNotifications(): NotificationsType | null {
  if (isRunningInExpoGo()) {
    return null;
  }
  if (!notificationsModule) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- Expo Go must skip the unsupported native notifications module.
      notificationsModule = require("expo-notifications");
    } catch {
      return null;
    }
  }
  return notificationsModule;
}

const AndroidImportance = {
  DEFAULT: 3,
  HIGH: 4,
  LOW: 2,
  MAX: 5,
  MIN: 1,
  NONE: 0,
};

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AppVersionInfo {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseNotes: string;
  storeUrl: string;
}

export interface DeviceRegistration {
  expoPushToken: string;
  nativePushToken: string;
  platform: string;
  appVersion: string;
  buildNumber: string;
  language: string;
  country: string;
  timezone: string;
  deviceModel: string;
  osVersion: string;
  enabled: boolean;
}

export function getInstalledAppVersion(): string {
  return appConfig.expo.version ?? Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? "0.0.0";
}

export function getInstalledBuildNumber(): string {
  const configuredBuildNumber =
    IS_ANDROID
      ? appConfig.expo.android.versionCode?.toString()
      : appConfig.expo.ios.buildNumber;
  const runtimeBuildNumber =
    IS_ANDROID
      ? Constants.expoConfig?.android?.versionCode?.toString()
      : Constants.expoConfig?.ios?.buildNumber;

  return configuredBuildNumber ?? runtimeBuildNumber ?? Constants.nativeBuildVersion ?? "0";
}

function parseVersionNumber(version: string): number {
  const parts = String(version || "0.0.0")
    .trim()
    .split("-")[0]
    .split(".")
    .map((part) => Number.parseInt(part.replace(/\D/g, ""), 10) || 0);

  return parts.slice(0, 3).reduce((acc, n, i) => acc + n * 10 ** (6 - i * 2), 0);
}

// ─── Notification Handler ─────────────────────────────────────────────────────

let handlerConfigured = false;

export function ensureNotificationHandler() {
  if (handlerConfigured) return;
  const Notifications = getNotifications();
  if (!Notifications) return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    handlerConfigured = true;
  } catch (err) {
    logger.error("[NotifService] Failed to set handler:", err);
  }
}

// ─── Permission ───────────────────────────────────────────────────────────────

export async function requestNotificationPermission(): Promise<boolean> {
  const Notifications = getNotifications();
  if (!Notifications) return false;
  ensureNotificationHandler();
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === "granted") return true;
    const { status } = await Notifications.requestPermissionsAsync();
    return status === "granted";
  } catch (err) {
    logger.error("[NotifService] Permission request failed:", err);
    return false;
  }
}

// ─── Android Channels ─────────────────────────────────────────────────────────

async function setupAndroidChannels() {
  if (!IS_ANDROID) return;
  const Notifications = getNotifications();
  if (!Notifications) return;
  const channels = [
    { id: "mavrixfy-music",          name: "Music",           importance: Notifications.AndroidImportance?.HIGH ?? AndroidImportance.HIGH },
    { id: "mavrixfy-releases",       name: "New Releases",    importance: Notifications.AndroidImportance?.HIGH ?? AndroidImportance.HIGH },
    { id: "mavrixfy-recommendations",name: "Recommendations", importance: Notifications.AndroidImportance?.DEFAULT ?? AndroidImportance.DEFAULT },
    { id: "mavrixfy-downloads",      name: "Downloads",       importance: Notifications.AndroidImportance?.LOW ?? AndroidImportance.LOW },
    { id: "mavrixfy-updates",        name: "App Updates",     importance: Notifications.AndroidImportance?.MAX ?? AndroidImportance.MAX },
    { id: "mavrixfy-promotions",     name: "Promotions",      importance: Notifications.AndroidImportance?.LOW ?? AndroidImportance.LOW },
    { id: "mavrixfy-default",        name: "General",         importance: Notifications.AndroidImportance?.HIGH ?? AndroidImportance.HIGH },
  ];

  await Promise.all(
    channels.map((ch) =>
      Notifications.setNotificationChannelAsync(ch.id, {
        name: ch.name,
        importance: ch.importance,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#26E19A",
      }).catch(() => {})
    )
  );
}

// ─── Device Metadata ──────────────────────────────────────────────────────────

function getDeviceLanguage(): string {
  try {
    const lang =
      (NativeModules.SettingsManager?.settings?.AppleLocale as string | undefined) ||
      (NativeModules.I18nManager?.localeIdentifier as string | undefined) ||
      "en";
    return lang.split(/[-_]/)[0] ?? "en";
  } catch {
    return "en";
  }
}

function getTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

// ─── Device Registration ──────────────────────────────────────────────────────

/**
 * Full device registration:
 * 1. Request permission
 * 2. Get Expo push token + native FCM token
 * 3. Save to Firestore: users/{uid}/pushTokens/{tokenId}
 * 4. Data includes: version, language, timezone, model, OS
 */
export async function registerForPushNotificationsAsync(
  userId: string
): Promise<DeviceRegistration | null> {
  if (IS_ANDROID && isRunningInExpoGo()) {
    return null;
  }

  // iOS simulators don't support push
  if (!Device.isDevice && IS_IOS) {
    return null;
  }

  const Notifications = getNotifications();
  if (!Notifications) return null;

  ensureNotificationHandler();
  await setupAndroidChannels();

  try {
    const hasPermission = await requestNotificationPermission();
    if (!hasPermission) {
      return null;
    }

    // Expo push token (routes through Expo → FCM / APNs)
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? "93293119-93b7-4dbb-acdd-7241771254c4";
    const expoTokenObj = await Notifications.getExpoPushTokenAsync({ projectId });
    const expoPushToken = expoTokenObj.data;

    // Native FCM / APNs token
    let nativePushToken = "";
    try {
      const nativeTokenObj = await Notifications.getDevicePushTokenAsync();
      nativePushToken = typeof nativeTokenObj.data === "string"
        ? nativeTokenObj.data
        : JSON.stringify(nativeTokenObj.data);
    } catch (err) {
      logger.warn("[NotifService] Could not get native token:", err);
    }

    const appVersion = getInstalledAppVersion();
    const buildNumber = getInstalledBuildNumber();
    const language = getDeviceLanguage();
    const timezone = getTimezone();
    const deviceModel = Device.modelName ?? "Unknown";
    const osVersion = Device.osVersion ?? "Unknown";

    const registration: DeviceRegistration = {
      expoPushToken,
      nativePushToken,
      platform: Platform.OS,
      appVersion,
      buildNumber,
      language,
      country: getDeviceCountryCode(),
      timezone,
      deviceModel,
      osVersion,
      enabled: true,
    };

    // Save to Firestore
    const tokenId = expoPushToken.replace(/[^a-zA-Z0-9-_]/g, "_");
    await setDoc(
      doc(db, "users", userId, "pushTokens", tokenId),
      {
        ...registration,
        updatedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      },
      { merge: true }
    );

    return registration;
  } catch (err) {
    logger.error("[NotifService] Registration failed:", err);
    return null;
  }
}

// ─── Version Check ────────────────────────────────────────────────────────────

/**
 * Check app version against Firestore document:
 *   appVersions/mavrixfy
 *   { latestVersion, releaseNotes, storeUrl }
 *
 * Shows the update screen only when Firestore latestVersion is newer than
 * the app version bundled in this build/OTA.
 */
function toAppVersionInfo(data: Record<string, unknown>): AppVersionInfo {
  const currentVersion = getInstalledAppVersion();
  const latestVersion = String(data.latestVersion ?? currentVersion).trim();

  const current = parseVersionNumber(currentVersion);
  const latest = parseVersionNumber(latestVersion);
  const hasUpdate = latest > current;

  return {
    currentVersion,
    latestVersion,
    hasUpdate,
    releaseNotes: (data.releaseNotes as string) ?? "",
    storeUrl:
      (data.storeUrl as string) ??
      "https://play.google.com/store/apps/details?id=com.mavrixfy.app",
  };
}

export async function checkAppVersion(): Promise<AppVersionInfo | null> {
  try {
    const snap = await getDoc(doc(db, "appVersions", "mavrixfy"));
    if (!snap.exists()) return null;
    return toAppVersionInfo(snap.data());
  } catch (err) {
    const code = String((err as { code?: unknown } | null | undefined)?.code || "");
    if (code === "permission-denied") {
      return null;
    }
    logger.warn("[NotifService] Version check failed:", err);
    return null;
  }
}

const handledNotificationIds = new Set<string>();

function resolveNotificationRoute(data: Record<string, unknown> | undefined): string | null {
  if (!data) return null;
  const raw =
    (typeof data.screen === "string" && data.screen) ||
    (typeof data.route === "string" && data.route) ||
    (typeof data.deepLink === "string" && data.deepLink) ||
    (typeof data.url === "string" && data.url) ||
    (typeof data.link === "string" && data.link) ||
    "";
  const path = raw.trim().replace(/^mavrixfy:\/\//i, "");
  // Expo Router treats a leading double slash as an external HTTPS target.
  if (!path || path.startsWith("//") || path.includes("\\") || /^[a-z][a-z\d+.-]*:/i.test(path)) return null;
  return path.startsWith("/") ? path : `/${path}`;
}

/**
 * Tracks notification taps (`notification_open` with `campaign_id`) and forwards deep-link targets.
 */
export function setupNotificationResponseHandler(onNavigate: (route: string) => void): () => void {
  const Notifications = getNotifications();
  if (!Notifications) return () => {};
  let active = true;

  const handleResponse = (response: { notification?: { request?: { identifier?: string; content?: { data?: Record<string, unknown> } } } } | null | undefined) => {
    if (!active) return;
    const request = response?.notification?.request;
    if (!request) return;
    const id = request.identifier;
    if (id && handledNotificationIds.has(id)) return;
    if (id) handledNotificationIds.add(id);

    const data = request.content?.data;
    const campaignId = String(
      data?.campaign_id ?? data?.campaignId ?? data?.campaign ?? data?.notificationId ?? "default"
    );
    logNotificationOpen(campaignId);

    const route = resolveNotificationRoute(data);
    if (route) {
      onNavigate(route);
    }
  };

  void Notifications.getLastNotificationResponseAsync?.()
    .then(handleResponse)
    .catch(() => {});

  const subscription = Notifications.addNotificationResponseReceivedListener(handleResponse);
  return () => {
    active = false;
    subscription.remove();
  };
}

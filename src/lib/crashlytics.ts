import { Platform } from "react-native";
import { hasNativeFirebaseApp } from "./nativeFirebase";

type CrashlyticsModule = typeof import("@react-native-firebase/crashlytics");

let crashlyticsPromise: Promise<CrashlyticsModule | null> | undefined;
let crashlyticsInitialized = false;

function getCrashlyticsModule(): Promise<CrashlyticsModule | null> {
  if (Platform.OS === "web" || !hasNativeFirebaseApp()) {
    return Promise.resolve(null);
  }
  crashlyticsPromise ??= import("@react-native-firebase/crashlytics").catch(() => null);
  return crashlyticsPromise;
}

/**
 * Configures Crashlytics collection so crash reports are only sent in production builds.
 */
export function initCrashlytics(): void {
  if (crashlyticsInitialized || Platform.OS === "web" || !hasNativeFirebaseApp()) {
    return;
  }
  crashlyticsInitialized = true;

  void getCrashlyticsModule().then(async (mod) => {
    if (!mod) return;
    const crashlytics = mod.getCrashlytics();
    await mod.setCrashlyticsCollectionEnabled(crashlytics, !__DEV__);
  }).catch(() => {});
}

/**
 * Records a non-fatal error to Firebase Crashlytics with optional context and attributes.
 */
export function recordNonFatalError(
  error: unknown,
  context?: string,
  attributes?: Record<string, string | number | boolean | undefined>
): void {
  if (Platform.OS === "web" || !hasNativeFirebaseApp()) return;

  const normalized =
    error instanceof Error
      ? error
      : new Error(typeof error === "string" ? error : JSON.stringify(error) || "Unknown error");

  void getCrashlyticsModule().then(async (mod) => {
    if (!mod) return;
    const crashlytics = mod.getCrashlytics();
    if (context) {
      mod.log(crashlytics, context);
    }
    if (attributes) {
      const cleanAttrs: Record<string, string> = {};
      for (const [key, value] of Object.entries(attributes)) {
        if (value !== undefined) {
          cleanAttrs[key] = String(value).slice(0, 100);
        }
      }
      if (Object.keys(cleanAttrs).length > 0) {
        await mod.setAttributes(crashlytics, cleanAttrs);
      }
    }
    mod.recordError(crashlytics, normalized, context);
  }).catch(() => {});
}

/**
 * Debug-only helper to verify Crashlytics delivery in development builds without shipping a crash trigger in production.
 */
export async function triggerDebugTestCrash(): Promise<void> {
  if (!__DEV__ || Platform.OS === "web" || !hasNativeFirebaseApp()) return;
  const mod = await getCrashlyticsModule();
  if (!mod) return;
  const crashlytics = mod.getCrashlytics();
  await mod.setCrashlyticsCollectionEnabled(crashlytics, true);
  mod.log(crashlytics, "Manual debug test crash triggered");
  mod.crash(crashlytics);
}

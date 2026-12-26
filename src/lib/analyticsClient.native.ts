import { hasNativeFirebaseApp } from "./nativeFirebase";

let analyticsModule: Promise<typeof import("@react-native-firebase/analytics")> | undefined;
let unavailable = false;

async function getNativeAnalytics() {
  if (unavailable || !hasNativeFirebaseApp()) {
    unavailable = true;
    return null;
  }
  try {
    analyticsModule ??= import("@react-native-firebase/analytics");
    return await analyticsModule;
  } catch {
    unavailable = true;
    analyticsModule = undefined;
    return null;
  }
}

export async function sendAnalyticsEvent(name: string, params?: Record<string, unknown>) {
  const mod = await getNativeAnalytics();
  if (!mod) return;
  try {
    await mod.getAnalytics().logEvent(name, params);
  } catch {
    // Keep analytics non-fatal.
  }
}

export async function setAnalyticsUserProperties(properties: Record<string, string | null>) {
  const mod = await getNativeAnalytics();
  if (!mod) return;
  try {
    const analytics = mod.getAnalytics();
    await mod.setUserProperties(analytics, properties);
  } catch {
    // Keep analytics non-fatal.
  }
}

export async function setAnalyticsUserId(userId: string | null) {
  const mod = await getNativeAnalytics();
  if (!mod) return;
  try {
    const analytics = mod.getAnalytics();
    await mod.setUserId(analytics, userId);
  } catch {
    // Keep analytics non-fatal.
  }
}

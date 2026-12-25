import { NativeModules, TurboModuleRegistry } from "react-native";

let analyticsModule: Promise<typeof import("@react-native-firebase/analytics")> | undefined;
let unavailable = false;

function hasNativeFirebaseApp(): boolean {
  try {
    return Boolean(TurboModuleRegistry.get("NativeRNFBTurboApp") ?? NativeModules.RNFBAppModule);
  } catch {
    return false;
  }
}

export async function sendAnalyticsEvent(name: string, params?: Record<string, unknown>) {
  if (unavailable || !hasNativeFirebaseApp()) {
    unavailable = true;
    return;
  }
  try {
    analyticsModule ??= import("@react-native-firebase/analytics");
    const { getAnalytics } = await analyticsModule;
    await getAnalytics().logEvent(name, params);
  } catch {
    unavailable = true;
    analyticsModule = undefined;
  }
}

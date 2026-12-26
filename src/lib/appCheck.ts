import { Platform } from "react-native";
import { hasNativeFirebaseApp } from "./nativeFirebase";

let appCheckInitialized = false;

/**
 * Initializes Firebase App Check in monitor-friendly mode before Auth/Firestore calls.
 * Uses Play Integrity on Android release builds and App Attest (with DeviceCheck fallback) on iOS.
 */
export function initializeFirebaseAppCheck(): void {
  if (appCheckInitialized || Platform.OS === "web" || !hasNativeFirebaseApp()) {
    return;
  }
  appCheckInitialized = true;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Lazy native import keeps web/test runtimes safe.
    const appCheckMod = require("@react-native-firebase/app-check") as typeof import("@react-native-firebase/app-check");
    const provider = new appCheckMod.ReactNativeFirebaseAppCheckProvider();
    provider.configure({
      android: {
        provider: __DEV__ ? "debug" : "playIntegrity",
      },
      apple: {
        provider: __DEV__ ? "debug" : "appAttestWithDeviceCheckFallback",
      },
    });

    appCheckMod.initializeAppCheck(undefined, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });
  } catch {
    // Keep monitor mode resilient: never block existing users if App Check native module is unavailable.
  }
}

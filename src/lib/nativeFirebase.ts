import { NativeModules, TurboModuleRegistry } from "react-native";

/**
 * Checks whether the native RNFBApp module is registered in the current runtime.
 * Prevents crashes in web, Expo Go, or Node test runners where native Firebase modules are absent.
 */
export function hasNativeFirebaseApp(): boolean {
  try {
    return Boolean(TurboModuleRegistry.get("NativeRNFBTurboApp") ?? NativeModules.RNFBAppModule);
  } catch {
    return false;
  }
}

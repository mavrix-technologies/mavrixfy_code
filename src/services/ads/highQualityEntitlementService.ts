import { getSettings, isHighQualityEntitled, saveSettings } from "@/lib/storage";
import { runRewardedAd } from "./rewardedAdService";
import { Platform } from "react-native";

async function isHighQualityUnlocked(): Promise<boolean> {
  try {
    const settings = await getSettings();
    return isHighQualityEntitled(settings);
  } catch {
    return false;
  }
}

/** Grant the app's permanent High quality entitlement after the one-time prompt. */
export async function requestHighQualityUnlockWithRewardedAd(): Promise<boolean> {
  if (await isHighQualityUnlocked()) return true;
  const isDev = typeof __DEV__ !== "undefined" && __DEV__;
  if (!isDev && Platform.OS !== "ios") {
    // No fill or ad-load failure must not block quality selection.
    if (await runRewardedAd() === "cancelled") return false;
  }
  await saveSettings({ highQualityUnlocked: true, highQualityExpiresAt: null });
  return true;
}

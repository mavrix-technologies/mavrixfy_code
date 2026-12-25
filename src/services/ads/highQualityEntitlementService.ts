import { getSettings, isHighQualityEntitled, saveSettings } from "@/lib/storage";
import { runRewardedAd } from "./rewardedAdService";

async function isHighQualityUnlocked(): Promise<boolean> {
  try {
    const settings = await getSettings();
    return isHighQualityEntitled(settings);
  } catch {
    return false;
  }
}

/** Grant the app's permanent High quality entitlement after a rewarded video (Android & iOS). */
export async function requestHighQualityUnlockWithRewardedAd(): Promise<boolean> {
  if (await isHighQualityUnlocked()) return true;
  const isDev = typeof __DEV__ !== "undefined" && __DEV__;
  if (!isDev) {
    // No fill or ad-load failure must not block quality selection.
    if ((await runRewardedAd()) === "cancelled") return false;
  }
  await saveSettings({ highQualityUnlocked: true, highQualityExpiresAt: null });
  return true;
}

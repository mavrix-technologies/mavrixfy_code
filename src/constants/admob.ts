import { Platform } from "react-native";

// Official Google test ad units in dev/testing; live production ad units in release builds.
const IS_TEST_MODE = __DEV__;

const PROD_ANDROID_BANNER = process.env.EXPO_PUBLIC_ADMOB_ANDROID_BANNER?.trim() || "ca-app-pub-6003470714469240/5428822540";
const PROD_IOS_BANNER = process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER?.trim() || PROD_ANDROID_BANNER;

const PROD_ANDROID_REWARDED = process.env.EXPO_PUBLIC_ADMOB_ANDROID_REWARDED?.trim() || "ca-app-pub-6003470714469240/1484577834";
const PROD_IOS_REWARDED = process.env.EXPO_PUBLIC_ADMOB_IOS_REWARDED?.trim() || PROD_ANDROID_REWARDED;

const PROD_ANDROID_NATIVE_VIDEO = process.env.EXPO_PUBLIC_ADMOB_ANDROID_NATIVE_VIDEO?.trim() || "ca-app-pub-6003470714469240/1788794195";
const PROD_IOS_NATIVE_VIDEO = process.env.EXPO_PUBLIC_ADMOB_IOS_NATIVE_VIDEO?.trim() || PROD_ANDROID_NATIVE_VIDEO;

const PROD_ANDROID_INTERSTITIAL = process.env.EXPO_PUBLIC_ADMOB_ANDROID_INTERSTITIAL?.trim() || "ca-app-pub-6003470714469240/4602826035";
const PROD_IOS_INTERSTITIAL = process.env.EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL?.trim() || PROD_ANDROID_INTERSTITIAL;

const PROD_ANDROID_APP_OPEN = "ca-app-pub-6003470714469240/2046651085";
const PROD_IOS_APP_OPEN = process.env.EXPO_PUBLIC_ADMOB_APP_OPEN_IOS?.trim() || "";

export const AD_UNITS = {
  // 1. Adaptive Banner Ad
  BANNER:
    Platform.select({
      ios: IS_TEST_MODE ? "ca-app-pub-3940256099942544/2934735716" : PROD_IOS_BANNER,
      android: IS_TEST_MODE ? "ca-app-pub-3940256099942544/6300978111" : PROD_ANDROID_BANNER,
      default: "",
    }) || "",

  // 2. Rewarded Video Ad
  REWARDED:
    Platform.select({
      ios: IS_TEST_MODE ? "ca-app-pub-3940256099942544/1712485313" : PROD_IOS_REWARDED,
      android: IS_TEST_MODE ? "ca-app-pub-3940256099942544/5224354917" : PROD_ANDROID_REWARDED,
      default: "",
    }) || "",

  // 3. Native Video Ad
  NATIVE_VIDEO:
    Platform.select({
      ios: IS_TEST_MODE ? "ca-app-pub-3940256099942544/2521693316" : PROD_IOS_NATIVE_VIDEO,
      android: IS_TEST_MODE ? "ca-app-pub-3940256099942544/1044960115" : PROD_ANDROID_NATIVE_VIDEO,
      default: "",
    }) || "",

  // 4. Interstitial Ad
  INTERSTITIAL:
    Platform.select({
      ios: IS_TEST_MODE ? "ca-app-pub-3940256099942544/4411468910" : PROD_IOS_INTERSTITIAL,
      android: IS_TEST_MODE ? "ca-app-pub-3940256099942544/1033173712" : PROD_ANDROID_INTERSTITIAL,
      default: "",
    }) || "",

  // 5. Standard Native Ad
  NATIVE:
    Platform.select({
      ios: IS_TEST_MODE ? "ca-app-pub-3940256099942544/3986693108" : PROD_IOS_NATIVE_VIDEO,
      android: IS_TEST_MODE ? "ca-app-pub-3940256099942544/2247696110" : PROD_ANDROID_NATIVE_VIDEO,
      default: "",
    }) || "",

  // 6. Dedicated App Open Ad
  APP_OPEN:
    Platform.select({
      ios: IS_TEST_MODE ? "ca-app-pub-3940256099942544/5575463023" : PROD_IOS_APP_OPEN,
      android: IS_TEST_MODE ? "ca-app-pub-3940256099942544/9257395921" : PROD_ANDROID_APP_OPEN,
      default: "",
    }) || "",
};

/** True when AD_UNITS.APP_OPEN holds a real App Open format unit ID (safe for AppOpenAd API). */
export const hasDedicatedAppOpenUnit = (): boolean =>
  Boolean(AD_UNITS.APP_OPEN && AD_UNITS.APP_OPEN !== AD_UNITS.INTERSTITIAL);

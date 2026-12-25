import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo-modules-core";
import { Linking, Platform } from "react-native";

const STORAGE_KEY = "@mavrixfy_rating_prompt_v1";
const ANDROID_PACKAGE = "com.mavrixfy.app";
const PLAY_STORE_MARKET_URL = `market://details?id=${ANDROID_PACKAGE}`;
const PLAY_STORE_WEB_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;
const REPROMPT_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

type StoreReviewModule = typeof import("expo-store-review");

let storeReviewChecked = false;
let cachedStoreReview: StoreReviewModule | null = null;

export function getOptionalStoreReview(): StoreReviewModule | null {
  if (storeReviewChecked) return cachedStoreReview;
  storeReviewChecked = true;
  if (Platform.OS === "web") return null;
  try {
    // Check before requiring expo-store-review so builds without ExpoStoreReview
    // do not emit an unhandled requireNativeModule error in LogBox/RedBox.
    if (!requireOptionalNativeModule("ExpoStoreReview")) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedStoreReview = require("expo-store-review") as StoreReviewModule;
    return cachedStoreReview;
  } catch {
    return null;
  }
}

interface RatingState {
  completedSongs: number;
  targetCount: number;
  lastPromptedAt: number;
  rated: boolean;
}

function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function createInitialState(): RatingState {
  return {
    completedSongs: 0,
    targetCount: __DEV__ ? 1 : randomInt(2, 4),
    lastPromptedAt: 0,
    rated: false,
  };
}

let cachedState: RatingState | null = null;

async function readState(): Promise<RatingState> {
  if (cachedState) return cachedState;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RatingState>;
      cachedState = {
        completedSongs: typeof parsed.completedSongs === "number" && Number.isFinite(parsed.completedSongs)
          ? Math.max(0, parsed.completedSongs)
          : 0,
        targetCount: typeof parsed.targetCount === "number" && parsed.targetCount >= 1
          ? Math.floor(parsed.targetCount)
          : createInitialState().targetCount,
        lastPromptedAt: typeof parsed.lastPromptedAt === "number" && Number.isFinite(parsed.lastPromptedAt)
          ? parsed.lastPromptedAt
          : 0,
        rated: parsed.rated === true,
      };
      return cachedState;
    }
  } catch {
    // Ignore storage read errors and start fresh in memory
  }
  cachedState = createInitialState();
  return cachedState;
}

async function writeState(state: RatingState): Promise<void> {
  cachedState = state;
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage write errors
  }
}

export async function recordCompletedSongAndCheckPrompt(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  const state = await readState();
  if (state.rated && !__DEV__) return false;

  const nextCompleted = state.completedSongs + 1;
  const inCooldown = !__DEV__ && state.lastPromptedAt > 0 && Date.now() - state.lastPromptedAt < REPROMPT_COOLDOWN_MS;
  const shouldPrompt = __DEV__ ? true : !inCooldown && nextCompleted >= state.targetCount;

  if (__DEV__) {
    console.log(`[Rating] completed=${nextCompleted}, target=${state.targetCount}, shouldPrompt=${shouldPrompt}`);
  }

  await writeState({
    ...state,
    completedSongs: nextCompleted,
    ...(shouldPrompt ? { lastPromptedAt: Date.now() } : {}),
  });

  return shouldPrompt;
}

export async function markRatingDismissed(): Promise<void> {
  const state = await readState();
  await writeState({
    ...state,
    lastPromptedAt: Date.now(),
    targetCount: state.completedSongs + (__DEV__ ? 1 : randomInt(10, 15)),
  });
}

export async function markRatingCompleted(): Promise<void> {
  const state = await readState();
  await writeState({
    ...state,
    rated: true,
    lastPromptedAt: Date.now(),
  });
}

export async function openPlayStoreForRating(): Promise<boolean> {
  if (Platform.OS === "android") {
    try {
      const canOpenMarket = await Linking.canOpenURL(PLAY_STORE_MARKET_URL);
      if (canOpenMarket) {
        await Linking.openURL(PLAY_STORE_MARKET_URL);
        return true;
      }
    } catch {
      // Fall back to web Play Store URL
    }
    try {
      await Linking.openURL(PLAY_STORE_WEB_URL);
      return true;
    } catch {
      return false;
    }
  }

  try {
    const storeReview = getOptionalStoreReview();
    const storeUrl = storeReview?.storeUrl?.();
    if (storeUrl) {
      await Linking.openURL(storeUrl);
      return true;
    }
  } catch {
    // Fall back to Play Store web URL if no App Store ID is configured
  }

  try {
    await Linking.openURL(PLAY_STORE_WEB_URL);
    return true;
  } catch {
    return false;
  }
}

export async function requestNativeReviewOrRedirect(): Promise<"native" | "store" | "failed"> {
  try {
    const storeReview = getOptionalStoreReview();
    if (storeReview) {
      const available = await storeReview.isAvailableAsync();
      if (available) {
        await storeReview.requestReview();
        await markRatingCompleted();
        return "native";
      }
    }
  } catch {
    // Fall through to direct store redirect
  }

  const opened = await openPlayStoreForRating();
  if (opened) {
    await markRatingCompleted();
    return "store";
  }
  return "failed";
}

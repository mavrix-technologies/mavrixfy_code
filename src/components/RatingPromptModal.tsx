import { usePlaybackNowPlaying } from "@/services/audio/PlaybackEngine";
import { getPlaybackProgressSnapshot, subscribePlaybackProgress } from "@/services/audio/playbackProgressStore";
import {
  markRatingCompleted,
  markRatingDismissed,
  openPlayStoreForRating,
  recordCompletedSongAndCheckPrompt,
  requestNativeReviewOrRedirect,
} from "@/services/rating/ratingPromptService";
import { useEffect, useRef } from "react";
import { Alert, AppState, Platform } from "react-native";

const MIN_SONG_DURATION_SECONDS = 30;
const COMPLETION_PROGRESS_THRESHOLD = 0.85;

function showNativeRatingPrompt() {
  const storeActionLabel = Platform.OS === "android" ? "Rate on Play Store" : "Rate Mavrixfy";
  void (async () => {
    try {
      const storeReview = (() => {
        try {
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          return require("expo-store-review") as typeof import("expo-store-review");
        } catch {
          return null;
        }
      })();
      if (storeReview && (await storeReview.isAvailableAsync())) {
        await storeReview.requestReview();
        await markRatingCompleted();
        return;
      }
    } catch {
      // Fall back to native OS alert below
    }

    Alert.alert(
      "Enjoying Mavrixfy?",
      "If you love listening to music on Mavrixfy, please rate us!",
      [
        {
          text: "Maybe later",
          style: "cancel",
          onPress: () => {
            void markRatingDismissed();
          },
        },
        {
          text: storeActionLabel,
          onPress: () => {
            void (async () => {
              const result = await openPlayStoreForRating();
              if (result) await markRatingCompleted();
              else void requestNativeReviewOrRedirect();
            })();
          },
        },
      ]
    );
  })();
}

export function RatingPromptHost() {
  const { currentSong } = usePlaybackNowPlaying();
  const currentSongIdRef = useRef<string | null>(null);
  const countedSongIdRef = useRef<string | null>(null);
  const promptingRef = useRef(false);

  useEffect(() => {
    currentSongIdRef.current = currentSong?.id ?? null;
  }, [currentSong?.id]);

  useEffect(() => {
    if (Platform.OS === "web") return;

    return subscribePlaybackProgress(() => {
      const songId = currentSongIdRef.current;
      if (!songId || promptingRef.current) return;
      if (countedSongIdRef.current === songId) return;

      const { progress, duration } = getPlaybackProgressSnapshot();
      const durationSec = duration > 1000 ? duration / 1000 : duration;
      if (durationSec < MIN_SONG_DURATION_SECONDS || progress < COMPLETION_PROGRESS_THRESHOLD) return;

      countedSongIdRef.current = songId;
      void recordCompletedSongAndCheckPrompt().then((shouldShow) => {
        if (shouldShow && AppState.currentState === "active") {
          promptingRef.current = true;
          showNativeRatingPrompt();
          setTimeout(() => {
            promptingRef.current = false;
          }, 1500);
        }
      });
    });
  }, []);

  return null;
}

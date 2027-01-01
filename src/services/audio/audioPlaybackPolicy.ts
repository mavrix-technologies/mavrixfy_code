import type { Song } from "@/lib/musicData";
import { isYouTubeSong, youTubePlaybackErrorDetails } from "@/services/youtube/YouTubeMusic";

export interface ResolutionFailureFlags {
  retryExhausted?: boolean;
  code?: string;
}

/** True when a transient stream resolution failure should get one short retry. */
export function isRetryableResolutionError(song: Song, error: unknown): boolean {
  const detail = youTubePlaybackErrorDetails(error);
  const failure = error as ResolutionFailureFlags | null;
  const stopsRecovery =
    (isYouTubeSong(song) || song.source === "spotify") &&
    (Boolean(failure?.retryExhausted) || failure?.code === "RATE_LIMITED");
  if (stopsRecovery) return false;
  if (/LOGIN_REQUIRED|SIGN_IN_REQUIRED|confirm.*not a bot|private|removed|restricted/i.test(detail)) {
    return false;
  }
  return /network request failed|failed to fetch|timed out|timeout|ECONNRESET|ETIMEDOUT|HTTP (?:408|429|5\d\d)/i.test(
    detail
  );
}

/** True when a failure is purely cancellation/superseding and must never auto-skip. */
export function isCancelledOrSupersededError(detail: string): boolean {
  return /Mavrixfy request cancelled|Audio stream request superseded|AbortError/i.test(detail);
}

/** True when playback startup failure should advance to the next song in a multi-track queue. */
export function shouldSkipUnplayableTrack(params: {
  hasTrackPlayer: boolean;
  isCurrentAccount: boolean;
  desiredPlayState: boolean | null;
  queueLength: number;
  song: Song;
  jioSaavnFallbackAttempted: boolean;
  youtubeFallbackAttempted: boolean;
  failureDetail: string;
  nativeStartupTimedOut: boolean;
  error: unknown;
}): boolean {
  const {
    hasTrackPlayer,
    isCurrentAccount,
    desiredPlayState,
    queueLength,
    song,
    jioSaavnFallbackAttempted,
    youtubeFallbackAttempted,
    failureDetail,
    nativeStartupTimedOut,
    error,
  } = params;

  const extraction = error as ResolutionFailureFlags | null;
  const isRateLimited = extraction?.code === "RATE_LIMITED" || /RATE_LIMITED|HTTP 429/i.test(failureDetail);
  const isRetryExhausted = Boolean(extraction?.retryExhausted);
  const isNetworkRetryExhausted =
    isRetryExhausted && /NETWORK_TIMEOUT|NETWORK_ERROR|timed out/i.test(failureDetail);
  const upstreamRequiresSignIn = isYouTubeSong(song) && /LOGIN_REQUIRED|SIGN_IN_REQUIRED/.test(failureDetail);

  return (
    hasTrackPlayer &&
    isCurrentAccount &&
    desiredPlayState !== false &&
    queueLength > 1 &&
    (isYouTubeSong(song) || song.source === "spotify" || jioSaavnFallbackAttempted || youtubeFallbackAttempted) &&
    !isCancelledOrSupersededError(failureDetail) &&
    !nativeStartupTimedOut &&
    !upstreamRequiresSignIn &&
    !isRateLimited &&
    !isNetworkRetryExhausted
  );
}

/** Returns the next queue index to skip to, or -1 if no next track is eligible. */
export function getNextSkipIndex(
  targetIndex: number,
  queueLength: number,
  repeatMode: "off" | "all" | "one"
): number {
  if (targetIndex + 1 < queueLength) return targetIndex + 1;
  return repeatMode === "all" && queueLength > 0 ? 0 : -1;
}

/** Order- and case-insensitive comparison for HTTP header maps. */
export function areHeaderMapsEqual(left: unknown, right: unknown): boolean {
  const normalizeEntries = (headers: unknown) =>
    Object.entries((headers ?? {}) as Record<string, unknown>)
      .map(([key, value]) => [key.toLowerCase(), String(value)] as const)
      .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(normalizeEntries(left)) === JSON.stringify(normalizeEntries(right));
}

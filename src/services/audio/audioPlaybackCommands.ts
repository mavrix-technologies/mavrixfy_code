import { isYouTubeSong, peekYouTubeStream, rejectYouTubeStream, youTubePlaybackErrorMessage, youTubePlaybackErrorDetails } from "@/services/youtube/YouTubeMusic";
import { getSettings } from "@/lib/storage";
import { getAccountScope, isCurrentAccount } from "@/lib/accountScope";
import { getCurrentScreenName, logSongPlay } from "@/lib/analytics";
import { recordNonFatalError } from "@/lib/crashlytics";
import { startPerfTrace } from "@/lib/performance";
import { logger } from "@/lib/logger";
import type { Song } from "@/lib/musicData";
import * as ExpoAvPlayer from "@/services/audio/ExpoAvAdapter";
import { updatePlaybackEngineSnapshot } from "@/services/audio/PlaybackEngine";
import { resolveAudioUrl,songToTrack,withResolvedPlaybackUrl } from "@/services/audio/PlayerPlaybackResolver";
import { isSameQueueContent } from "@/services/audio/audioNativeQueueLane";
import {
  areHeaderMapsEqual,
  getNextSkipIndex,
  isRetryableResolutionError,
  shouldSkipUnplayableTrack,
} from "@/services/audio/audioPlaybackPolicy";
import type { SeekOverride } from "@/services/audio/audioProgressTracking";
import type { PendingPlayRequest } from "@/services/audio/usePlayerCoreState";
import { playerPersistenceService } from "@/services/player/playerPersistenceService";
import { toDurationSeconds } from "@/utils/timeFormatters";
import { playbackDuration, playbackPosition } from "./audioTimeline";
import type { ToastAction } from "@/utils/globalToast";
import type { NativePlaybackPlayer, State as AudioState } from "./NativePlaybackPlayer";
import { useCallback,useEffect,useRef,type MutableRefObject } from "react";

interface UseAudioPlaybackCommandsOptions {
  currentSongRef: MutableRefObject<Song | null>;
  setCurrentSong: (song: Song | null) => void;
  queueRef: MutableRefObject<Song[]>;
  setQueue: (songs: Song[]) => void;
  originalQueueRef: MutableRefObject<Song[]>;
  setSourceQueue: (songs: Song[]) => void;
  queueIndexRef: MutableRefObject<number>;
  setQueueIndex: (index: number) => void;
  userQueuedSongIdsRef: MutableRefObject<string[]>;
  setUserQueuedSongIds: React.Dispatch<React.SetStateAction<string[]>>;
  isShuffledRef: MutableRefObject<boolean>;
  repeatModeRef: MutableRefObject<"off" | "all" | "one">;
  isPlayingRef: MutableRefObject<boolean>;
  setIsPlaying: (playing: boolean) => void;
  playbackLoadingRef: MutableRefObject<boolean>;
  setPlaybackLoading: (loading: boolean) => void;
  desiredPlayStateRef: MutableRefObject<boolean | null>;
  playRequestIdRef: MutableRefObject<number>;
  pendingPlayRequestRef: MutableRefObject<PendingPlayRequest | null>;
  positionSecondsRef: MutableRefObject<number>;
  durationSecondsRef?: MutableRefObject<number>;
  isNativeQueueSyncedRef?: MutableRefObject<boolean>;
  setSeekOverride: (override: SeekOverride) => void;
  setNativePosition: (pos: number) => void;
  streamUrlCache: MutableRefObject<Map<string, string>>;
  resolvePlaybackUrlCached: (song: Song, forcedQuality?: "auto" | "low" | "medium" | "high", signal?: AbortSignal) => Promise<string | null>;
  prefetchAdjacentTrackStreams: (queue: Song[], index: number) => void;
  enqueueNativeQueueMutation: (op: () => Promise<void>) => Promise<void>;
  TrackPlayer: NativePlaybackPlayer | null;
  isPlayerReady: boolean;
  ensurePlayerReady: () => Promise<boolean>;
  State: typeof AudioState;
  canUseLightweightAudioFallback: boolean;
  showPlaybackNotice: (msg: string, action?: ToastAction) => void;
  playSongRef: MutableRefObject<(song: Song, queue?: Song[], startPositionSeconds?: number, sourceRequestId?: number) => Promise<void> | void>;
  togglePlayRef: MutableRefObject<() => Promise<void> | void>;
  nextSongRef: MutableRefObject<() => void>;
  prevSongRef: MutableRefObject<(mode?: "track") => void>;
  seekToRef: MutableRefObject<(progress: number) => Promise<void> | void>;
  triggerAutoplayAppend?: (seedSong: Song, currentQueue: Song[], shouldAppend?: () => boolean) => Promise<Song[]>;
  autoplaySongIdsRef?: MutableRefObject<string[]>;
  lastAutoplaySeedIdRef?: MutableRefObject<string | null>;
  sleepTimerRef?: MutableRefObject<any>;
}

type ResolutionCancellationToken = {
  signal: AbortSignal;
  abort: () => void;
};

function createResolutionCancellationToken(): ResolutionCancellationToken {
  if (typeof AbortController === "function") {
    const controller = new AbortController();
    return { signal: controller.signal, abort: () => controller.abort() };
  }
  const listeners = new Set<() => void>();
  const state = { aborted: false };
  const signal = {
    get aborted() {
      return state.aborted;
    },
    addEventListener: (_type: string, callback: () => void) => {
      if (state.aborted) callback();
      else listeners.add(callback);
    },
    removeEventListener: (_type: string, callback: () => void) => {
      listeners.delete(callback);
    },
  } as unknown as AbortSignal;
  return {
    signal,
    abort: () => {
      if (state.aborted) return;
      state.aborted = true;
      listeners.forEach((callback) => callback());
      listeners.clear();
    },
  };
}

export function useAudioPlaybackCommands({
  currentSongRef,
  setCurrentSong,
  queueRef,
  setQueue,
  originalQueueRef,
  setSourceQueue,
  queueIndexRef,
  setQueueIndex,
  userQueuedSongIdsRef,
  setUserQueuedSongIds,
  isShuffledRef,
  repeatModeRef,
  isPlayingRef,
  setIsPlaying,
  playbackLoadingRef,
  setPlaybackLoading,
  desiredPlayStateRef,
  playRequestIdRef,
  pendingPlayRequestRef,
  positionSecondsRef,
  durationSecondsRef,
  isNativeQueueSyncedRef,
  setSeekOverride,
  setNativePosition,
  streamUrlCache,
  resolvePlaybackUrlCached,
  prefetchAdjacentTrackStreams,
  enqueueNativeQueueMutation,
  TrackPlayer,
  isPlayerReady,
  ensurePlayerReady,
  State,
  canUseLightweightAudioFallback,
  showPlaybackNotice,
  playSongRef,
  togglePlayRef,
  nextSongRef,
  prevSongRef,
  seekToRef,
  triggerAutoplayAppend,
  autoplaySongIdsRef,
  lastAutoplaySeedIdRef,
  sleepTimerRef,
}: UseAudioPlaybackCommandsOptions) {
  const seekGenerationRef = useRef(0);
  const youtubeStartupFallbackSongIdRef = useRef<string | null>(null);
  const jioSaavnStartupFallbackSongIdRef = useRef<string | null>(null);
  const internalFallbackInFlightRef = useRef(false);
  const consecutiveUnplayableSkipsRef = useRef(0);
  const MAX_CONSECUTIVE_UNPLAYABLE_SKIPS = 4;
  const activeResolutionAbortRef = useRef<ResolutionCancellationToken | null>(null);
  useEffect(() => () => {
    activeResolutionAbortRef.current?.abort();
    activeResolutionAbortRef.current = null;
  }, []);
  const playSong = useCallback(
    async (song: Song, requestedQueue?: Song[], startPositionSeconds?: number, sourceRequestId?: number) => {
      if (!song?.id) return;
      const scope = getAccountScope();
      activeResolutionAbortRef.current?.abort();
      const resolutionController = createResolutionCancellationToken();
      activeResolutionAbortRef.current = resolutionController;
      const reqId = ++playRequestIdRef.current;
      pendingPlayRequestRef.current = {
        id: reqId,
        songId: song.id,
      };

      const hasRequestedQueue = Array.isArray(requestedQueue) && requestedQueue.length > 0;
      const candidateQueue = hasRequestedQueue ? requestedQueue : queueRef.current;
      const occurrenceIndex = candidateQueue.indexOf(song);
      const songIndexInQueue = occurrenceIndex >= 0 ? occurrenceIndex : candidateQueue.findIndex((s) => s.id === song.id);

      const isNewQueue = hasRequestedQueue
        ? !isSameQueueContent(requestedQueue, queueRef.current)
        : songIndexInQueue < 0;

      const q = hasRequestedQueue
        ? requestedQueue
        : songIndexInQueue >= 0
          ? queueRef.current
          : [song];

      const targetIndex = songIndexInQueue >= 0 ? songIndexInQueue : Math.max(0, q.findIndex((s) => s.id === song.id));
      const targetSong = q[targetIndex] || song;
      const playStartTrace = startPerfTrace("song_play_start", {
        provider: isYouTubeSong(targetSong) ? "youtube" : "catalog",
      });
      const sameSong = currentSongRef.current?.id === targetSong.id;
      if (!internalFallbackInFlightRef.current) {
        youtubeStartupFallbackSongIdRef.current = null;
        jioSaavnStartupFallbackSongIdRef.current = null;
        consecutiveUnplayableSkipsRef.current = 0;
      }
      if (youtubeStartupFallbackSongIdRef.current && youtubeStartupFallbackSongIdRef.current !== targetSong.id) {
        youtubeStartupFallbackSongIdRef.current = null;
      }
      if (jioSaavnStartupFallbackSongIdRef.current && jioSaavnStartupFallbackSongIdRef.current !== targetSong.id) {
        jioSaavnStartupFallbackSongIdRef.current = null;
      }

      const hotCachedUrl =
        !isNewQueue && !sameSong && TrackPlayer && isNativeQueueSyncedRef?.current
          ? streamUrlCache.current.get(targetSong.id) ||
            (isYouTubeSong(targetSong) && typeof peekYouTubeStream === "function"
              ? peekYouTubeStream(targetSong)?.url
              : typeof TrackPlayer.skip === "function"
                ? resolveAudioUrl(targetSong)
                : undefined)
          : undefined;
      const isHotInQueueSkip = Boolean(
        hotCachedUrl && /^https?:\/\//i.test(hotCachedUrl)
      );

      // Retire outgoing audio and its callbacks before URL resolution or UI swap.
      // For hot in-queue native skips, let ExoPlayer/AVQueuePlayer seek directly without pausing first.
      if (TrackPlayer?.beginTrackChange && !isHotInQueueSkip) TrackPlayer.beginTrackChange(sourceRequestId);
      else if (!TrackPlayer && canUseLightweightAudioFallback) ExpoAvPlayer.beginTrackChange();

      // 1. Instant local UI feedback
      setCurrentSong(targetSong);
      currentSongRef.current = targetSong;
      setQueue(q);
      queueRef.current = q;
      if (isNewQueue || !isShuffledRef.current) {
        originalQueueRef.current = q;
        setSourceQueue(q);
      }
      setQueueIndex(targetIndex);
      queueIndexRef.current = targetIndex;

      if (isNewQueue) {
        setUserQueuedSongIds([]);
        userQueuedSongIdsRef.current = [];
        if (autoplaySongIdsRef) autoplaySongIdsRef.current = [];
        if (lastAutoplaySeedIdRef) lastAutoplaySeedIdRef.current = null;
        if (isNativeQueueSyncedRef) isNativeQueueSyncedRef.current = false;
      } else {
        const prevIds = userQueuedSongIdsRef.current;
        if (prevIds.includes(targetSong.id)) {
          const next = prevIds.filter((id) => id !== targetSong.id);
          userQueuedSongIdsRef.current = next;
          setUserQueuedSongIds(next);
        }
      }

      desiredPlayStateRef.current = true;
      setIsPlaying(sourceRequestId == null);
      isPlayingRef.current = sourceRequestId == null;
      playbackLoadingRef.current = !isHotInQueueSkip;
      setPlaybackLoading(!isHotInQueueSkip);
      setSeekOverride(null);
      if (durationSecondsRef && !sameSong) durationSecondsRef.current = toDurationSeconds(targetSong.duration);
      const initialPos = typeof startPositionSeconds === "number" && startPositionSeconds > 0 ? startPositionSeconds : 0;
      positionSecondsRef.current = initialPos;
      setNativePosition(initialPos);

      updatePlaybackEngineSnapshot({
        currentSong: targetSong,
        queue: q,
        sourceQueue: originalQueueRef.current,
        userQueuedSongIds: isNewQueue ? [] : userQueuedSongIdsRef.current,
        autoplaySongIds: isNewQueue ? [] : (autoplaySongIdsRef?.current || []),
        queueIndex: targetIndex,
        desiredPlayState: true,
        isPlaying: sourceRequestId == null,
        isLoading: !isHotInQueueSkip,
        isReconnecting: false,
        isBuffering: false,
        error: null,
      });

      // Proactively fetch and append similar songs if queue is near end
      if (triggerAutoplayAppend && sleepTimerRef?.current?.mode !== "end-of-stack" && (q.length - targetIndex <= 2)) {
        void triggerAutoplayAppend(targetSong, q, () => sleepTimerRef?.current?.mode !== "end-of-stack");
      }

      // 2. Offload persistence completely off the critical tap path
      setTimeout(() => {
        if (reqId !== playRequestIdRef.current || !isCurrentAccount(scope)) return;
        playerPersistenceService.addRecentlyPlayed(targetSong).catch(() => {});
        playerPersistenceService.savePlayerState({
          currentSong: targetSong,
          queue: q,
          queueIndex: targetIndex,
          positionSeconds: Math.max(0, positionSecondsRef.current),
          updatedAt: Date.now(),
        }).catch(() => {});
      }, 800);

      const resolveWithTimeout = (timeoutMs: number) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        return Promise.race([
          resolvePlaybackUrlCached(targetSong, undefined, resolutionController.signal),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => {
              resolutionController.abort();
              reject(new Error("Audio stream resolution timed out."));
            }, timeoutMs);
          }),
        ]).finally(() => clearTimeout(timer));
      };

      const initialBudgetMs =
        isYouTubeSong(targetSong) || targetSong.source === "spotify" || targetSong.id.startsWith("sp_") || targetSong.id.startsWith("itunes_")
          ? 28000
          : 10000;

      let resolvedStreamLoaded = false;
      try {
        let audioUrl: string | null = null;
        try {
          audioUrl = await resolveWithTimeout(initialBudgetMs);
        } catch (initialResolutionError) {
          if (resolutionController.signal.aborted && reqId !== playRequestIdRef.current) return;
          if (!isRetryableResolutionError(targetSong, initialResolutionError)) throw initialResolutionError;
          if (reqId !== playRequestIdRef.current || !isCurrentAccount(scope) || !desiredPlayStateRef.current) return;
          updatePlaybackEngineSnapshot({ isReconnecting: true });
          await new Promise<void>(resolve => setTimeout(resolve, 1200));
          if (reqId !== playRequestIdRef.current || !isCurrentAccount(scope) || !desiredPlayStateRef.current) return;
          // One recovery attempt for the selected track with a fresh controller
          const retryController = createResolutionCancellationToken();
          activeResolutionAbortRef.current = retryController;
          let retryTimer: ReturnType<typeof setTimeout> | undefined;
          audioUrl = await Promise.race([
            resolvePlaybackUrlCached(targetSong, undefined, retryController.signal),
            new Promise<never>((_, reject) => {
              retryTimer = setTimeout(() => {
                retryController.abort();
                reject(new Error("Audio stream resolution timed out."));
              }, 15000);
            }),
          ]).finally(() => clearTimeout(retryTimer));
        }
        if (reqId !== playRequestIdRef.current || !isCurrentAccount(scope)) return;
        updatePlaybackEngineSnapshot({ isReconnecting: false });

        if (!audioUrl) {
          if (pendingPlayRequestRef.current?.id === reqId) {
            pendingPlayRequestRef.current = null;
          }
          desiredPlayStateRef.current = false;
          setIsPlaying(false);
          isPlayingRef.current = false;
          updatePlaybackEngineSnapshot({ desiredPlayState: false, isPlaying: false, isLoading: false, isBuffering: false,
            error: "Playback stream timed out or unavailable." });
          showPlaybackNotice("Playback stream timed out or unavailable.");
          return;
        }

        const resolvedSong = withResolvedPlaybackUrl(targetSong, audioUrl);
        resolvedStreamLoaded = true;
        currentSongRef.current = resolvedSong;
        setCurrentSong(resolvedSong);

        if (TrackPlayer) {
          const ready = isPlayerReady || (await ensurePlayerReady());
          if (reqId !== playRequestIdRef.current) return;
          if (!ready) {
            if (pendingPlayRequestRef.current?.id === reqId) {
              pendingPlayRequestRef.current = null;
            }
            desiredPlayStateRef.current = false;
            setIsPlaying(false);
            isPlayingRef.current = false;
            updatePlaybackEngineSnapshot({ desiredPlayState: false, isPlaying: false, isLoading: false, isBuffering: false,
              error: "Audio player initialization failed." });
            showPlaybackNotice("Audio player initialization failed.");
            return;
          }

          await enqueueNativeQueueMutation(async () => {
            if (reqId !== playRequestIdRef.current) return;

            const targetTrack = songToTrack(targetSong, audioUrl, streamUrlCache.current);

            // Fast path: native queue already synchronized -> skip + play directly
            if (!isNewQueue && isNativeQueueSyncedRef?.current) {
              try {
                const nativeQueue = await TrackPlayer!.getQueue();
                if (reqId !== playRequestIdRef.current) return;
                const nativeTrack = nativeQueue[targetIndex];
                // Resolution may replace an expired URL or revoke a managed
                // local file. Only reuse the native item if it still matches.
                if (nativeTrack?.id === targetSong.id && nativeTrack.url === audioUrl && areHeaderMapsEqual(nativeTrack.headers, targetTrack.headers) && typeof TrackPlayer!.skip === "function") {
                  await TrackPlayer!.skip(targetIndex, initialPos);
                  if (reqId !== playRequestIdRef.current) return;
                  if (desiredPlayStateRef.current === false) {
                    await TrackPlayer!.pause();
                    if (pendingPlayRequestRef.current?.id === reqId) pendingPlayRequestRef.current = null;
                  } else {
                    await TrackPlayer!.play();
                  }
                  if (reqId === playRequestIdRef.current) {
                    playbackLoadingRef.current = false;
                    setPlaybackLoading(false);
                    updatePlaybackEngineSnapshot({ isLoading: false, isBuffering: false });
                    prefetchAdjacentTrackStreams(q, targetIndex);
                  }
                  return;
                }
                if (
                  sourceRequestId != null &&
                  nativeTrack?.id === targetSong.id &&
                  typeof TrackPlayer!.updateCurrentTrack === "function"
                ) {
                  await TrackPlayer!.updateCurrentTrack(targetIndex, targetTrack);
                  if (reqId !== playRequestIdRef.current) return;
                  if (initialPos > 0 && typeof TrackPlayer!.seekTo === "function") {
                    await TrackPlayer!.seekTo(initialPos).catch(() => {});
                  }
                  if (reqId !== playRequestIdRef.current) return;
                  if (desiredPlayStateRef.current === false) await TrackPlayer!.pause();
                  else await TrackPlayer!.play();
                  return;
                }
                if (isNativeQueueSyncedRef) isNativeQueueSyncedRef.current = false;
              } catch {
                if (isNativeQueueSyncedRef) isNativeQueueSyncedRef.current = false;
              }
            }

            // Sync native queue without blocking on bulk URL scrape
            let usedSingleTrackLoad = false;
            try {
              const nativeTracks = q.map((queueSong, index) => {
                if (index === targetIndex) return targetTrack;
                const cachedUrl = streamUrlCache.current.get(queueSong.id) ||
                  (isYouTubeSong(queueSong) ? '' : resolveAudioUrl(queueSong));
                return songToTrack(queueSong, cachedUrl || null, streamUrlCache.current);
              });

              const hasValidUrl = (t: any) => TrackPlayer!.supportsUnresolvedQueue || (typeof t?.url === "string" && t.url.length > 5);
              const allTracksValid = nativeTracks.length === q.length && nativeTracks.every(hasValidUrl);

              if (allTracksValid) {
                await TrackPlayer!.setQueue(nativeTracks, targetIndex, initialPos);
                if (isNativeQueueSyncedRef) isNativeQueueSyncedRef.current = true;
              } else {
                usedSingleTrackLoad = true;
                await TrackPlayer!.load(targetTrack, initialPos);
                if (isNativeQueueSyncedRef) isNativeQueueSyncedRef.current = false;
              }
            } catch (queueErr) {
              logger.error("[Player] Native track load failed:", queueErr);
              if (reqId !== playRequestIdRef.current || !isCurrentAccount(scope)) return;
              if (usedSingleTrackLoad) throw queueErr;
              await TrackPlayer!.load(targetTrack, initialPos);
              if (isNativeQueueSyncedRef) isNativeQueueSyncedRef.current = false;
            }

            if (reqId !== playRequestIdRef.current) return;
            if (desiredPlayStateRef.current === false) await TrackPlayer!.pause();
            else {
              await TrackPlayer!.play();
              consecutiveUnplayableSkipsRef.current = 0;
              prefetchAdjacentTrackStreams(q, targetIndex);
              void playStartTrace.then((t) => t.stop(undefined, { outcome: "playing" }));
              logSongPlay({
                song_id: targetSong.id,
                song_title: targetSong.title || "Unknown",
                artist: targetSong.artist || "Unknown",
                source_screen: getCurrentScreenName(),
              });
            }
          });

          if (reqId !== playRequestIdRef.current) return;
        } else if (canUseLightweightAudioFallback) {
          if (reqId !== playRequestIdRef.current) return;
          const shouldPlay = () => reqId === playRequestIdRef.current && isCurrentAccount(scope) && desiredPlayStateRef.current !== false;
          await ExpoAvPlayer.loadAndPlay(audioUrl, resolvedSong, shouldPlay, initialPos);
          consecutiveUnplayableSkipsRef.current = 0;
          if (reqId === playRequestIdRef.current) {
            prefetchAdjacentTrackStreams(q, targetIndex);
            void playStartTrace.then((t) => t.stop(undefined, { outcome: "playing_expo_av" }));
            logSongPlay({
              song_id: targetSong.id,
              song_title: targetSong.title || "Unknown",
              artist: targetSong.artist || "Unknown",
              source_screen: getCurrentScreenName(),
            });
          }
        }
      } catch (error) {
        void playStartTrace.then((t) => t.stop(undefined, { outcome: "error" }));
        if (reqId !== playRequestIdRef.current) return;
        const failedStream = peekYouTubeStream(targetSong, undefined, true);
        // Only fall back on player startup/open failure after resolution returned a candidate,
        // and allow at most one switch per provider per song to guarantee loop-free termination.
        if (
          resolvedStreamLoaded &&
          isCurrentAccount(scope) &&
          desiredPlayStateRef.current !== false &&
          failedStream?.clientProfile === "JIOSAAVN" &&
          jioSaavnStartupFallbackSongIdRef.current !== targetSong.id
        ) {
          jioSaavnStartupFallbackSongIdRef.current = targetSong.id;
          rejectYouTubeStream(targetSong);
          internalFallbackInFlightRef.current = true;
          try {
            await playSongRef.current(targetSong, q, initialPos);
          } finally {
            internalFallbackInFlightRef.current = false;
          }
          return;
        }
        // When an extracted YouTube CDN URL fails during player startup, reject it once so recovery can switch to JioSaavn fallback.
        if (
          resolvedStreamLoaded &&
          isCurrentAccount(scope) &&
          desiredPlayStateRef.current !== false &&
          isYouTubeSong(targetSong) &&
          failedStream &&
          failedStream.clientProfile !== "JIOSAAVN" &&
          youtubeStartupFallbackSongIdRef.current !== targetSong.id &&
          !/LOGIN_REQUIRED|SIGN_IN_REQUIRED|confirm.*not a bot/i.test(youTubePlaybackErrorDetails(error))
        ) {
          youtubeStartupFallbackSongIdRef.current = targetSong.id;
          rejectYouTubeStream(targetSong);
          internalFallbackInFlightRef.current = true;
          try {
            await playSongRef.current(targetSong, q, initialPos);
          } finally {
            internalFallbackInFlightRef.current = false;
          }
          return;
        }
        const nativeStartupTimedOut = error instanceof Error && /^Audio (?:loading|start) timed out\.$/.test(error.message);
        const failureDetail = youTubePlaybackErrorDetails(error);
        const upstreamRequiresSignIn = isYouTubeSong(targetSong) && /LOGIN_REQUIRED|SIGN_IN_REQUIRED/.test(failureDetail);

        const canSkipUnplayableTrack = shouldSkipUnplayableTrack({
          hasTrackPlayer: Boolean(TrackPlayer),
          isCurrentAccount: isCurrentAccount(scope),
          desiredPlayState: desiredPlayStateRef.current,
          queueLength: q.length,
          song: targetSong,
          jioSaavnFallbackAttempted: jioSaavnStartupFallbackSongIdRef.current === targetSong.id,
          youtubeFallbackAttempted: youtubeStartupFallbackSongIdRef.current === targetSong.id,
          failureDetail,
          nativeStartupTimedOut,
          error,
        });

        const nextSkipIndex = getNextSkipIndex(targetIndex, q.length, repeatModeRef.current);

        if (
          canSkipUnplayableTrack &&
          nextSkipIndex >= 0 &&
          nextSkipIndex !== targetIndex &&
          consecutiveUnplayableSkipsRef.current < MAX_CONSECUTIVE_UNPLAYABLE_SKIPS
        ) {
          consecutiveUnplayableSkipsRef.current += 1;
          showPlaybackNotice("Skipping unplayable song…");
          internalFallbackInFlightRef.current = true;
          try {
            await playSongRef.current(q[nextSkipIndex], q, 0);
          } finally {
            internalFallbackInFlightRef.current = false;
          }
          return;
        }

        const hitSkipLimit = consecutiveUnplayableSkipsRef.current >= MAX_CONSECUTIVE_UNPLAYABLE_SKIPS;
        consecutiveUnplayableSkipsRef.current = 0;

        const notice = hitSkipLimit
          ? "Could not play songs in this queue. Playback stopped."
          : isYouTubeSong(targetSong)
            ? youTubePlaybackErrorMessage(error)
            : "Could not start playback.";
        // A missing `playing` event by the startup deadline is not a native
        // decoder error. Verification errors are terminal for this connection;
        // retain the selected song and never advance the queue on failure.
        if (nativeStartupTimedOut || upstreamRequiresSignIn) {
          logger.warn(upstreamRequiresSignIn ? "[Player] Upstream requires verification for this track" : "[Player] Audio startup is still pending after the native wait window",
            { songId: targetSong.id, reason: upstreamRequiresSignIn ? "sign_in_required" : "startup_timeout",
              ...(upstreamRequiresSignIn ? { cause: youTubePlaybackErrorDetails(error) } : {}) });
        } else {
          // Release logging retains the first string only; include sanitized
          // extraction diagnostics there so physical-device failures are traceable.
          const extractionDiagnostics = (error as { diagnostics?: unknown } | null)?.diagnostics;
          logger.error(isYouTubeSong(targetSong)
            ? `[Player] playSong failed ${JSON.stringify({ songId: targetSong.id, message: notice, cause: youTubePlaybackErrorDetails(error), ...(extractionDiagnostics ? { diagnostics: extractionDiagnostics } : {}) })}`
            : "[Player] playSong failed", error);
        }
        recordNonFatalError(error, "audio:playSong", {
          songId: targetSong.id,
          provider: isYouTubeSong(targetSong) ? "youtube" : "catalog",
        });
        if (pendingPlayRequestRef.current?.id === reqId) {
          pendingPlayRequestRef.current = null;
        }
        desiredPlayStateRef.current = false;
        if (TrackPlayer?.cancelTrackChange) {
          void enqueueNativeQueueMutation(async () => {
            if (reqId === playRequestIdRef.current && desiredPlayStateRef.current === false) {
              await TrackPlayer.cancelTrackChange();
            }
          }).catch(error => logger.warn("[Audio] Track-change cleanup failed", error));
        }
        setIsPlaying(false);
        isPlayingRef.current = false;
        playbackLoadingRef.current = false;
        setPlaybackLoading(false);
        updatePlaybackEngineSnapshot({ desiredPlayState: false, isPlaying: false, isLoading: false, isBuffering: false,
          error: nativeStartupTimedOut ? "Audio playback timed out. Tap Play to retry." : notice });
        if (!nativeStartupTimedOut) showPlaybackNotice(notice);
      } finally {
        void playStartTrace.then((t) => t.stop());
        if (reqId === playRequestIdRef.current) {
          pendingPlayRequestRef.current = null;
          playbackLoadingRef.current = false;
          setPlaybackLoading(false);
          updatePlaybackEngineSnapshot({ isLoading: false, isReconnecting: false });
        }
      }
    },
    [
      currentSongRef,
      durationSecondsRef,
      positionSecondsRef,
      enqueueNativeQueueMutation,
      ensurePlayerReady,
      isNativeQueueSyncedRef,
      isPlayerReady,
      isPlayingRef,
      isShuffledRef,
      originalQueueRef,
      playRequestIdRef,
      playSongRef,
      playbackLoadingRef,
      pendingPlayRequestRef,
      prefetchAdjacentTrackStreams,
      queueIndexRef,
      queueRef,
      repeatModeRef,
      resolvePlaybackUrlCached,
      setCurrentSong,
      setIsPlaying,
      setNativePosition,
      setPlaybackLoading,
      setQueue,
      setQueueIndex,
      setSeekOverride,
      setSourceQueue,
      setUserQueuedSongIds,
      showPlaybackNotice,
      streamUrlCache,
      TrackPlayer,
      userQueuedSongIdsRef,
      desiredPlayStateRef,
      canUseLightweightAudioFallback,
      autoplaySongIdsRef,
      lastAutoplaySeedIdRef,
      sleepTimerRef,
      triggerAutoplayAppend,
    ]
  );

  useEffect(() => {
    playSongRef.current = playSong;
  }, [playSong, playSongRef]);

  const togglePlay = useCallback(async () => {
    if (!currentSongRef.current) {
      if (queueRef.current.length > 0) {
        const target = queueRef.current[queueIndexRef.current] || queueRef.current[0];
        if (target) {
          const resumePos = positionSecondsRef.current > 0 ? positionSecondsRef.current : 0;
          void playSong(target, queueRef.current, resumePos);
        }
      }
      return;
    }

    const nextPlayState = !(desiredPlayStateRef.current ?? isPlayingRef.current);
    desiredPlayStateRef.current = nextPlayState;
    const requestId = playRequestIdRef.current;
    const selectedSongId = currentSongRef.current?.id;
    const isCurrent = () => requestId === playRequestIdRef.current &&
      selectedSongId === currentSongRef.current?.id && desiredPlayStateRef.current === nextPlayState;

    try {
      if (nextPlayState && pendingPlayRequestRef.current?.id === requestId) {
        setIsPlaying(true);
        isPlayingRef.current = true;
        updatePlaybackEngineSnapshot({ desiredPlayState: true, isPlaying: true });
        return;
      }
      // Signed URLs can expire while paused. Keep local downloads independent
      // and reload remote YouTube audio at the exact saved position.
      const activeSong = currentSongRef.current;
      if (nextPlayState && isYouTubeSong(activeSong) &&
        !/^(file|content):\/\/|^\//i.test(activeSong.audioUrl || "") && !peekYouTubeStream(activeSong)) {
        await playSong(activeSong, queueRef.current, Math.max(0, positionSecondsRef.current));
        return;
      }
      if (TrackPlayer) {
        if (nextPlayState) {
          setIsPlaying(true);
          isPlayingRef.current = true;
          updatePlaybackEngineSnapshot({ desiredPlayState: true, isPlaying: true });
          const ready = isPlayerReady || (await ensurePlayerReady());
          if (!isCurrent()) return;
          if (!ready) {
            desiredPlayStateRef.current = false;
            isPlayingRef.current = false;
            setIsPlaying(false);
            updatePlaybackEngineSnapshot({ desiredPlayState: false, isPlaying: false, error: "Audio player initialization failed." });
            showPlaybackNotice("Audio player initialization failed.");
            return;
          }
          if (ready) {
            const [activeTrack, playbackState] = await Promise.all([
              TrackPlayer.getActiveTrack().catch(() => null),
              TrackPlayer.getPlaybackState().catch(() => null),
            ]);
            if (!isCurrent()) return;
            const rawState = typeof playbackState === "object" ? (playbackState as any)?.state : playbackState;

            const activeId = activeTrack?.id ? String(activeTrack.id) : null;
            const currentId = currentSongRef.current?.id ? String(currentSongRef.current.id) : null;
            const isTrackValid = activeTrack && activeTrack.url && activeId === currentId;

            // If native player has no active track, wrong track, or state is none/stopped/error:
            if (
              !isTrackValid ||
              rawState === State.None ||
              rawState === State.Stopped ||
              rawState === State.Error
            ) {
              const resumePos = positionSecondsRef.current > 0 ? positionSecondsRef.current : 0;
              await playSong(currentSongRef.current, queueRef.current, resumePos);
              return;
            }

            if (rawState === State.Ended) {
              await playSong(currentSongRef.current, queueRef.current, 0);
              return;
            }

            try {
              await enqueueNativeQueueMutation(async () => {
                if (!isCurrent()) return;
                await TrackPlayer.play();
              });
            } catch (playErr) {
              if (!isCurrent()) return;
              logger.warn("[Player] TrackPlayer.play() failed, reloading track via playSong:", playErr);
              const resumePos = positionSecondsRef.current > 0 ? positionSecondsRef.current : 0;
              await playSong(currentSongRef.current, queueRef.current, resumePos);
            }
          }
        } else {
          setIsPlaying(false);
          isPlayingRef.current = false;
          updatePlaybackEngineSnapshot({ desiredPlayState: false, isPlaying: false });
          await enqueueNativeQueueMutation(async () => {
            if (!isCurrent()) return;
            await TrackPlayer.pause();
          });
        }
      } else if (canUseLightweightAudioFallback) {
        if (nextPlayState) {
          if (ExpoAvPlayer.isEnded()) {
            await playSong(currentSongRef.current, queueRef.current, 0);
          } else if (ExpoAvPlayer.isLoaded()) {
            ExpoAvPlayer.play();
            setIsPlaying(true);
            isPlayingRef.current = true;
            updatePlaybackEngineSnapshot({ desiredPlayState: true, isPlaying: true });
          } else {
            const resumePos = positionSecondsRef.current > 0 ? positionSecondsRef.current : 0;
            void playSong(currentSongRef.current, queueRef.current, resumePos);
          }
        } else {
          setIsPlaying(false);
          isPlayingRef.current = false;
          updatePlaybackEngineSnapshot({ desiredPlayState: false, isPlaying: false });
          try { ExpoAvPlayer.pause(); } catch {}
        }
      }
    } catch (error) {
      if (!isCurrent()) return;
      logger.error("[Player] togglePlay failed", error);
      if (nextPlayState && currentSongRef.current) {
        const resumePos = positionSecondsRef.current > 0 ? positionSecondsRef.current : 0;
        void playSong(currentSongRef.current, queueRef.current, resumePos);
      }
    }
  }, [
    State,
    canUseLightweightAudioFallback,
    currentSongRef,
    desiredPlayStateRef,
    enqueueNativeQueueMutation,
    ensurePlayerReady,
    isPlayerReady,
    isPlayingRef,
    playSong,
    positionSecondsRef,
    pendingPlayRequestRef,
    queueIndexRef,
    queueRef,
    setIsPlaying,
    playRequestIdRef,
    showPlaybackNotice,
    TrackPlayer,
  ]);

  useEffect(() => {
    togglePlayRef.current = togglePlay;
  }, [togglePlay, togglePlayRef]);

  const nextSong = useCallback(async () => {
    const requestId = playRequestIdRef.current;
    const selectedSong = currentSongRef.current;
    const stillCurrent = () => requestId === playRequestIdRef.current && currentSongRef.current === selectedSong;
    const cq = queueRef.current;
    const ci = queueIndexRef.current;
    if (cq.length === 0) return;

    if (repeatModeRef.current === "all" || ci < cq.length - 1) {
      await playSong(cq[(ci + 1) % cq.length], cq);
    } else {
      // Reached end of queue: check smart autoplay before stopping
      try {
        const settings = await getSettings();
        if (!stillCurrent()) return;
        if (
          settings?.smartAutoplayEnabled &&
          sleepTimerRef?.current?.mode !== "end-of-stack" &&
          triggerAutoplayAppend
        ) {
          const seed = cq[ci] || currentSongRef.current;
          if (seed) {
            showPlaybackNotice("Finding similar songs...");
            const recs = await triggerAutoplayAppend(seed, cq, () => sleepTimerRef?.current?.mode !== "end-of-stack");
            if (!stillCurrent() || desiredPlayStateRef.current === false) return;
            if (recs.length > 0) {
              void playSong(recs[0], queueRef.current);
              return;
            }
          }
        }
      } catch (err) {
        logger.warn("[Player] Autoplay nextSong error:", err);
      }

      if (!stillCurrent()) return;
      desiredPlayStateRef.current = false;
      if (TrackPlayer) await TrackPlayer.pause().catch(() => {});
      else if (canUseLightweightAudioFallback) {
        try { ExpoAvPlayer.pause(); } catch {}
      }
      if (!stillCurrent()) return;
      setIsPlaying(false);
      isPlayingRef.current = false;
      updatePlaybackEngineSnapshot({ isPlaying: false, desiredPlayState: false });
    }
  }, [
    TrackPlayer,
    canUseLightweightAudioFallback,
    desiredPlayStateRef,
    currentSongRef,
    isPlayingRef,
    playSong,
    playRequestIdRef,
    queueIndexRef,
    queueRef,
    repeatModeRef,
    setIsPlaying,
    showPlaybackNotice,
    sleepTimerRef,
    triggerAutoplayAppend,
  ]);

  useEffect(() => {
    nextSongRef.current = nextSong;
  }, [nextSong, nextSongRef]);

  const seekTo = useCallback(
    async (progress: number) => {
      if (!Number.isFinite(progress)) return;
      const seekGeneration = ++seekGenerationRef.current;
      const songId = currentSongRef.current?.id;
      const requestId = playRequestIdRef?.current;
      const isCurrent = () => seekGeneration === seekGenerationRef.current &&
        requestId === playRequestIdRef?.current && currentSongRef.current?.id === songId;
      const native = TrackPlayer && isPlayerReady;
      let engineProgress: { position: number; duration: number } | undefined;
      if (native && typeof TrackPlayer.getProgress === "function") engineProgress = await TrackPlayer.getProgress().catch(() => undefined);
      else if (canUseLightweightAudioFallback) engineProgress = ExpoAvPlayer.getProgress();
      if (!isCurrent()) return;
      const reportedDuration = Number.isFinite(engineProgress?.duration) && engineProgress!.duration > 0
        ? engineProgress!.duration : (durationSecondsRef?.current && durationSecondsRef.current > 0)
        ? durationSecondsRef.current
        : toDurationSeconds(currentSongRef.current?.duration);
      // Native owns its clock; resolver metadata is only a missing-duration fallback.
      const durationSeconds = native
        ? playbackDuration(engineProgress?.duration ?? 0) || playbackDuration(0, currentSongRef.current?.playbackDurationSeconds) || playbackDuration(reportedDuration)
        : playbackDuration(reportedDuration, currentSongRef.current?.playbackDurationSeconds);
      if (durationSeconds <= 0 || (!native && !canUseLightweightAudioFallback)) return;
      if (durationSecondsRef) durationSecondsRef.current = durationSeconds;

      const seconds = playbackPosition(progress * durationSeconds, durationSeconds);
      setSeekOverride({
        songId: currentSongRef.current?.id || null,
        seconds,
        startedAt: Date.now(),
      });
      try {
        if (native) await TrackPlayer.seekTo(seconds);
        else await ExpoAvPlayer.seekTo(seconds);
      } catch {
        if (!isCurrent()) return;
        setSeekOverride(null);
        if (Number.isFinite(engineProgress?.position)) setNativePosition(engineProgress!.position);
        showPlaybackNotice("Could not seek this audio. Please try again.");
      }
    },
    [canUseLightweightAudioFallback, currentSongRef, durationSecondsRef, isPlayerReady, playRequestIdRef, setNativePosition, setSeekOverride, showPlaybackNotice, TrackPlayer]
  );

  useEffect(() => {
    seekToRef.current = seekTo;
  }, [seekTo, seekToRef]);

  const prevSong = useCallback(async (mode?: "track") => {
    const cq = queueRef.current;
    const ci = queueIndexRef.current;
    const restartCurrent = () => {
      const loaded =
        (TrackPlayer && isPlayerReady && (isNativeQueueSyncedRef?.current || isPlayingRef.current)) ||
        (!TrackPlayer && canUseLightweightAudioFallback && ExpoAvPlayer.isLoaded());
      if (loaded) {
        void seekTo(0);
        return;
      }
      const active = currentSongRef.current;
      if (desiredPlayStateRef.current === true && active) {
        void playSong(active, cq, 0);
        return;
      }
      setSeekOverride(null);
      positionSecondsRef.current = 0;
      setNativePosition(0);
    };

    if (mode !== "track" && positionSecondsRef.current > 3) {
      restartCurrent();
      return;
    }

    if (cq.length === 0 || (mode === "track" && (cq.length < 2 || ci < 0 || ci >= cq.length))) return;

    if (repeatModeRef.current === "all" || ci > 0) {
      void playSong(cq[(ci - 1 + cq.length) % cq.length], cq);
    } else if (mode !== "track") {
      restartCurrent();
    }
  }, [
    TrackPlayer,
    canUseLightweightAudioFallback,
    currentSongRef,
    desiredPlayStateRef,
    isNativeQueueSyncedRef,
    isPlayerReady,
    isPlayingRef,
    playSong,
    positionSecondsRef,
    queueIndexRef,
    queueRef,
    repeatModeRef,
    seekTo,
    setNativePosition,
    setSeekOverride,
  ]);

  useEffect(() => {
    prevSongRef.current = prevSong;
  }, [prevSong, prevSongRef]);

  return {
    playSong,
    togglePlay,
    nextSong,
    prevSong,
    seekTo,
  };
}

import { getSettings } from "@/lib/storage";
import { getAccountScope, isCurrentAccount } from "@/lib/accountScope";
import { isYouTubeSong, peekYouTubeStream, rejectYouTubeStream } from "@/services/youtube/YouTubeMusic";
import { logSongComplete } from "@/lib/analytics";
import { recordNonFatalError } from "@/lib/crashlytics";
import { logger } from "@/lib/logger";
import type { Song } from "@/lib/musicData";
import { updatePlaybackEngineSnapshot } from "@/services/audio/PlaybackEngine";
import { updatePlaybackProgress } from "@/services/audio/playbackProgressStore";
import type { SeekOverride } from "@/services/audio/audioProgressTracking";
import type { PendingPlayRequest } from "@/services/audio/usePlayerCoreState";
import { playerPersistenceService } from "@/services/player/playerPersistenceService";
import type { SleepTimerState, PlaybackQualityState } from "@/types/playbackTypes";
import { toDurationSeconds } from "@/utils/timeFormatters";
import { useEffect,useRef,type MutableRefObject } from "react";
import { AppState } from "react-native";
import type { NativePlaybackPlayer, State as AudioState, Event as AudioEvent } from "./NativePlaybackPlayer";
type SourceRequest = { requestId?: number; index?: number; trackId?: string; position?: number; refresh?: boolean };

interface UseAudioSyncListenersOptions {
  getCachedPlaybackQuality?: (songId: string, url: string) => PlaybackQualityState | undefined;
  setPlaybackQuality?: (update: (previous: PlaybackQualityState) => PlaybackQualityState) => void;
  isPlayerReady: boolean;
  TrackPlayer: NativePlaybackPlayer | null;
  Event: typeof AudioEvent;
  State: typeof AudioState;
  subscribeTrackPlayerEvent: (eventName: unknown, listener: (...args: any[]) => void) => () => void;
  currentSong: Song | null;
  currentSongRef: MutableRefObject<Song | null>;
  setCurrentSong: (song: Song | null) => void;
  queueRef: MutableRefObject<Song[]>;
  queueIndex: number;
  queueIndexRef: MutableRefObject<number>;
  setQueueIndex: (index: number) => void;
  setIsPlaying: (playing: boolean) => void;
  isPlayingRef: MutableRefObject<boolean>;
  setPlaybackLoading: (loading: boolean) => void;
  playbackLoadingRef: MutableRefObject<boolean>;
  desiredPlayStateRef: MutableRefObject<boolean | null>;
  pendingPlayRequestRef: MutableRefObject<PendingPlayRequest | null>;
  playRequestIdRef?: MutableRefObject<number>;
  positionSecondsRef: MutableRefObject<number>;
  streamUrlCache: MutableRefObject<Map<string, string>>;
  setNativePosition: (pos: number) => void;
  setNativeDuration: (value: number | ((previous: number) => number), source?: "media" | "catalog") => void;
  setSeekOverride: (override: SeekOverride) => void;
  prefetchAdjacentTrackStreams: (queue: Song[], index: number) => void;
  sleepTimerRef: MutableRefObject<SleepTimerState | null>;
  clearSleepTimer: () => void;
  showPlaybackNotice: (msg: string) => void;
  playSongRef: MutableRefObject<(song: Song, queue?: Song[], startPositionSeconds?: number, sourceRequestId?: number) => Promise<void> | void>;
  nextSongRef: MutableRefObject<() => void>;
  prevSongRef: MutableRefObject<(mode?: "track") => void>;
  isNativeQueueSyncedRef?: MutableRefObject<boolean>;
  triggerAutoplayAppend?: (seedSong: Song, currentQueue: Song[], shouldAppend?: () => boolean) => Promise<Song[]>;
  repeatMode?: "off" | "all" | "one";
  repeatModeRef?: MutableRefObject<"off" | "all" | "one">;
}

export function useAudioSyncListeners({
  setPlaybackQuality,
  getCachedPlaybackQuality,
  isPlayerReady,
  TrackPlayer,
  Event,
  State,
  subscribeTrackPlayerEvent,
  currentSong,
  currentSongRef,
  setCurrentSong,
  queueRef,
  queueIndex,
  queueIndexRef,
  setQueueIndex,
  setIsPlaying,
  isPlayingRef,
  setPlaybackLoading,
  playbackLoadingRef,
  desiredPlayStateRef,
  pendingPlayRequestRef,
  playRequestIdRef,
  positionSecondsRef,
  streamUrlCache,
  setNativePosition,
  setNativeDuration,
  setSeekOverride,
  prefetchAdjacentTrackStreams,
  sleepTimerRef,
  clearSleepTimer,
  showPlaybackNotice,
  playSongRef,
  nextSongRef,
  prevSongRef,
  isNativeQueueSyncedRef,
  triggerAutoplayAppend,
  repeatMode,
  repeatModeRef,
}: UseAudioSyncListenersOptions) {
  const sourceResolverRef = useRef<((event: SourceRequest) => Promise<void>) | null>(null);
  const stallRetryRef = useRef<{ songId: string; position: number } | null>(null);
  const recoveredYouTubePlaybackErrorSongIdRef = useRef<string | null>(null);
  // TrackPlayer native event handlers
  useEffect(() => {
    if (!isPlayerReady || !TrackPlayer) return;

    let bufferTimer: ReturnType<typeof setTimeout> | undefined;
    let bufferCheckPending = false;
    let bufferGeneration = 0;
    let nativeBuffering = false;
    const stopBufferWatch = () => {
      if (bufferTimer !== undefined) clearTimeout(bufferTimer);
      bufferTimer = undefined;
      bufferCheckPending = false;
      bufferGeneration++;
    };
    const pauseIntent = () => {
      stopBufferWatch();
      desiredPlayStateRef.current = false;
      setIsPlaying(false);
      isPlayingRef.current = false;
      updatePlaybackEngineSnapshot({ desiredPlayState: false, isPlaying: false, isBuffering: false });
    };
    const playIntent = () => {
      desiredPlayStateRef.current = true;
      setIsPlaying(true);
      isPlayingRef.current = true;
      updatePlaybackEngineSnapshot({ desiredPlayState: true, isPlaying: true });
    };
    let disposed = false;
    const watchBuffering = () => {
      const song = currentSongRef.current;
      if (!song || bufferTimer !== undefined || bufferCheckPending || !desiredPlayStateRef.current) return;
      const scope = getAccountScope();
      const request = playRequestIdRef?.current;
      const index = queueIndexRef.current;
      const generation = bufferGeneration;
      const isCurrent = () => !disposed && generation === bufferGeneration && isCurrentAccount(scope) &&
        request === playRequestIdRef?.current && currentSongRef.current?.id === song.id &&
        index === queueIndexRef.current && desiredPlayStateRef.current === true;
      bufferTimer = setTimeout(() => {
        bufferTimer = undefined;
        if (!isCurrent()) return;
        bufferCheckPending = true;
        void TrackPlayer.getPlaybackSnapshot().then(async state => {
          const track = state.queue[state.index];
          if (!isCurrent() || state.state !== State.Buffering || !state.playWhenReady || !track?.url ||
            track.id !== song.id || state.sourceRequest) return;
          // The latest native clock may be behind the last JS sample after a backward seek.
          const position = Number.isFinite(state.position) && state.position >= 0
            ? state.position : Math.max(0, positionSecondsRef.current);
          const retry = stallRetryRef.current;
          if (retry?.songId !== song.id || position > retry.position + 5) {
            stallRetryRef.current = { songId: song.id, position };
            if (isYouTubeSong(song)) rejectYouTubeStream(song);
            else streamUrlCache.current.delete(song.id);
            if (isCurrent()) await playSongRef.current(song, queueRef.current, position);
            return;
          }
          pauseIntent();
          stallRetryRef.current = null;
          playbackLoadingRef.current = false;
          pendingPlayRequestRef.current = null;
          setPlaybackLoading(false);
          updatePlaybackEngineSnapshot({ isLoading: false, isBuffering: false, isReconnecting: false,
            error: "Audio is still buffering. Tap Play to retry." });
          // Keep the current source and position available for an explicit retry.
          await TrackPlayer.pause();
        }).catch(error => logger.warn("[Audio] Buffering recovery failed", error)).finally(() => {
          if (generation === bufferGeneration) bufferCheckPending = false;
        });
      }, 30_000);
    };
    const wantsSource = () => desiredPlayStateRef.current !== false;
    let lastSourceRequestId: number | undefined;
    const validatingSourceRequests = new Set<number>();
    const resolveSelectedSource = async (event: SourceRequest) => {
      const resolvingSameTrackInJs = Boolean(
        playbackLoadingRef.current &&
        pendingPlayRequestRef.current &&
        pendingPlayRequestRef.current.songId === event.trackId
      );
      if (disposed || typeof event.requestId !== "number" || !Number.isFinite(event.requestId) || event.requestId === lastSourceRequestId ||
        validatingSourceRequests.has(event.requestId) ||
        typeof event.index !== "number" || !Number.isInteger(event.index) || !event.trackId ||
        !wantsSource() || (!event.refresh && resolvingSameTrackInJs)) return;
      validatingSourceRequests.add(event.requestId);
      try {
      const scope = getAccountScope();
      const revision = playRequestIdRef?.current;
      const selectedSong = currentSongRef.current;
      const logicalIndex = queueIndexRef.current;
      const state = await TrackPlayer.getPlaybackSnapshot();
      const request = state.sourceRequest;
      const sameJsResolving = Boolean(
        playbackLoadingRef.current &&
        pendingPlayRequestRef.current &&
        pendingPlayRequestRef.current.songId === event.trackId
      );
      if (disposed || !isCurrentAccount(scope) || revision !== playRequestIdRef?.current || selectedSong !== currentSongRef.current ||
        logicalIndex !== queueIndexRef.current || !wantsSource() || (!event.refresh && sameJsResolving) ||
        request?.requestId !== event.requestId || request.index !== event.index || request.trackId !== event.trackId ||
        state.index !== event.index || state.queue[state.index]?.id !== event.trackId || (!event.refresh && state.queue[state.index]?.url)) return;
      const song = isNativeQueueSyncedRef?.current ? queueRef.current[event.index] : queueRef.current[logicalIndex];
      if (!song || song.id !== event.trackId || currentSongRef.current?.id !== song.id) return;
      if (event.refresh) {
        if (isYouTubeSong(song)) rejectYouTubeStream(song);
        else streamUrlCache.current.delete(song.id);
      }
      const position = typeof event.position === "number" && Number.isFinite(event.position) ? Math.max(0, event.position) : 0;
      lastSourceRequestId = event.requestId;
      try {
        await playSongRef.current(song, queueRef.current, position, event.requestId);
      } finally {
        // Success replaces the source and retires its token. A provider failure
        // leaves the same pending token: settle it without a later second error
        // from the native deadline. Newer native requests cannot be affected.
        await TrackPlayer.finishSourceRequest?.(event.requestId);
      }
      } finally { validatingSourceRequests.delete(event.requestId); }
    };
    sourceResolverRef.current = resolveSelectedSource;
    const reconcileActiveTrack = (event: any) => {
        const currentQ = queueRef.current;
        if (event?.externalSelection && playRequestIdRef) {
          playRequestIdRef.current += 1;
          pendingPlayRequestRef.current = null;
          playbackLoadingRef.current = false;
          setPlaybackLoading(false);
        }

        // 1. Identify track by ID if available from native event
        const activeTrackId =
          typeof event?.track?.id === "string"
            ? event?.track?.id
            : typeof event?.track === "string"
            ? event?.track
            : null;

        const pending = pendingPlayRequestRef.current;
        // A matching native selection confirms the requested source. Ignore
        // outgoing selections, without dropping the new track's only event.
        if (pending && activeTrackId !== pending.songId) return;
        if (pending) pendingPlayRequestRef.current = null;

        const activeSong = currentQ.find((song) => song.id === activeTrackId);
        const renditionUrl = typeof event?.track?.url === "string" ? event.track.url : undefined;
        const youtubeStream = renditionUrl && activeSong && isYouTubeSong(activeSong) ? peekYouTubeStream(activeSong) : undefined;
        const cachedQuality = activeTrackId && renditionUrl ? getCachedPlaybackQuality?.(activeTrackId, renditionUrl) : undefined;
        if (cachedQuality) {
          setPlaybackQuality?.(() => cachedQuality);
        } else if (youtubeStream && youtubeStream.url === renditionUrl) {
          const bitrate = Number.isFinite(youtubeStream.bitrate) && youtubeStream.bitrate > 0 ? Math.round(youtubeStream.bitrate / 1000) : 0;
          const tier = youtubeStream.requestedQuality;
          const effective = tier === "low" || tier === "medium" || tier === "high" ? tier : undefined;
          setPlaybackQuality?.((previous) => ({ ...previous, trackId: activeTrackId ?? undefined, renditionUrl, effective, actualBitrate: bitrate, codec: youtubeStream.codec,
            flacStreamInfo: undefined, qualityLabel: `${bitrate > 0 ? `${bitrate}kbps` : "Original audio"}${youtubeStream.codec ? ` · ${youtubeStream.codec}` : ""}`,
            isFallback: previous.requested === "lossless" || Boolean(youtubeStream.isFallback) }));
        }

        const nextIndex =
          typeof event?.index === "number"
            ? event.index
            : typeof event?.nextTrack === "number"
            ? event.nextTrack
            : -1;

        let targetSong: Song | undefined;
        let resolvedIndex = -1;

        // A synchronized native index identifies the playing occurrence even
        // when the queue contains the same song more than once.
        if (isNativeQueueSyncedRef?.current && nextIndex >= 0 && nextIndex < currentQ.length &&
          (!activeTrackId || String(currentQ[nextIndex].id) === String(activeTrackId))) {
          targetSong = currentQ[nextIndex];
          resolvedIndex = nextIndex;
        }

        if (!targetSong && activeTrackId) {
          const requestedIndex = queueIndexRef.current;
          const foundIndex = currentQ[requestedIndex]?.id === activeTrackId ? requestedIndex
            : currentQ.findIndex((s) => String(s.id) === String(activeTrackId));
          if (foundIndex >= 0) {
            targetSong = currentQ[foundIndex];
            resolvedIndex = foundIndex;
          }
        }

        // Only fall back to index if the native queue is confirmed 1:1 synchronized
        if (!targetSong && !activeTrackId && isNativeQueueSyncedRef?.current && nextIndex >= 0 && nextIndex < currentQ.length) {
          targetSong = currentQ[nextIndex];
          resolvedIndex = nextIndex;
        }

        // If native queue is unsynced and no track ID matched, DO NOT blind-revert to queue[0]!
        if (!targetSong) return;

        if (String(targetSong.id) !== String(currentSongRef.current?.id) || resolvedIndex !== queueIndexRef.current) {
          if (String(targetSong.id) !== String(currentSongRef.current?.id)) {
            recoveredYouTubePlaybackErrorSongIdRef.current = null;
          }
          currentSongRef.current = targetSong;
          setCurrentSong(targetSong);
          if (resolvedIndex >= 0) {
            setQueueIndex(resolvedIndex);
            queueIndexRef.current = resolvedIndex;
          }
          setSeekOverride(null);
          setNativePosition(0);
          positionSecondsRef.current = 0;
          const initialDuration = toDurationSeconds(event?.track?.duration || targetSong.duration);
          setNativeDuration(initialDuration > 0 ? initialDuration : 0, "catalog");

          // The native player already selected this source. Reconcile metadata
          // without reloading it or overriding a user's pause/resume intent.
          updatePlaybackEngineSnapshot({
            currentSong: targetSong,
            ...(resolvedIndex >= 0 ? { queueIndex: resolvedIndex } : {}),
          });

          if (resolvedIndex >= 0) {
            if (triggerAutoplayAppend && sleepTimerRef.current?.mode !== "end-of-stack" && resolvedIndex >= currentQ.length - 2) {
              void triggerAutoplayAppend(targetSong, currentQ, () => sleepTimerRef.current?.mode !== "end-of-stack");
            }
          }
        }
    };

    const unsubs = [
      subscribeTrackPlayerEvent(Event.PlaybackSourceRequired, (event: SourceRequest) => {
        void resolveSelectedSource(event).catch(error => logger.warn("[Audio] Source handoff failed", error));
      }),
      subscribeTrackPlayerEvent(Event.RemotePlay, () => {
        playIntent();
        if (playbackLoadingRef.current) return;
        void TrackPlayer.getActiveTrack().then((track: any) => {
          if (desiredPlayStateRef.current !== true || playbackLoadingRef.current) return;
          const song = currentSongRef.current;
          if (!song) return;
          const isLocalAudio = /^(?:file|content):\/\/|^\//i.test(song.audioUrl || "");
          const expiredYouTubeStream = isYouTubeSong(song) && !isLocalAudio && !peekYouTubeStream(song);
          // Native already executed the transport command. Only resolve a
          // restored selection or an expired YouTube URL without an active stream.
          if (track?.id === song.id && !expiredYouTubeStream) return;
          return playSongRef.current(song, queueRef.current, positionSecondsRef.current);
        }).catch((error: unknown) => logger.warn("[Audio] Remote play failed", error));
      }),
      subscribeTrackPlayerEvent(Event.RemotePause, () => {
        pauseIntent();
      }),
      subscribeTrackPlayerEvent(Event.RemoteStop, () => {
        pauseIntent();
      }),
      subscribeTrackPlayerEvent(Event.RemoteNext, () => void nextSongRef.current()),
      subscribeTrackPlayerEvent(Event.RemotePrevious, () => void prevSongRef.current("track")),
      subscribeTrackPlayerEvent(Event.PlaybackInterruption, (event: { resumed: boolean }) => {
        if (event.resumed) {
          if (desiredPlayStateRef.current === false) return;
          playIntent();
        } else {
          // A transient system interruption pauses output temporarily.
          // Do not overwrite user play intent (desiredPlayState) so that
          // playback can automatically resume when the interruption ends.
          setIsPlaying(false);
          isPlayingRef.current = false;
          updatePlaybackEngineSnapshot({ isPlaying: false });
        }
      }),
      subscribeTrackPlayerEvent(Event.PlaybackState, (event: any) => {
        const pending = pendingPlayRequestRef.current;
        if (pending && event?.trackId && event.trackId !== pending.songId) return;
        const nextState = event && typeof event === "object" && "state" in event ? event.state : event;
        nativeBuffering = nextState === State.Buffering || nextState === State.Loading;
        if (!nativeBuffering) stopBufferWatch();

        switch (nextState) {
          case State.Playing:
            if (desiredPlayStateRef.current === false) {
              void TrackPlayer?.pause?.().catch(() => {});
              break;
            }
            playbackLoadingRef.current = false;
            setPlaybackLoading(false);
            pendingPlayRequestRef.current = null;
            desiredPlayStateRef.current = true;
            setIsPlaying(true);
            isPlayingRef.current = true;
            updatePlaybackEngineSnapshot({ isPlaying: true, isLoading: false, isBuffering: false });
            prefetchAdjacentTrackStreams(queueRef.current, queueIndexRef.current);
            break;

          case State.Paused:
          case State.Stopped:
            // Keep the intended play state through a native source change.
            if (!playbackLoadingRef.current && desiredPlayStateRef.current !== true && !pendingPlayRequestRef.current) {
              setIsPlaying(false);
              isPlayingRef.current = false;
              setPlaybackLoading(false);
              updatePlaybackEngineSnapshot({ isPlaying: false, isLoading: false, isBuffering: false });
            }
            break;

          case State.Buffering:
          case State.Loading:
            if (desiredPlayStateRef.current === false) break;
            setIsPlaying(false);
            isPlayingRef.current = false;
            updatePlaybackEngineSnapshot({ isPlaying: false, isBuffering: true });
            watchBuffering();
            break;
        }
      }),
      subscribeTrackPlayerEvent(Event.PlaybackPlayWhenReadyChanged, (event: any) => {
        if (typeof event?.playWhenReady !== "boolean") return;
        if (event.playWhenReady && nativeBuffering) watchBuffering();
        if (!event.playWhenReady) stopBufferWatch();
        // Output stops during a system interruption without cancelling the
        // user's Play intent. The native interruption handler owns its resume.
        if (!event.playWhenReady && (event.reason === "interruption" || event.reason === "source-change")) return;
        // A native queue replacement may emit a stale resume after the user
        // has paused. The explicit user intent must always win that race.
        if (desiredPlayStateRef.current === false) {
          if (event.playWhenReady) {
            void TrackPlayer?.pause?.().catch(() => {});
          }
          return;
        }
        // Queue replacement can reset native intent before our play command.
        if (playbackLoadingRef.current || pendingPlayRequestRef.current) return;
        desiredPlayStateRef.current = event.playWhenReady;

        if (event.playWhenReady) {
          updatePlaybackEngineSnapshot({ desiredPlayState: true });
          return;
        }

        pendingPlayRequestRef.current = null;
        setIsPlaying(false);
        isPlayingRef.current = false;
        setPlaybackLoading(false);
        updatePlaybackEngineSnapshot({ desiredPlayState: false, isPlaying: false, isLoading: false, isBuffering: false });
      }),
      subscribeTrackPlayerEvent(Event.PlaybackError, (error: any) => {
        const failedSong = currentSongRef.current;
        const isSameTrack = !error?.trackId || !failedSong?.id ||
          failedSong.id === error.trackId ||
          failedSong.id.replace(/^youtube_/, "") === String(error.trackId).replace(/^youtube_/, "");
        if (!isSameTrack) return;
        stopBufferWatch();
        const activeStream = failedSong ? peekYouTubeStream(failedSong, undefined, true) : undefined;
        if (failedSong && activeStream?.clientProfile === "JIOSAAVN") {
          // Startup is owned by the awaited Play command; subsequent errors
          // fall back once to YouTube at the same playback position.
          if (pendingPlayRequestRef.current) return;
          if (desiredPlayStateRef.current !== false) {
            rejectYouTubeStream(failedSong);
            void playSongRef.current(failedSong, queueRef.current, Math.max(0, positionSecondsRef.current));
            return;
          }
        }
        if (
          failedSong &&
          isYouTubeSong(failedSong) &&
          activeStream &&
          activeStream.clientProfile !== "JIOSAAVN" &&
          !pendingPlayRequestRef.current &&
          desiredPlayStateRef.current !== false &&
          recoveredYouTubePlaybackErrorSongIdRef.current !== failedSong.id
        ) {
          // Switch a failed mid-playback YouTube stream onto verified JioSaavn fallback at the exact position.
          recoveredYouTubePlaybackErrorSongIdRef.current = failedSong.id;
          rejectYouTubeStream(failedSong);
          void playSongRef.current(failedSong, queueRef.current, Math.max(0, positionSecondsRef.current));
          return;
        }
        // The native source owns reconnects. A terminal error must not trigger
        // a second retry loop that competes with its queue/selection generation.
        logger.error("[Player] PlaybackError event", error);
        recordNonFatalError(error?.message || error || "PlaybackError", "audio:PlaybackError", {
          trackId: failedSong?.id || error?.trackId,
          code: error?.code,
        });
        const errorMsg = error?.message || error?.code || "Playback failed";
        pendingPlayRequestRef.current = null;
        desiredPlayStateRef.current = false;
        setIsPlaying(false);
        isPlayingRef.current = false;
        playbackLoadingRef.current = false;
        setPlaybackLoading(false);
        updatePlaybackEngineSnapshot({ desiredPlayState: false, isPlaying: false, isLoading: false, isBuffering: false, error: String(errorMsg) });
        showPlaybackNotice(`Playback error: ${errorMsg}`);
      }),
      subscribeTrackPlayerEvent(Event.PlaybackProgressUpdated, (event: any) => {
        const trackId = typeof event?.trackId === "string" ? event.trackId : event?.track?.id;
        if (trackId) {
          if (pendingPlayRequestRef.current && trackId !== pendingPlayRequestRef.current.songId) return;
          if (trackId !== currentSongRef.current?.id ||
            (isNativeQueueSyncedRef?.current && typeof event.track === "number" && event.track !== queueIndexRef.current)) {
            const requestId = playRequestIdRef?.current;
            const selectedSong = currentSongRef.current;
            const selectedIndex = queueIndexRef.current;
            const scope = getAccountScope();
            // Confirm against one current native snapshot: a delayed outgoing
            // tick must not undo a newer selection or overwrite its timeline.
            void TrackPlayer.getPlaybackSnapshot().then(state => {
              if (!isCurrentAccount(scope) || requestId !== playRequestIdRef?.current ||
                selectedSong !== currentSongRef.current || selectedIndex !== queueIndexRef.current) return;
              const track = state.queue[state.index];
              if (track?.id !== trackId || (pendingPlayRequestRef.current && trackId !== pendingPlayRequestRef.current.songId)) return;
              reconcileActiveTrack({ index: state.index, track });
              if (currentSongRef.current?.id !== trackId) return;
              if (state.duration > 0) setNativeDuration(state.duration);
              setNativePosition(state.position);
              updatePlaybackProgress({ bufferedPositionMillis: Math.max(0, state.buffered ?? 0) * 1000 });
            }).catch(error => logger.warn("[Audio] Progress reconciliation failed", error));
            return;
          }
          if (trackId !== currentSongRef.current?.id) return;
        }
        // Older native binaries cannot identify a pending source's progress.
        if (!trackId && pendingPlayRequestRef.current) return;
        if (
          isNativeQueueSyncedRef?.current &&
          typeof event?.track === "number" &&
          event.track !== queueIndexRef.current
        ) {
          return;
        }

        const pos = event?.position;
        if (typeof pos !== "number" || !Number.isFinite(pos) || pos < 0) return;
        if (pos > 0) {
          if (playbackLoadingRef.current) {
            playbackLoadingRef.current = false;
            setPlaybackLoading(false);
            updatePlaybackEngineSnapshot({ isLoading: false });
          }
          if (pendingPlayRequestRef.current) {
            pendingPlayRequestRef.current = null;
          }
        }

        const nativeDuration = typeof event?.duration === "number" && event.duration > 0
          ? event.duration
          : 0;

        if (nativeDuration > 0) {
          const dur = nativeDuration;
          setNativeDuration((prev) => (Math.abs(prev - dur) > 0.5 ? dur : prev));
        }
        // Install this source's duration before clamping its position.
        // Native may briefly report zero while rebuilding the selected source.
        // An explicit seek to zero already resets the shared position.
        const position = nativeBuffering && pos === 0 ? positionSecondsRef.current : pos;
        setNativePosition(position);
        if (typeof event.buffered === "number" && Number.isFinite(event.buffered))
          updatePlaybackProgress({ bufferedPositionMillis: Math.max(position, event.buffered) * 1000 });

      }),
      subscribeTrackPlayerEvent(Event.PlaybackActiveTrackChanged, event => {
        const previousId = currentSongRef.current?.id;
        reconcileActiveTrack(event);
        if (previousId !== currentSongRef.current?.id || event?.externalSelection) {
          stopBufferWatch();
          stallRetryRef.current = null;
          if (nativeBuffering) watchBuffering();
        }
      }),
      subscribeTrackPlayerEvent(Event.PlaybackQueueEnded, async (event?: { reason?: string; trackId?: string; index?: number; premature?: boolean; position?: number }) => {
        const wantsPlayback = () => desiredPlayStateRef.current !== false;
        if (!wantsPlayback() || playbackLoadingRef.current || pendingPlayRequestRef.current) return;
        if (event?.trackId && (event.trackId !== currentSongRef.current?.id ||
          (isNativeQueueSyncedRef?.current && typeof event.index === "number" && event.index !== queueIndexRef.current))) return;
        const completedSong = currentSongRef.current;
        if (completedSong?.id && !event?.premature) {
          const listenDuration = Math.max(0, Math.round(event?.position ?? positionSecondsRef.current ?? 0));
          if (listenDuration > 0) {
            logSongComplete({
              song_id: completedSong.id,
              listen_duration_seconds: listenDuration,
            });
          }
        }
        const endedSong = currentSongRef.current;
        // Premature remote EOF must recover the interrupted song in place instead of advancing the queue.
        if (event?.premature && endedSong) {
          const resumePosition = Math.max(0, typeof event.position === "number" && Number.isFinite(event.position) ? event.position : positionSecondsRef.current);
          const retry = stallRetryRef.current;
          if (retry?.songId !== endedSong.id || resumePosition > retry.position + 5) {
            stallRetryRef.current = { songId: endedSong.id, position: resumePosition };
            if (isYouTubeSong(endedSong)) rejectYouTubeStream(endedSong);
            else streamUrlCache.current.delete(endedSong.id);
            void playSongRef.current(endedSong, queueRef.current, resumePosition);
            return;
          }
          pauseIntent();
          stallRetryRef.current = null;
          playbackLoadingRef.current = false;
          pendingPlayRequestRef.current = null;
          setPlaybackLoading(false);
          updatePlaybackEngineSnapshot({ isLoading: false, isBuffering: false, isReconnecting: false,
            error: "Audio stream stopped early. Tap Play to retry." });
          showPlaybackNotice("Audio stream stopped early. Tap Play to retry.");
          return;
        }
        const isStillEnded = () => currentSongRef.current === endedSong &&
          !playbackLoadingRef.current && !pendingPlayRequestRef.current;
        const nextQueuedSong = queueRef.current[queueIndexRef.current + 1];
        // A native queue may contain only the loaded source. Its EOF does not
        // end the logical playlist, and an unresolved successor is still part
        // of the current queue. Stop at its actual tail, before repeat wraps.
        if (sleepTimerRef.current?.mode === "end-of-stack" && !nextQueuedSong) {
          const endedTimer = sleepTimerRef.current;
          const endedRequestId = playRequestIdRef?.current;
          desiredPlayStateRef.current = false;
          setIsPlaying(false);
          isPlayingRef.current = false;
          playbackLoadingRef.current = false;
          setPlaybackLoading(false);
          updatePlaybackEngineSnapshot({ desiredPlayState: false, isPlaying: false, isLoading: false, isBuffering: false });
          // At EOF native playWhenReady can remain true. Pause it before the
          // timer releases RepeatOff, so restoring repeat cannot restart audio.
          try {
            await TrackPlayer.pause();
          } catch (error) {
            logger.warn("[Audio] End-of-queue pause failed", error);
            return;
          }
          if (isStillEnded() && endedRequestId === playRequestIdRef?.current &&
            !wantsPlayback() && sleepTimerRef.current === endedTimer) clearSleepTimer();
          return;
        }

        const effectiveRepeat = repeatModeRef?.current || repeatMode;
        const next = nextQueuedSong ||
          (effectiveRepeat === "all" ? queueRef.current[0] : undefined);
        if (next) {
          void playSongRef.current(next, queueRef.current);
          return;
        }

        try {
          const settings = await getSettings();
          if (!isStillEnded()) return;
          if (settings?.smartAutoplayEnabled && triggerAutoplayAppend) {
            const seed = currentSongRef.current || queueRef.current[queueRef.current.length - 1];
            if (seed) {
              const recs = await triggerAutoplayAppend(seed, queueRef.current, () => sleepTimerRef.current?.mode !== "end-of-stack");
              if (!isStillEnded() || !wantsPlayback()) return;
              if (recs.length > 0) {
                void playSongRef.current(recs[0], queueRef.current);
                return;
              }
            }
          }
        } catch (err) {
          logger.warn("[Player] Autoplay queue-ended continuation error:", err);
        }

        if (!isStillEnded()) return;
        desiredPlayStateRef.current = false;
        setIsPlaying(false);
        isPlayingRef.current = false;
        playbackLoadingRef.current = false;
        setPlaybackLoading(false);
        updatePlaybackEngineSnapshot({ desiredPlayState: false, isPlaying: false, isLoading: false, isBuffering: false });
      }),
    ];

    // A native event can precede listener installation or JS can have been
    // suspended. Recover its still-current token from one authoritative snapshot.
    if (typeof TrackPlayer.getPlaybackSnapshot === "function") {
      const initialRevision = playRequestIdRef?.current;
      const initialQueue = queueRef.current;
      const initialScope = getAccountScope();
      void TrackPlayer.getPlaybackSnapshot().then(state => {
        if (disposed || !state.sourceRequest || !isCurrentAccount(initialScope) || initialRevision !== playRequestIdRef?.current || initialQueue !== queueRef.current ||
          desiredPlayStateRef.current === false || playbackLoadingRef.current || pendingPlayRequestRef.current) return;
        reconcileActiveTrack({ index: state.index, track: state.queue[state.index] });
        return resolveSelectedSource(state.sourceRequest);
      }).catch(error => logger.warn("[Audio] Pending source reconciliation failed", error));
    }
    return () => {
      disposed = true;
      stopBufferWatch();
      if (sourceResolverRef.current === resolveSelectedSource) sourceResolverRef.current = null;
      unsubs.forEach((unsub) => unsub?.());
    };
    // playSong, nextSong, prevSong are accessed via refs (playSongRef/nextSongRef/prevSongRef)
    // to prevent handler reinstall races when function identities change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getCachedPlaybackQuality, isPlayerReady, triggerAutoplayAppend, repeatMode]);

  // Save current playback state (event-driven)
  useEffect(() => {
    if (!currentSong) return;
    const scope = getAccountScope();

    const persist = () => {
      if (!isCurrentAccount(scope) || !currentSongRef.current) return;
      playerPersistenceService.savePlayerState({
        currentSong: currentSongRef.current,
        queue: queueRef.current,
        queueIndex: queueIndexRef.current,
        positionSeconds: positionSecondsRef.current,
        updatedAt: Date.now(),
      }).catch(() => {});
    };

    persist();

    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") persist();
    });

    return () => {
      sub.remove();
      persist();
    };
  }, [currentSong, queueIndex, queueIndexRef, queueRef, positionSecondsRef, currentSongRef]);

  // Synchronize playback progress and active track when returning to foreground
  useEffect(() => {
    const handleAppStateChange = async (nextState: string) => {
      if (nextState === "active" && TrackPlayer && isPlayerReady) {
        const selectedSong = currentSongRef.current;
        const selectedQueue = queueRef.current;
        const scope = getAccountScope();
        const revision = playRequestIdRef?.current;
        if (playbackLoadingRef.current || pendingPlayRequestRef.current) return;
        try {
          const prog = await TrackPlayer.getPlaybackSnapshot();
          const nativeIndex = prog.index;
          const activeTrack = prog.queue[nativeIndex];
          if (!isCurrentAccount(scope) || revision !== playRequestIdRef?.current || currentSongRef.current !== selectedSong || queueRef.current !== selectedQueue ||
            playbackLoadingRef.current || pendingPlayRequestRef.current) return;
          if (!activeTrack?.id) return;
          const synchronizedIndex = isNativeQueueSyncedRef?.current && typeof nativeIndex === "number" && Number.isInteger(nativeIndex) &&
            selectedQueue[nativeIndex]?.id === activeTrack.id ? nativeIndex : -1;
          if (activeTrack.id !== currentSongRef.current?.id ||
            (synchronizedIndex >= 0 && synchronizedIndex !== queueIndexRef.current)) {
            const foundIdx = synchronizedIndex >= 0 ? synchronizedIndex : selectedQueue.findIndex((s: Song) => s.id === activeTrack.id);
            if (foundIdx >= 0) {
              const target = queueRef.current[foundIdx];
              currentSongRef.current = target;
              setCurrentSong(target);
              setQueueIndex(foundIdx);
              queueIndexRef.current = foundIdx;
              updatePlaybackEngineSnapshot({ currentSong: target, queueIndex: foundIdx });
            } else {
              return;
            }
          }
          if (prog) {
            if (typeof prog.duration === "number" && prog.duration > 0) {
              setNativeDuration(prog.duration);
            }
            if (typeof prog.position === "number") {
              setNativePosition(prog.position);
              updatePlaybackProgress({ bufferedPositionMillis: Math.max(0, prog.buffered ?? 0) * 1000 });
            }
          }
          if (prog.sourceRequest) await sourceResolverRef.current?.(prog.sourceRequest);
        } catch {
          // ignore non-fatal sync errors
        }
      }
    };

    const sub = AppState.addEventListener("change", handleAppStateChange);
    return () => sub.remove();
  }, [isPlayerReady, TrackPlayer, currentSongRef, isNativeQueueSyncedRef, pendingPlayRequestRef, playbackLoadingRef, playRequestIdRef, queueIndexRef, queueRef, setCurrentSong, setNativeDuration, setNativePosition, setQueueIndex]);

}

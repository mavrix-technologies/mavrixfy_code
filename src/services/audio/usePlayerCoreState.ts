import { isYouTubeSong } from "@/services/youtube/YouTubeMusic";
import { logger } from "@/lib/logger";
import { getAccountScope, isCurrentAccount } from "@/lib/accountScope";
import type { Song, StreamingQuality } from "@/lib/musicData";
import { getSettings } from "@/lib/storage";
import type { PlaybackQualityState } from "@/types/playbackTypes";
import { showGlobalToast, type ToastAction } from "@/utils/globalToast";
import { useCallback,useEffect,useRef,useState } from "react";
import { useAudioNativeQueueLane } from "./audioNativeQueueLane";
import { useStartupPlaybackReconcile } from "./audioStartupReconcile";
import { updatePlaybackEngineSnapshot } from "./PlaybackEngine";
import { resolvePlaybackUrlWithDetails, songToTrack, subscribeToAutoQualityChanges, warmPlaybackResolver, withResolvedPlaybackUrl } from "./PlayerPlaybackResolver";
import { fetchAutoplayRecommendations } from "./smartAutoplayService";
import type { NativePlaybackPlayer, State as AudioState, RepeatMode as AudioRepeatMode } from "./NativePlaybackPlayer";
import * as ExpoAvPlayer from "./ExpoAvAdapter";

export interface UsePlayerCoreStateOptions {
  TrackPlayer: NativePlaybackPlayer | null;
  State: typeof AudioState;
  RepeatMode: typeof AudioRepeatMode;
}

export interface PendingPlayRequest {
  id: number;
  songId: string;
}

export function usePlayerCoreState({
  TrackPlayer,
  State,
  RepeatMode,
}: UsePlayerCoreStateOptions) {
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const isNativeQueueSyncedRef = useRef(false);

  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [queue, setQueue] = useState<Song[]>([]);
  const [userQueuedSongIds, setUserQueuedSongIds] = useState<string[]>([]);
  const [sourceQueue, setSourceQueue] = useState<Song[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<"off" | "all" | "one">("off");
  const [playbackLoading, setPlaybackLoading] = useState(false);
  const [albumColor, setAlbumColor] = useState("#282828");
  const [textColor, setTextColor] = useState("#FFFFFF");
  const [volume, setVolumeState] = useState(1);

  const setVolume = useCallback((val: number) => {
    if (!Number.isFinite(val)) return;
    const clamped = Math.max(0, Math.min(1, val));
    try {
      if (TrackPlayer) TrackPlayer.setVolume(clamped);
      else ExpoAvPlayer.setVolume(clamped);
    } catch (error) {
      logger.warn("[Audio] Volume change failed", error);
      return;
    }
    setVolumeState(clamped);
    updatePlaybackEngineSnapshot({ volume: clamped });
  }, [TrackPlayer]);

  const [playbackQuality, setPlaybackQuality] = useState<PlaybackQualityState>({
    requested: "medium",
    actualBitrate: 0,
    qualityLabel: "Original audio",
    unlocked: false,
    isFallback: false,
  });

  const currentSongRef = useRef<Song | null>(null);
  const queueRef = useRef<Song[]>([]);
  const originalQueueRef = useRef<Song[]>([]);
  const queueIndexRef = useRef(0);
  const isPlayingRef = useRef(false);
  const repeatModeRef = useRef<"off" | "all" | "one">("off");
  const isShuffledRef = useRef(false);
  const userQueuedSongIdsRef = useRef<string[]>([]);
  const playbackLoadingRef = useRef(false);
  const desiredPlayStateRef = useRef<boolean | null>(null);
  const playRequestIdRef = useRef(0);
  const pendingPlayRequestRef = useRef<PendingPlayRequest | null>(null);
  const playerSetupPromiseRef = useRef<Promise<boolean> | null>(null);
  const lastPlaybackNoticeAtRef = useRef(0);
  const nextSongRef = useRef<() => void>(() => {});
  const prevSongRef = useRef<(mode?: "track") => void>(() => {});
  const togglePlayRef = useRef<() => Promise<void> | void>(() => {});
  const seekToRef = useRef<(progress: number) => Promise<void> | void>(() => {});
  const playSongRef = useRef<(song: Song, queue?: Song[]) => Promise<void> | void>(() => {});

  const streamUrlCache = useRef<Map<string, string>>(new Map());
  const streamCacheDetails = useRef(new Map<string, { deadline: number; quality: PlaybackQualityState }>());
  const streamResolveCache = useRef<Map<string, Promise<string | null>>>(new Map());
  const streamNetworkRevision = useRef(0);
  const MAX_STREAM_CACHE = 100;

  // Refs are kept synchronously up-to-date at the call site (state setter + ref write together).
  // Removed one-render-delayed useEffect ref-sync wrappers to prevent auto-pause from stale reads.

  const showPlaybackNotice = useCallback((message: string, action?: ToastAction) => {
    const now = Date.now();
    if (now - lastPlaybackNoticeAtRef.current < 1200) return;
    lastPlaybackNoticeAtRef.current = now;
    showGlobalToast(message, action);
  }, []);

  const ensurePlayerReady = useCallback(async (): Promise<boolean> => {
    if (isPlayerReady) return true;
    if (!TrackPlayer) return false;

    if (playerSetupPromiseRef.current) {
      return playerSetupPromiseRef.current;
    }

    const promise = (async () => {
      try {
        await TrackPlayer.setupPlayer();
        setIsPlayerReady(true);
        return true;
      } catch (error) {
        logger.error("[Player] TrackPlayer setup failed", error);
        return false;
      } finally {
        playerSetupPromiseRef.current = null;
      }
    })();

    playerSetupPromiseRef.current = promise;
    return promise;
  }, [TrackPlayer, isPlayerReady]);

  useEffect(() => {
    if (TrackPlayer) {
      void ensurePlayerReady();
    }
    if (typeof warmPlaybackResolver === "function") {
      void warmPlaybackResolver();
    }
  }, [TrackPlayer, ensurePlayerReady]);

  useEffect(() => subscribeToAutoQualityChanges(() => {
    streamNetworkRevision.current++;
    streamUrlCache.current.clear();
    streamCacheDetails.current.clear();
    streamResolveCache.current.clear();
    if (TrackPlayer && currentSongRef.current) {
      void TrackPlayer.refreshUpcomingSources().catch(error => logger.warn("[Audio] Could not prepare upcoming tracks after network change", error));
    }
  }), [TrackPlayer]);

  const setStreamCache = useCallback((songId: string, url: string, quality: PlaybackQualityState) => {
    if (!songId || !url) return;
    const cache = streamUrlCache.current;
    if (cache.size === 0) streamCacheDetails.current.clear();
    if (cache.has(songId)) {
      cache.delete(songId);
    } else if (cache.size >= MAX_STREAM_CACHE) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) {
        cache.delete(oldestKey);
        streamCacheDetails.current.delete(oldestKey);
      }
    }
    // Non-YouTube songs can resolve to signed media URLs too (e.g. Spotify
    // matches). Never keep those indefinitely under the catalog song ID.
    const now = Date.now();
    const explicitExpiry = /[?&]expire=(\d+)(?:&|$)/.exec(url);
    const deadline = Math.min(now + 5 * 60_000,
      explicitExpiry ? Number(explicitExpiry[1]) * 1000 - 120_000 : Infinity);
    if (deadline <= now) {
      streamCacheDetails.current.delete(songId);
      return;
    }
    cache.set(songId, url);
    streamCacheDetails.current.set(songId, { deadline, quality });
  }, []);

  const getCachedPlaybackQuality = useCallback((songId: string, url: string) => {
    if (streamUrlCache.current.get(songId) !== url) return undefined;
    const quality = streamCacheDetails.current.get(songId)?.quality;
    return quality?.renditionUrl === url ? quality : undefined;
  }, []);

  const lastPrefetchedPairRef = useRef<string | null>(null);

  const resolvePlaybackUrlCached = useCallback(
    async (
      song: Song,
      forcedQuality?: StreamingQuality,
      signal?: AbortSignal
    ): Promise<string | null> => {
      if (!song?.id) return null;
      if (signal?.aborted) throw new Error("YouTube request cancelled");
      if (isYouTubeSong(song)) {
        const { url, qualityState } = await resolvePlaybackUrlWithDetails(song, forcedQuality, signal);
        if (song.id === currentSongRef.current?.id) setPlaybackQuality(qualityState);
        return url;
      }
      const cached = streamUrlCache.current.get(song.id);
      // Files and download licenses can change while the app remains open.
      // Re-enter the resolver's download/file validation on every selection.
      if (cached && (/^(?:file|content):\/\/|^\//i.test(cached) ||
        (streamCacheDetails.current.get(song.id)?.deadline ?? 0) <= Date.now())) {
        streamUrlCache.current.delete(song.id);
        streamCacheDetails.current.delete(song.id);
      } else if (cached && !forcedQuality) {
        const quality = getCachedPlaybackQuality(song.id, cached);
        if (quality && song.id === currentSongRef.current?.id) setPlaybackQuality(quality);
        return cached;
      }

      const pending = streamResolveCache.current.get(song.id);
      if (pending && !forcedQuality && !signal) return pending;

      const networkRevision = streamNetworkRevision.current;
      const request = resolvePlaybackUrlWithDetails(song, forcedQuality, signal)
        .then(({ url, qualityState }) => {
          // Quality changes invalidate pending resolutions. An outgoing
          // result must not refill the cache or overwrite the new quality.
          if (streamResolveCache.current.get(song.id) !== request && !signal) return url;
          if (url && networkRevision === streamNetworkRevision.current) {
            setStreamCache(song.id, url, qualityState);
          }
          if (song.id === currentSongRef.current?.id) {
            setPlaybackQuality(qualityState);
          }
          return url;
        })
        .finally(() => {
          if (streamResolveCache.current.get(song.id) === request) {
            streamResolveCache.current.delete(song.id);
          }
        });

      if (!signal) streamResolveCache.current.set(song.id, request);
      return request;
    },
    [getCachedPlaybackQuality, setStreamCache]
  );

  const prefetchAdjacentTrackStreams = useCallback(
    (songQueue: Song[], activeIndex: number) => {
      const activeItem = songQueue[activeIndex];
      if (!activeItem?.id || songQueue.length < 2) return;
      const nextIndex = activeIndex + 1 < songQueue.length
        ? activeIndex + 1
        : repeatModeRef.current === "all"
          ? 0
          : -1;
      const nextItem = nextIndex >= 0 ? songQueue[nextIndex] : undefined;
      if (!nextItem?.id || nextItem.id === activeItem.id) return;
      // NativePlaybackPlayer.warmQueue() already warms adjacent YouTube tracks on native platforms.
      if (TrackPlayer && isYouTubeSong(nextItem)) return;
      const pairKey = `${activeItem.id}:${nextItem.id}`;
      if (lastPrefetchedPairRef.current === pairKey) return;
      lastPrefetchedPairRef.current = pairKey;

      const queueAtPrefetch = songQueue;
      const accountAtPrefetch = getAccountScope();
      void resolvePlaybackUrlCached(nextItem)
        .then(async (resolvedUrl) => {
          if (resolvedUrl && isCurrentAccount(accountAtPrefetch) && queueRef.current === queueAtPrefetch && currentSongRef.current?.id === songQueue[activeIndex]?.id) {
            if (TrackPlayer) await TrackPlayer.prepareTrack(songToTrack(nextItem, resolvedUrl));
            if (!TrackPlayer) void ExpoAvPlayer.prepareNextTrack(resolvedUrl, withResolvedPlaybackUrl(nextItem, resolvedUrl));
          }
          // Also warm the following non-YouTube track in the background for rapid Next skips.
          const afterIndex = nextIndex + 1 < songQueue.length
            ? nextIndex + 1
            : repeatModeRef.current === "all"
              ? 0
              : -1;
          const afterItem = afterIndex >= 0 ? songQueue[afterIndex] : undefined;
          if (afterItem?.id && afterItem.id !== activeItem.id && afterItem.id !== nextItem.id && !(TrackPlayer && isYouTubeSong(afterItem))) {
            const afterUrl = await resolvePlaybackUrlCached(afterItem).catch(() => null);
            if (afterUrl && TrackPlayer && isCurrentAccount(accountAtPrefetch) && queueRef.current === queueAtPrefetch && currentSongRef.current?.id === songQueue[activeIndex]?.id) {
              await TrackPlayer.prepareTrack(songToTrack(afterItem, afterUrl)).catch(() => {});
            }
          }
        })
        .catch(() => {
          if (lastPrefetchedPairRef.current === pairKey) lastPrefetchedPairRef.current = null;
        });
    },
    [resolvePlaybackUrlCached, TrackPlayer]
  );

  // Hook: Startup Reconcile
  useStartupPlaybackReconcile({
    TrackPlayer,
    State,
    isPlayerReady,
    ensurePlayerReady,
    currentSongRef,
    setCurrentSong,
    queueRef,
    setQueue,
    originalQueueRef,
    setSourceQueue,
    queueIndexRef,
    setQueueIndex,
    isPlayingRef,
    setIsPlaying,
    playRequestIdRef,
    desiredPlayStateRef,
    isNativeQueueSyncedRef,
  });

  // Hook: Native Queue Mutation Lane
  const {
    enqueueNativeQueueMutation,
    nativeQueueIdsMatch,
    replaceNativeQueuePreservingState,
  } = useAudioNativeQueueLane({
    TrackPlayer,
    RepeatMode,
    isPlayerReady,
    repeatModeRef,
    streamUrlCache,
    resolvePlaybackUrlCached,
    isNativeQueueSyncedRef,
    desiredPlayStateRef,
    currentSongRef,
    queueRef,
    playRequestIdRef,
  });

  const autoplaySongIdsRef = useRef<string[]>([]);
  const autoplayInFlightRef = useRef(false);
  const lastAutoplaySeedIdRef = useRef<string | null>(null);

  const triggerAutoplayAppend = useCallback(
    async (seedSong: Song, currentQueue: Song[], shouldAppend: () => boolean = () => true): Promise<Song[]> => {
      if (!shouldAppend() || repeatModeRef.current !== "off" || !seedSong?.id || autoplayInFlightRef.current) return [];
      if (lastAutoplaySeedIdRef.current === seedSong.id) return [];
      autoplayInFlightRef.current = true;
      const sourceQueue = originalQueueRef.current;
      const scope = getAccountScope();
      const selection = playRequestIdRef.current;
      const selectedId = currentSongRef.current?.id;
      const stillCurrent = () => repeatModeRef.current === "off" && isCurrentAccount(scope) && sourceQueue === originalQueueRef.current &&
        selection === playRequestIdRef.current && selectedId === currentSongRef.current?.id;
      try {
        const settings = await getSettings();
        if (!settings.smartAutoplayEnabled || !shouldAppend() || !stillCurrent()) return [];

        lastAutoplaySeedIdRef.current = seedSong.id;
        updatePlaybackEngineSnapshot({ isAutoplayLoading: true });

        const recommendations = await fetchAutoplayRecommendations({
          seedSong,
          currentQueue,
          mode: settings.smartAutoplayMode,
          limit: 12,
        });

        if (!shouldAppend() || !stillCurrent()) {
          // A sleep timer can be armed while provider recommendations are in
          // flight. Preserve the existing queue and allow a later retry if the
          // timer is cancelled instead of consuming this seed permanently.
          if (lastAutoplaySeedIdRef.current === seedSong.id) lastAutoplaySeedIdRef.current = null;
          return [];
        }
        const existingIds = new Set(queueRef.current.map((song) => song.id));
        const additions = recommendations.filter((song) => {
          if (existingIds.has(song.id)) return false;
          existingIds.add(song.id);
          return true;
        });
        if (additions.length === 0) {
          lastAutoplaySeedIdRef.current = null;
          return [];
        }

        const currentActiveQueue = queueRef.current;
        const currentActiveSource = originalQueueRef.current;
        const nextQueue = [...currentActiveQueue, ...additions];
        const nextSourceQueue = [...currentActiveSource, ...additions];
        const newAutoplayIds = [
          ...autoplaySongIdsRef.current,
          ...additions.map((s) => s.id),
        ];

        autoplaySongIdsRef.current = newAutoplayIds;
        queueRef.current = nextQueue;
        setQueue(nextQueue);
        originalQueueRef.current = nextSourceQueue;
        setSourceQueue(nextSourceQueue);
        const wasNativeQueueSynced = isNativeQueueSyncedRef.current;
        isNativeQueueSyncedRef.current = false;

        updatePlaybackEngineSnapshot({
          queue: nextQueue,
          sourceQueue: nextSourceQueue,
          autoplaySongIds: newAutoplayIds,
        });

        if (TrackPlayer && isPlayerReady && wasNativeQueueSynced) {
          void Promise.all(additions.map(async (song) =>
                isYouTubeSong(song) ? songToTrack(song) : songToTrack(song, await resolvePlaybackUrlCached(song), streamUrlCache.current)
              )).then((tracks) => enqueueNativeQueueMutation(async () => {
              if (!isCurrentAccount(scope) || queueRef.current !== nextQueue) return;
              if (tracks.some((track) => track.source !== "youtube" && !track.url)) return;
              const nativeQueue = await TrackPlayer.getQueue();
              if (!isCurrentAccount(scope) || queueRef.current !== nextQueue || !nativeQueueIdsMatch(nativeQueue, currentActiveQueue)) return;
              await TrackPlayer.add(tracks);
              if (queueRef.current === nextQueue) isNativeQueueSyncedRef.current = true;
          })).catch((error) => logger.warn("[Autoplay] Native queue append failed", error));
        }

        return additions;
      } catch (err) {
        if (lastAutoplaySeedIdRef.current === seedSong.id) lastAutoplaySeedIdRef.current = null;
        logger.error("[Autoplay] Error appending recommendations:", err);
        return [];
      } finally {
        autoplayInFlightRef.current = false;
        updatePlaybackEngineSnapshot({ isAutoplayLoading: false });
      }
    },
    [
      TrackPlayer,
      enqueueNativeQueueMutation,
      isPlayerReady,
      nativeQueueIdsMatch,
      originalQueueRef,
      queueRef,
      resolvePlaybackUrlCached,
      setQueue,
      setSourceQueue,
      streamUrlCache,
    ]
  );

  return {
    volume,
    setVolume,
    isPlayerReady,
    setIsPlayerReady,
    currentSong,
    setCurrentSong,
    queue,
    setQueue,
    userQueuedSongIds,
    setUserQueuedSongIds,
    sourceQueue,
    setSourceQueue,
    queueIndex,
    setQueueIndex,
    isPlaying,
    setIsPlaying,
    isShuffled,
    setIsShuffled,
    repeatMode,
    setRepeatMode,
    playbackLoading,
    setPlaybackLoading,
    albumColor,
    setAlbumColor,
    textColor,
    setTextColor,
    playbackQuality,
    setPlaybackQuality,
    getCachedPlaybackQuality,
    currentSongRef,
    queueRef,
    originalQueueRef,
    queueIndexRef,
    isPlayingRef,
    repeatModeRef,
    isShuffledRef,
    userQueuedSongIdsRef,
    playbackLoadingRef,
    desiredPlayStateRef,
    playRequestIdRef,
    pendingPlayRequestRef,
    nextSongRef,
    prevSongRef,
    togglePlayRef,
    seekToRef,
    playSongRef,
    streamUrlCache,
    streamResolveCache,
    showPlaybackNotice,
    ensurePlayerReady,
    resolvePlaybackUrlCached,
    prefetchAdjacentTrackStreams,
    enqueueNativeQueueMutation,
    nativeQueueIdsMatch,
    replaceNativeQueuePreservingState,
    isNativeQueueSyncedRef,
    autoplaySongIdsRef,
    lastAutoplaySeedIdRef,
    triggerAutoplayAppend,
  };
}

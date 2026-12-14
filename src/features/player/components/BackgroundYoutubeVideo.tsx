import type { YouTubeVideoQualityPreference } from "@/lib/storage";
import * as Animated from "@/lib/nativeAnimated";
import { getPlaybackProgressSnapshot, subscribePlaybackProgress } from "@/services/audio/playbackProgressStore";
import { resolveYouTubeVideoStream, type YouTubeVideoStream } from "@/services/youtube/YouTubeMusic";
import { logger } from "@/lib/logger";
import type { Song } from "@/lib/musicData";
import { resolveOfficialYouTubeMusicVideo } from "@/services/youtube/YouTubeMusic";
import { useQuery } from "@tanstack/react-query";
import { useVideoPlayer, VideoView } from "expo-video";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

export const AMBIENT_VIDEO_INTRO_SKIP_SEC = 4;
// Preserve the original backdrop's overscan, including crop of encoded letterbox bars.
export const BACKGROUND_VIDEO_CROP_PX = 260;
export type BackgroundYoutubeVideoProps = {
  videoId: string;
  active: boolean;
  initialOffsetMs: number;
  isLowEnd?: boolean;
  quality: YouTubeVideoQualityPreference;
  song: Song;
  onFirstFrame?: () => void;
  onVideoUnavailable?: () => void;
  cropVertical?: number;
  backgroundColor?: string;
};

function computeSyncedVideoSeconds(rawPositionMs: number, fallbackMs: number, videoDurationSec?: number): number {
  const effectiveMs = Number.isFinite(rawPositionMs) && rawPositionMs > 0 ? rawPositionMs : fallbackMs;
  const target = Math.max(AMBIENT_VIDEO_INTRO_SKIP_SEC, effectiveMs / 1000);
  if (typeof videoDurationSec === "number" && Number.isFinite(videoDurationSec) && videoDurationSec > AMBIENT_VIDEO_INTRO_SKIP_SEC + 2) {
    if (target >= videoDurationSec) {
      const loopWindow = Math.max(1, videoDurationSec - AMBIENT_VIDEO_INTRO_SKIP_SEC);
      return AMBIENT_VIDEO_INTRO_SKIP_SEC + ((target - AMBIENT_VIDEO_INTRO_SKIP_SEC) % loopWindow);
    }
  }
  return target;
}

function NativeVisual({ videoId, stream, active, initialOffsetMs, onFirstFrame, onStreamError, cropVertical = BACKGROUND_VIDEO_CROP_PX }: BackgroundYoutubeVideoProps & { stream: YouTubeVideoStream; onStreamError?: () => void }) {
  const player = useVideoPlayer({ uri: stream.url, headers: stream.headers }, instance => {
    instance.loop = true;
    instance.muted = true;
    instance.volume = 0;
    instance.audioTrack = null;
    instance.audioMixingMode = "mixWithOthers";
    instance.showNowPlayingNotification = false;
    instance.staysActiveInBackground = false;
    instance.bufferOptions = { preferredForwardBufferDuration: 5 };
  }, { enableBasicMediaSession: false });
  const [opacity] = useState(() => new Animated.Value(0));
  const reveal = useRef<Animated.CompositeAnimation | null>(null);
  const hasFrame = useRef(false);
  const activeRef = useRef(active);
  const initialOffset = useRef(initialOffsetMs);
  const lastAudioSecRef = useRef<number | null>(null);
  const lastProgressSeekAtRef = useRef(0);
  const onFrame = useCallback(() => {
    if (hasFrame.current) return;
    hasFrame.current = true;
    onFirstFrame?.();
    reveal.current = Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: true });
    reveal.current.start();
  }, [onFirstFrame, opacity]);

  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearFallbackTimer = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);
  const scheduleFallbackFrame = useCallback(() => {
    if (hasFrame.current || fallbackTimerRef.current !== null) return;
    fallbackTimerRef.current = setTimeout(() => {
      fallbackTimerRef.current = null;
      if (activeRef.current && !hasFrame.current) onFrame();
    }, 180);
  }, [onFrame]);

  useEffect(() => () => { reveal.current?.stop(); }, []);
  useEffect(() => {
    const subscription = player.addListener("statusChange", ({ status, error }) => {
      if (status === "readyToPlay" && activeRef.current) {
        const audioPosition = getPlaybackProgressSnapshot().positionMillis;
        const durationSec = typeof (player as any).duration === "number" ? (player as any).duration : undefined;
        const targetSec = computeSyncedVideoSeconds(audioPosition, initialOffset.current, durationSec);
        if (Math.abs(targetSec - player.currentTime) > 2) {
          player.seekBy(targetSec - player.currentTime);
        }
        lastAudioSecRef.current = targetSec;
        player.play();
        scheduleFallbackFrame();
        return;
      }
      if (status !== "error") return;
      clearFallbackTimer();
      logger.warn("[VideoBackground] native decoder failed", {
        videoId,
        client: stream.clientProfile,
        height: stream.height,
        error: error?.message ?? "Unknown video decoder error",
      });
      onStreamError?.();
    });
    return () => {
      clearFallbackTimer();
      subscription.remove();
    };
  }, [clearFallbackTimer, onStreamError, player, scheduleFallbackFrame, stream.clientProfile, stream.height, videoId]);
  useEffect(() => {
    if (typeof subscribePlaybackProgress !== "function") return;
    return subscribePlaybackProgress(() => {
      if (!activeRef.current) return;
      const now = Date.now();
      const posMs = getPlaybackProgressSnapshot().positionMillis;
      if (!Number.isFinite(posMs) || posMs < 0) return;
      const audioSec = posMs / 1000;
      const prevAudioSec = lastAudioSecRef.current ?? Math.max(AMBIENT_VIDEO_INTRO_SKIP_SEC, initialOffset.current / 1000);
      const delta = Math.abs(audioSec - prevAudioSec);
      lastAudioSecRef.current = audioSec;
      if (delta < 2.5 || now - lastProgressSeekAtRef.current < 400) return;
      const durationSec = typeof (player as any).duration === "number" ? (player as any).duration : undefined;
      const targetSec = computeSyncedVideoSeconds(posMs, initialOffset.current, durationSec);
      if (Math.abs(targetSec - player.currentTime) > 2) {
        lastProgressSeekAtRef.current = now;
        player.seekBy(targetSec - player.currentTime);
      }
    });
  }, [player]);
  useEffect(() => {
    activeRef.current = active;
    if (!active) { player.pause(); return; }
    const audioPosition = getPlaybackProgressSnapshot().positionMillis;
    const durationSec = typeof (player as any).duration === "number" ? (player as any).duration : undefined;
    const targetSec = computeSyncedVideoSeconds(audioPosition, initialOffset.current, durationSec);
    lastAudioSecRef.current = Number.isFinite(audioPosition) && audioPosition > 0 ? audioPosition / 1000 : targetSec;
    player.seekBy(targetSec - player.currentTime);
    player.play();
    // The owning hook releases the decoder; no native calls in unmount cleanup.
  }, [active, player]);
  return <Animated.View style={[StyleSheet.absoluteFillObject, { opacity }]} pointerEvents="none">
    <VideoView player={player} style={{ position: "absolute", left: 0, right: 0,
      top: -cropVertical, bottom: -cropVertical }} contentFit="cover"
      nativeControls={false} surfaceType="textureView" onFirstFrameRender={onFrame}
      playsInline
      allowsPictureInPicture={false} fullscreenOptions={{ enable: false }} />
  </Animated.View>;
}

export const BackgroundYoutubeVideo = memo(function BackgroundYoutubeVideo(props: BackgroundYoutubeVideoProps) {
  const quality = props.quality === "auto" ? (props.isLowEnd ? "low" : "auto") : props.quality;
  const officialVideo = useQuery({
    queryKey: ["officialMusicVideo", { videoId: props.videoId, songId: props.song.id, title: props.song.title,
      artist: props.song.artist, duration: props.song.duration,
      artists: props.song.artistRefs?.map(artist => artist.id) || [] }],
    queryFn: ({ signal }) => resolveOfficialYouTubeMusicVideo(props.song, signal),
    enabled: props.active && Boolean(props.song?.title && props.song?.artist),
    // A successful miss is catalog data, not a transient stream failure.
    // Reopening the player must not immediately repeat both searches.
    staleTime: query => query.state.data ? 60 * 60_000 : 10 * 60_000,
    gcTime: 6 * 60 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const officialVideoId = officialVideo.data || null;
  const retriedVideoIdRef = useRef<string | null>(null);
  const { data: stream, error, refetch: refetchVisualStream } = useQuery({
    queryKey: ["visualStream", officialVideoId, quality],
    queryFn: ({ signal }) => resolveYouTubeVideoStream(officialVideoId!, quality, signal),
    enabled: props.active && Boolean(officialVideoId),
    staleTime: 60_000,
    gcTime: 300_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const { active: isActive, onVideoUnavailable, song, videoId: audioVideoId } = props;
  const handleStreamError = useCallback(() => {
    if (!officialVideoId) return;
    if (retriedVideoIdRef.current === officialVideoId) {
      onVideoUnavailable?.();
      return;
    }
    retriedVideoIdRef.current = officialVideoId;
    void refetchVisualStream();
  }, [officialVideoId, onVideoUnavailable, refetchVisualStream]);
  useEffect(() => {
    if (isActive && officialVideo.isFetched && !officialVideoId) {
      onVideoUnavailable?.();
    }
  }, [isActive, officialVideo.isFetched, officialVideoId, onVideoUnavailable]);
  useEffect(() => {
    if (officialVideo.error) {
      logger.warn("[VideoBackground] official video match failed", {
        audioVideoId,
        title: song.title,
        error: officialVideo.error instanceof Error ? officialVideo.error.message : String(officialVideo.error),
      });
      if (isActive) {
        onVideoUnavailable?.();
      }
    }
  }, [audioVideoId, isActive, officialVideo.error, onVideoUnavailable, song.title]);
  useEffect(() => {
    if (error && officialVideoId) {
      logger.warn("[VideoBackground] video stream resolution failed", {
        videoId: officialVideoId,
        quality,
        error: error instanceof Error ? error.message : String(error),
      });
      if (isActive) {
        onVideoUnavailable?.();
      }
    }
  }, [error, isActive, officialVideoId, onVideoUnavailable, quality]);
  return <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { overflow: "hidden", backgroundColor: props.backgroundColor ?? "transparent" }]}>
    {stream && officialVideoId && <NativeVisual key={`${officialVideoId}:${quality}:${stream.url}`}
      {...props} videoId={officialVideoId} stream={stream} onStreamError={handleStreamError} />}
  </View>;
});
export default BackgroundYoutubeVideo;

import { getDevicePerformanceProfile } from "@/lib/devicePerformance";
import { useAppIsActive } from "@/lib/appActivity";
import type { Song } from "@/lib/musicData";
import { playerUIStateStore } from "@/lib/playerUIState";
import { getSettings, subscribeSettings, type AppSettings } from "@/lib/storage";
import { useIsFocused } from "expo-router";
import { useEffect, useState } from "react";

export interface UseBackgroundVisualVideoParams {
  screenSong: Song | null;
  navigation: any;
}

/** Identify the audio track; the backdrop resolves its official visual separately. */
export function getBackgroundSongVideoId(song: Song | null): string | null {
  if (!song || (song.source !== "youtube" && !song.id.startsWith("youtube_"))) return null;
  const id = song.youtubeVideoId || song.videoId || song.id.replace(/^youtube_/, "");
  return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

let cachedIsLowEnd: boolean | null = null;
let cachedAmbientBackdropEnabled: boolean | null = null;
let cachedVideoBackgroundQuality: AppSettings["videoBackgroundQuality"] | null = null;

export function useBackgroundVisualVideo({
  screenSong,
  navigation,
}: UseBackgroundVisualVideoParams) {
  const [ambientBackdropEnabled, setAmbientBackdropEnabled] = useState(
    () => cachedAmbientBackdropEnabled ?? false
  );
  const [videoBackgroundQuality, setVideoBackgroundQuality] = useState<AppSettings["videoBackgroundQuality"]>(
    () => cachedVideoBackgroundQuality ?? "auto"
  );
  const isNavigationFocused = useIsFocused();
  const isAppActive = useAppIsActive();
  const [isPlayerExpanded, setIsPlayerExpanded] = useState(
    () => playerUIStateStore.current === "expanded" || playerUIStateStore.current === "collapsing"
  );
  const isScreenFocused = isNavigationFocused && isAppActive && isPlayerExpanded;
  const [isLowEnd, setIsLowEnd] = useState(() => cachedIsLowEnd ?? false);

  useEffect(() => {
    let mounted = true;
    void getDevicePerformanceProfile().then((profile) => {
      cachedIsLowEnd = profile.isLowEndDevice;
      if (mounted) {
        setIsLowEnd((prev) => (prev === profile.isLowEndDevice ? prev : profile.isLowEndDevice));
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const applySettings = (settings: AppSettings) => {
      const nextQuality = settings.videoBackgroundQuality === "auto" && settings.dataSaverEnabled
        ? "low"
        : settings.videoBackgroundQuality;
      cachedAmbientBackdropEnabled = settings.ambientBackdropEnabled;
      cachedVideoBackgroundQuality = nextQuality;
      if (!active) return;
      setAmbientBackdropEnabled((prev) => (prev === settings.ambientBackdropEnabled ? prev : settings.ambientBackdropEnabled));
      setVideoBackgroundQuality((prev) => (prev === nextQuality ? prev : nextQuality));
    };
    const refresh = () => { void getSettings().then(applySettings); };
    refresh();
    const unsubscribeSettings = subscribeSettings(applySettings);
    const focus = navigation.addListener("focus", refresh);
    const unsubscribePlayer = playerUIStateStore.subscribe(state => setIsPlayerExpanded(state === "expanded" || state === "collapsing"));
    return () => { active = false; unsubscribeSettings(); focus(); unsubscribePlayer(); };
  }, [navigation]);

  const backgroundVideoId = getBackgroundSongVideoId(screenSong);
  const shouldRenderBackgroundVideo = Boolean(
    ambientBackdropEnabled && screenSong?.id && isScreenFocused
  );

  return {
    isLowEnd,
    videoBackgroundQuality,
    backgroundVideoId,
    isScreenFocused,
    shouldRenderBackgroundVideo,
    videoBackgroundRequested: shouldRenderBackgroundVideo,
  };
}

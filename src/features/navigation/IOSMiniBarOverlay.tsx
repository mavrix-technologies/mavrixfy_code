import { PingPongScroll } from "@/components/PingPongScroll";
import { LiquidGlassView } from "@/components/LiquidGlassView";
import { useAppColors } from "@/contexts/AppearanceContext";
import { colorWithAlpha, resolveLightAmbientPalette } from "@/lib/colorMath";
import { useOptionalPlayerActions } from "@/contexts/PlayerContext";
import { mapFilter } from "@/lib/arrayUtils";
import {
useArtworkPalette,
} from "@/lib/colorExtractor";
import { expandPlayer } from "@/lib/playerUIState";
import { globalQueueSheetRef } from "@/lib/queueRef";
import { useMiniPlayerSecondaryControl } from "@/lib/storage";
import { isPlaybackRequested, usePlaybackNowPlaying,usePlaybackPlayState } from "@/services/audio/PlaybackEngine";
import Ionicons from "@expo/vector-icons/Ionicons";
import { MusicArtwork } from "@/components/MusicArtwork";
import { scheduleArtworkPreload } from "@/lib/artworkPreload";
import { useRouter } from "expo-router";
import { useCallback,useEffect,useMemo,useRef,useState } from "react";
import { Platform,View } from "react-native";
import { Gesture, GestureDetector, Pressable } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStyles } from "./layoutStyles";
import { noopPlayerAction } from "./layoutUtils";
import {
IOSMiniPlayerMixBadge,
IOSMiniPlayerProgressBar,
MiniPlayerSecondaryControlButton,
} from "./miniPlayerComponents";

type NativeTabsModule = typeof import("expo-router/unstable-native-tabs");
let nativeTabsModule: NativeTabsModule | null = null;

function getNativeTabsModule(): NativeTabsModule {
  if (!nativeTabsModule) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    nativeTabsModule = require("expo-router/unstable-native-tabs") as NativeTabsModule;
  }
  return nativeTabsModule;
}

export function NativeTabLayout() {
  const Colors = useAppColors();
  const { NativeTabs } = getNativeTabsModule() as any;
  const Trigger = NativeTabs.Trigger;
  const Icon = Trigger.Icon;
  const Label = Trigger.Label;
  const VectorIcon = Trigger.VectorIcon;

  return (
    <NativeTabs
      disableTransparentOnScrollEdge
      minimizeBehavior="never"
      tintColor={Colors.primary}
      iconColor={{ default: Colors.subtext, selected: Colors.primary }}
      labelStyle={{
        default: {
          color: Colors.subtext,
          fontSize: 10,
          fontWeight: "500",
        },
        selected: {
          color: Colors.primary,
          fontSize: 10,
          fontWeight: "600",
        },
      }}
    >
      <Trigger name="index">
        <Icon
          sf={{ default: "house", selected: "house.fill" }}
          md={{ default: "home", selected: "home_filled" }}
          src={<VectorIcon family={Ionicons} name="home" />}
        />
        <Label>Home</Label>
      </Trigger>

      <Trigger name="search">
        <Icon
          sf={{ default: "magnifyingglass", selected: "magnifyingglass" }}
          md={{ default: "search", selected: "search" }}
          src={<VectorIcon family={Ionicons} name="search" />}
        />
        <Label>Search</Label>
      </Trigger>

      <Trigger name="library">
        <Icon
          sf={{ default: "music.note.list", selected: "music.note.list" }}
          md={{ default: "library_music", selected: "library_music" }}
          src={<VectorIcon family={Ionicons} name="library" />}
        />
        <Label>Library</Label>
      </Trigger>

      <Trigger name="liked-songs">
        <Icon
          sf={{ default: "heart", selected: "heart.fill" }}
          md={{ default: "favorite_border", selected: "favorite" }}
          src={<VectorIcon family={Ionicons} name="heart" />}
        />
        <Label>Liked</Label>
      </Trigger>

      <Trigger name="import-songs">
        <Icon
          sf={{ default: "icloud.and.arrow.up", selected: "icloud.and.arrow.up.fill" }}
          md={{ default: "cloud_upload", selected: "cloud_upload" }}
          src={<VectorIcon family={Ionicons} name="cloud-upload" />}
        />
        <Label>Import</Label>
      </Trigger>

      <Trigger name="create" hidden />
    </NativeTabs>
  );
}

export function IOSNativeTabLayout() {
  return <NativeTabLayout />;
}

export interface MiniPlayerOverlayProps {
  inTabScreen?: boolean;
  bottomOffset?: number;
}

export function NativeMiniPlayerOverlay({ inTabScreen = true, bottomOffset: bottomOffsetOverride }: MiniPlayerOverlayProps = {}) {
  const Colors = useAppColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { push: overlayRouterPush } = useRouter();
  const { currentSong, queue, queueIndex } = usePlaybackNowPlaying();
  const playbackState = usePlaybackPlayState();
  const transportActive = isPlaybackRequested(playbackState);
  const playerActions = useOptionalPlayerActions();
  const togglePlay = playerActions?.togglePlay ?? noopPlayerAction;
  const nextSong = playerActions?.nextSong ?? noopPlayerAction;
  const prevSong = playerActions?.prevSong ?? noopPlayerAction;
  const setAlbumColor = playerActions?.setAlbumColor ?? noopPlayerAction;
  const setTextColor = playerActions?.setTextColor ?? noopPlayerAction;
  const miniPlayerSecondaryControl = useMiniPlayerSecondaryControl();
  const activeSong = currentSong ?? queue[queueIndex] ?? queue[0] ?? null;
  const [failedCoverUrl, setFailedCoverUrl] = useState<string>();
  const coverFailed = failedCoverUrl === activeSong?.coverUrl;
  const openPlayer = expandPlayer;
  const expandGesture = useMemo(() => Gesture.Pan()
    .activeOffsetY(-10).failOffsetY(10).failOffsetX([-15, 15])
    .onEnd(event => {
      if (event.translationY < -20 || event.velocityY < -500) scheduleOnRN(expandPlayer);
    }), []);

  const openMiniPlayerQueue = useCallback(() => {
    globalQueueSheetRef.current?.expand();
  }, []);

  const openMiniPlayerSongOptions = useCallback(() => {
    if (!activeSong) return;
    overlayRouterPush(
      {
        pathname: "/song-options",
        params: {
          song: JSON.stringify(activeSong),
          showDownload: "1",
          canRemove: "0",
          optionContext: "",
          playlistId: "",
          playlistSource: "",
          playlistName: "",
        },
      },
      { dangerouslySingular: () => "song-options" }
    );
  }, [activeSong, overlayRouterPush]);

  useEffect(() => {
    const urls = mapFilter([
      queue[queueIndex - 1]?.coverUrl,
      activeSong?.coverUrl,
      queue[queueIndex + 1]?.coverUrl,
    ], (url) => url?.trim(), (url): url is string => Boolean(url));

    if (urls.length === 0) return;
    return scheduleArtworkPreload(urls, 48);
  }, [activeSong?.coverUrl, queue, queueIndex]);

  const iosArtworkPalette = useArtworkPalette(activeSong?.coverUrl);

  const lastAccentRef = useRef("");
  const lastTextRef = useRef("");

  useEffect(() => {
    if (iosArtworkPalette.accent && iosArtworkPalette.accent !== lastAccentRef.current) {
      lastAccentRef.current = iosArtworkPalette.accent;
      setAlbumColor(iosArtworkPalette.accent);
    }
    if (iosArtworkPalette.text && iosArtworkPalette.text !== lastTextRef.current) {
      lastTextRef.current = iosArtworkPalette.text;
      setTextColor(iosArtworkPalette.text);
    }
  }, [activeSong?.id, iosArtworkPalette.accent, iosArtworkPalette.text, setAlbumColor, setTextColor]);

  const lightIosPalette = useMemo(
    () => resolveLightAmbientPalette(iosArtworkPalette, Colors.background, Colors.surface),
    [Colors.background, Colors.surface, iosArtworkPalette]
  );
  const shellBgColor = useMemo(
    () =>
      Colors.darkMode
        ? iosArtworkPalette.miniPlayerBg || iosArtworkPalette.background || Colors.surface
        : lightIosPalette.surfaceTint,
    [
      Colors.darkMode,
      Colors.surface,
      iosArtworkPalette.background,
      iosArtworkPalette.miniPlayerBg,
      lightIosPalette.surfaceTint,
    ]
  );

  if (!activeSong) {
    return null;
  }

  const progressFillColor = Colors.darkMode ? Colors.primary : lightIosPalette.accentColor;
  const isIOS = Platform.OS === "ios";
  const tabBarVisualHeight = inTabScreen ? (isIOS ? 49 : 56) : 0;
  const tabBarGap = inTabScreen ? 6 : 0;
  const bottomOffset = bottomOffsetOverride ?? (inTabScreen
    ? Math.max(insets.bottom + tabBarVisualHeight + tabBarGap, isIOS ? 80 : 70)
    : Math.max(insets.bottom + 12, 16));
  const shellBorderColor = Colors.darkMode ? Colors.cardBorder : lightIosPalette.borderTint;

  const glassBgColor = colorWithAlpha(shellBgColor, Colors.darkMode ? 0.62 : 0.68);

  return (
    <GestureDetector gesture={expandGesture}>
    <View collapsable={false} pointerEvents="box-none" style={[styles.iosMiniPlayerRoot, { bottom: bottomOffset }]}>
      <LiquidGlassView
        borderRadius={22}
        glassStyle="regular"
        intensity={72}
        style={[
          styles.iosMiniPlayerShell,
          { backgroundColor: glassBgColor, borderColor: shellBorderColor, borderRadius: 22 },
        ]}
      >
        <View style={styles.iosMiniPlayerRow}>
          <Pressable style={styles.iosMiniPlayerMain} onPress={openPlayer} android_disableSound>
            <View style={styles.iosMiniPlayerArtworkShell}>
              {activeSong.coverUrl && !coverFailed ? (
                <MusicArtwork
                  uri={activeSong.coverUrl}
                  size={48}
                  style={styles.iosMiniPlayerCover}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  priority="high"
                  transition={100}
                  onError={() => setFailedCoverUrl(activeSong.coverUrl)}
                />
              ) : (
                <View
                  style={[
                    styles.iosMiniPlayerCover,
                    styles.iosMiniPlayerCoverFallback,
                  ]}
                >
                  <Ionicons name="musical-notes" size={20} color={Colors.darkMode ? "rgba(255,255,255,0.72)" : Colors.subtext} />
                </View>
              )}
            </View>

            <View style={styles.iosMiniPlayerText}>
              <PingPongScroll
                text={activeSong.title}
                style={[styles.iosMiniPlayerTitle, { color: Colors.text }]}
                velocity={14}
                showFade={false}
              />
              <PingPongScroll
                text={activeSong.artist}
                style={[styles.iosMiniPlayerArtist, { color: Colors.subtext }]}
                velocity={11}
                showFade={false}
              />
            </View>
          </Pressable>

          <IOSMiniPlayerMixBadge
            activeSongId={activeSong.id}
            queue={queue}
            isPlaying={playbackState.isPlaying}
          />

          <View style={styles.iosMiniPlayerControls}>
            <Pressable
              android_disableSound
              onPress={() => {
                togglePlay();
              }}
              hitSlop={14}
              style={({ pressed }) => [
                styles.iosMiniPlayerButton,
                pressed && styles.miniButtonPressed,
              ]}
            >
              <Ionicons
                name={transportActive ? "pause" : "play"}
                size={21}
                color={Colors.text}
                style={!transportActive ? { marginLeft: 2 } : undefined}
              />
            </Pressable>
            <MiniPlayerSecondaryControlButton
              control={miniPlayerSecondaryControl}
              size={40}
              radius={20}
              backgroundColor="transparent"
              borderColor="transparent"
              iconColor={Colors.darkMode ? "rgba(255,255,255,0.90)" : Colors.text}
              shellStyle={styles.iosMiniPlayerButton}
              onQueue={openMiniPlayerQueue}
              onNext={nextSong}
              onPrev={prevSong}
              onMore={openMiniPlayerSongOptions}
            />
          </View>
        </View>

        <IOSMiniPlayerProgressBar fillColor={progressFillColor} />
      </LiquidGlassView>
    </View>
    </GestureDetector>
  );
}

export function IOSMiniPlayerOverlay(props: MiniPlayerOverlayProps = {}) {
  return <NativeMiniPlayerOverlay {...props} />;
}

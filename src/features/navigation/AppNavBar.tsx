import { PingPongScroll } from "@/components/PingPongScroll";
import { IS_ANDROID, IS_IOS, IS_WEB } from "@/constants/platform";
import { useOptionalPlayerActions } from "@/contexts/PlayerContext";
import { compactMap, mapFilter } from "@/lib/arrayUtils";
import {
  useArtworkPalette,
} from "@/lib/colorExtractor";
import { triggerImpact } from "@/lib/haptics";
import { globalHomeScrollRef } from "@/lib/homeScrollRef";
import { useLastMix } from "@/lib/lastMix";
import * as Animated from "@/lib/nativeAnimated";
import { expandPlayerFromMiniPlayerBounds } from "@/lib/playerUIState";
import Reanimated from "react-native-reanimated";
import { usePlayerDockMotion } from "./usePlayerDockMotion";
import { prefetchPlayerArtwork } from "@/features/player/lib/prefetchPlayerArtwork";
import { globalQueueSheetRef } from "@/lib/queueRef";
import { useMiniPlayerSecondaryControl } from "@/lib/storage";
import { usePlaybackNowPlaying, usePlaybackTransportActive } from "@/services/audio/PlaybackEngine";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { MusicArtwork } from "@/components/MusicArtwork";
import { scheduleArtworkPreload } from "@/lib/artworkPreload";
import { artworkCandidates, artworkPixelSize } from "@/services/youtube/YouTubeArtwork";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Pressable,
  Keyboard,
  PixelRatio,
  StyleSheet,
  View,
  useWindowDimensions,
  type ViewInstance,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppColors } from "@/contexts/AppearanceContext";
import {
  colorWithAlpha,
  resolveLightAmbientPalette,
} from "@/lib/colorMath";
import { useStyles } from "./layoutStyles";

import {
  MiniPlayerProgressBar,
  MiniPlayerSecondaryControlButton,
} from "./miniPlayerComponents";
import { useMixChipDrag } from "./useMixChipDrag";

import {
  noopLongPress,
  noopPlayerAction,
} from "./layoutUtils";
import {
  NAV_ITEMS,
  getTabHref,
  type VisibleRoute,
} from "./navTabConstants";
import { MemoizedNavTabItem } from "./NavTabItem";
import { useActiveNavTab } from "./useActiveNavTab";

const MINI_SWIPE_THRESHOLD = 26;
const miniCoverSize = 44;
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type AppNavBarProps = {
  hidden?: boolean;
};

// react-doctor-disable-next-line react-doctor/no-giant-component -- navigation bar component
export function AppNavBar({ hidden = false }: AppNavBarProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const { push: routerPush, navigate: routerNavigate } = useRouter();
  const activeTab = useActiveNavTab();
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener(IS_IOS ? "keyboardWillShow" : "keyboardDidShow", () => setKeyboardVisible(true));
    const hide = Keyboard.addListener(IS_IOS ? "keyboardWillHide" : "keyboardDidHide", () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const isWeb = IS_WEB;
  const isIOS = IS_IOS;
  const safeInsets = useSafeAreaInsets();
  const bottomInset = Math.max(safeInsets.bottom ?? 0, 0);
  const { width, height: windowHeight } = useWindowDimensions();
  const isAndroid = IS_ANDROID;
  const isNarrowMobile = !isWeb && width <= 380;
  const { currentSong, queue, queueIndex } = usePlaybackNowPlaying();
  const transportActive = usePlaybackTransportActive();
  const playerActions = useOptionalPlayerActions();
  const togglePlay = playerActions?.togglePlay ?? noopPlayerAction;
  const nextSong = playerActions?.nextSong ?? noopPlayerAction;
  const prevSong = playerActions?.prevSong ?? noopPlayerAction;
  const setAlbumColor = playerActions?.setAlbumColor ?? noopPlayerAction;
  const setTextColor = playerActions?.setTextColor ?? noopPlayerAction;
  const miniPlayerSecondaryControl = useMiniPlayerSecondaryControl();
  const activeSong = currentSong ?? queue[queueIndex] ?? queue[0] ?? null;
  const hasActiveMiniPlayer = Boolean(activeSong);
  // Warm the full-size artwork the player will request, while the mini player is idle,
  // so the morph overlay is sharp on its very first frame (no blurry-to-sharp pop).
  const activeCoverUrl = activeSong?.coverUrl;
  useEffect(() => {
    prefetchPlayerArtwork(activeCoverUrl, { width, height: windowHeight });
  }, [activeCoverUrl, width, windowHeight]);
  const miniPlayerRef = useRef<ViewInstance>(null);
  const miniPlayerBoundsRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const loadedCoverRef = useRef<{ songId: string; coverUrl: string; uri: string } | null>(null);
  const handleMiniPlayerLayout = useCallback(() => {
    miniPlayerRef.current?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) miniPlayerBoundsRef.current = { x, y, width, height };
    });
  }, []);
  useEffect(() => {
    miniPlayerBoundsRef.current = null;
    handleMiniPlayerLayout();
  }, [bottomInset, width, windowHeight, handleMiniPlayerLayout]);
  const [failedCoverUrl, setFailedCoverUrl] = useState<string>();
  const coverFailed = failedCoverUrl === activeSong?.coverUrl;
  const artworkPalette = useArtworkPalette(activeSong?.coverUrl);
  const lightMiniPalette = resolveLightAmbientPalette(
    artworkPalette,
    Colors.background,
    Colors.surface
  );
  const playerSectionBg = Colors.darkMode
    ? artworkPalette.miniPlayerBg || artworkPalette.background || Colors.surface
    : lightMiniPalette.surfaceTint;

  const handleTabPress = useCallback(
    (route: VisibleRoute, isFocused: boolean) => {
      if (isFocused && route === "index") {
        try {
          globalHomeScrollRef.current?.scrollToOffset({ offset: 0, animated: true });
        } catch {
          routerNavigate("/" as any);
        }
        return;
      }

      const href = getTabHref(route);
      routerNavigate(href as any);
    },
    [routerNavigate]
  );

  const openPlayer = useCallback(() => {
    const loaded = loadedCoverRef.current;
    const coverUrl = activeSong?.coverUrl?.trim();
    const loadedUri = loaded && loaded.songId === activeSong?.id && loaded.coverUrl === coverUrl ? loaded.uri : undefined;
    const artworkUri = coverFailed ? undefined
      : loadedUri || artworkCandidates(coverUrl, artworkPixelSize(miniCoverSize, PixelRatio.get()))[0];
    expandPlayerFromMiniPlayerBounds(miniPlayerBoundsRef.current, activeSong?.id, playerSectionBg, 10, artworkUri);
    if (!IS_WEB) void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
  }, [activeSong, coverFailed, playerSectionBg]);

  const openMiniPlayerQueue = useCallback(() => {
    globalQueueSheetRef.current?.expand();
  }, []);

  const openMiniPlayerSongOptions = useCallback(() => {
    if (!activeSong) return;
    routerPush(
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
  }, [activeSong, routerPush]);

  useEffect(() => {
    const urls = mapFilter([
      queue[queueIndex - 1]?.coverUrl,
      activeSong?.coverUrl,
      queue[queueIndex + 1]?.coverUrl,
    ], (url) => url?.trim(), (url): url is string => Boolean(url));

    if (urls.length === 0) return;
    return scheduleArtworkPreload(urls, miniCoverSize);
  }, [activeSong?.coverUrl, queue, queueIndex]);

  const lastMix = useLastMix();
  const mixChipImages = useMemo(() => {
    const raw = lastMix?.images ?? "";
    if (!raw) return [] as string[];
    return compactMap(raw.split(","), (image) => image.trim());
  }, [lastMix?.images]);
  const openLastMix = useCallback(() => {
    if (!lastMix) return;
    routerPush({ pathname: "/artist-mix", params: lastMix });
  }, [lastMix, routerPush]);

  // ── Mix chip drag-to-delete ───────────────────────────────────────────────
  const {
    isDragging,
    overTrash,
    dragX,
    trashOpacity,
    chipScale,
    chipOpacity,
    startMixDrag,
    mixDragGesture,
  } = useMixChipDrag();

  // ── Mini Player Swipe Gestures (Skip next / previous) ──────────────────────
  const [miniSwipeX] = useState(() => new Animated.Value(0));

  const miniSwipeOpacity = useMemo(
    () =>
      miniSwipeX.interpolate({
        inputRange: [-60, 0, 60],
        outputRange: [0.75, 1, 0.75],
        extrapolate: "clamp",
      }),
    [miniSwipeX]
  );

  const miniSwipeScale = useMemo(
    () =>
      miniSwipeX.interpolate({
        inputRange: [-60, 0, 60],
        outputRange: [0.99, 1, 0.99],
        extrapolate: "clamp",
      }),
    [miniSwipeX]
  );

  const miniPanGesture = useMemo(
    () =>
      Gesture.Pan()
        // Match tap slop: a small finger drift must not steal an opening tap.
        .activeOffsetX([-14, 14])
        .failOffsetY([-14, 14])
        .runOnJS(true)
        .onUpdate((event) => {
          const rawDx = event.translationX;
          const clampedDx = Math.sign(rawDx) * Math.min(50, Math.abs(rawDx) * 0.8);
          miniSwipeX.setValue(clampedDx);
        })
        .onEnd((event) => {
          const dx = event.translationX;
          const vx = event.velocityX;

          if (dx < -MINI_SWIPE_THRESHOLD || (dx < -10 && vx < -240)) {
            if (!IS_WEB) {
              void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
            }
            nextSong();
            Animated.spring(miniSwipeX, {
              toValue: 0,
              useNativeDriver: true,
              speed: 28,
              bounciness: 4,
            }).start();
            return;
          }

          if (dx > MINI_SWIPE_THRESHOLD || (dx > 10 && vx > 240)) {
            if (!IS_WEB) {
              void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
            }
            prevSong();
            Animated.spring(miniSwipeX, {
              toValue: 0,
              useNativeDriver: true,
              speed: 28,
              bounciness: 4,
            }).start();
            return;
          }

          Animated.spring(miniSwipeX, {
            toValue: 0,
            useNativeDriver: true,
            speed: 30,
            bounciness: 2,
          }).start();
        })
        .onFinalize((_event, success) => {
          if (!success) {
            Animated.spring(miniSwipeX, {
              toValue: 0,
              useNativeDriver: true,
              speed: 30,
              bounciness: 2,
            }).start();
          }
        }),
    [miniSwipeX, nextSong, prevSong]
  );

  const lastAccentRef = useRef("");
  const lastTextRef = useRef("");

  useEffect(() => {
    if (artworkPalette.accent && artworkPalette.accent !== lastAccentRef.current) {
      lastAccentRef.current = artworkPalette.accent;
      setAlbumColor(artworkPalette.accent);
    }
    if (artworkPalette.text && artworkPalette.text !== lastTextRef.current) {
      lastTextRef.current = artworkPalette.text;
      setTextColor(artworkPalette.text);
    }
  }, [activeSong?.id, artworkPalette.accent, artworkPalette.text, setAlbumColor, setTextColor]);

  const TAB_BAR_HEIGHT = 50;
  const resolvedBottomInset = isWeb ? 0 : Math.max(bottomInset, 0);
  const { navStyle, coverStyle } = usePlayerDockMotion(TAB_BAR_HEIGHT + resolvedBottomInset);
  const navIconSize = isNarrowMobile ? 22 : 24;
  const navLabelSize = isNarrowMobile ? 9.5 : 10.5;
  const navLabelLineHeight = 13;
  const navHorizontalPadding = isNarrowMobile ? 6 : 8;
  const playerTitleColor = Colors.darkMode ? artworkPalette.text || Colors.text : Colors.text;
  const playerSecondaryColor = Colors.darkMode ? colorWithAlpha(playerTitleColor, 0.72, "#bccbb9") : Colors.subtext;
  const playIconColor = Colors.darkMode ? "#060A0F" : Colors.onPrimaryFill;
  const activeNavColor = Colors.darkMode ? "#FFFFFF" : Colors.light.tabIconSelected;
  const navInactiveColor = Colors.darkMode ? "#bccbb9" : "#6B7280";
  const navBaseBg = Colors.darkMode ? Colors.background : Colors.surface;
  const containerGlassBase = navBaseBg;
  const playerSectionDivider = Colors.darkMode ? "rgba(255,255,255,0.06)" : lightMiniPalette.borderTint;
  const playerProgressFillColor = Colors.darkMode ? "rgba(255,255,255,0.90)" : lightMiniPalette.accentColor;
  const miniButtonPrimaryBg = Colors.darkMode ? "#FFFFFF" : Colors.primaryFill;
  const miniButtonPrimaryBorder = "transparent";
  const miniSecondaryButtonBg = "transparent";
  const miniSecondaryButtonBorder = "transparent";
  const miniSecondaryIconColor = Colors.darkMode ? "rgba(255, 255, 255, 0.90)" : Colors.text;
  const coverUrl = activeSong?.coverUrl?.trim();
  const miniPlayerHeight = 55;
  const miniCoverSlotSize = 44;
  const miniControlSize = 36;
  const miniControlRadius = 18;
  const trashShiftX = trashOpacity.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
    extrapolate: "clamp",
  });
  const trashShiftY = trashOpacity.interpolate({
    inputRange: [0, 1],
    outputRange: [6, 0],
    extrapolate: "clamp",
  });
  const trashScale = trashOpacity.interpolate({
    inputRange: [0, 1],
    outputRange: [0.86, 1],
    extrapolate: "clamp",
  });

  const navHidden = hidden || keyboardVisible;

  return (
    <>
      <View
        pointerEvents={navHidden ? "none" : "box-none"}
        accessibilityElementsHidden={navHidden}
        importantForAccessibility={navHidden ? "no-hide-descendants" : "auto"}
        style={[
          styles.wrapper,
          { bottom: 0 },
          navHidden && styles.wrapperHidden,
        ]}
      >
        <View
          style={[
            styles.container,
            isIOS && styles.containerIOS,
            { width: "100%" },
            !hasActiveMiniPlayer && styles.containerNavOnly,
            !hasActiveMiniPlayer && isIOS && styles.containerNavOnlyIOS,
          ]}
        >
          <View pointerEvents="none" style={[styles.glassLayer, { backgroundColor: containerGlassBase }]} />

          {hasActiveMiniPlayer && activeSong ? (
            <Reanimated.View
              ref={miniPlayerRef}
              onLayout={handleMiniPlayerLayout}
              collapsable={false}
              style={[
                styles.playerSection,
                isIOS && styles.playerSectionIOS,
                { backgroundColor: playerSectionBg, borderBottomColor: playerSectionDivider },
              ]}
            >
              <View style={[styles.playerRow, { height: miniPlayerHeight }]}>
                <GestureDetector gesture={miniPanGesture}>
                  <AnimatedPressable
                    onPress={openPlayer}
                    accessibilityRole="button"
                    accessibilityLabel={`Open player, ${activeSong.title}`}
                    hitSlop={{ top: 5, bottom: 5 }}
                    style={[
                      styles.playerLeft,
                      {
                        opacity: miniSwipeOpacity,
                        transform: [
                          { translateX: miniSwipeX },
                          { scale: miniSwipeScale },
                        ],
                      },
                    ]}
                  >
                    <Reanimated.View style={[styles.coverWrap, { width: miniCoverSlotSize }, coverStyle]}>
                      {coverUrl && !coverFailed ? (
                        <MusicArtwork
                          key={activeSong.id}
                          uri={coverUrl}
                          size={miniCoverSize}
                          style={[
                            styles.cover,
                            { width: miniCoverSize, height: miniCoverSize },
                          ]}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                          priority="high"
                          decodeFormat="argb"
                          transition={60}
                          onLoad={({ source }) => {
                            loadedCoverRef.current = { songId: activeSong.id, coverUrl, uri: source.url };
                          }}
                          onError={() => setFailedCoverUrl(coverUrl)}
                        />
                      ) : (
                        <View
                          style={[
                            styles.cover,
                            styles.coverFallback,
                            { width: miniCoverSize, height: miniCoverSize },
                          ]}
                        >
                          <Ionicons name="musical-notes" size={20} color={Colors.darkMode ? "rgba(255,255,255,0.72)" : Colors.subtext} />
                        </View>
                      )}
                    </Reanimated.View>
                    <View style={[styles.songInfo, isDragging && styles.songInfoDuringMixDrag]}>
                      <PingPongScroll
                        text={activeSong.title}
                        style={[styles.songTitle, { color: playerTitleColor }]}
                        velocity={15}
                        showFade={false}
                      />
                      <PingPongScroll
                        text={activeSong.artist}
                        style={[styles.songArtist, { color: playerSecondaryColor }]}
                        velocity={12}
                        showFade={false}
                      />
                    </View>
                  </AnimatedPressable>
                </GestureDetector>

                <View style={styles.playerControls}>
                  {lastMix ? (
                    <GestureDetector gesture={mixDragGesture}>
                      <Animated.View
                        style={[
                          styles.mixChipWrap,
                          {
                            opacity: chipOpacity,
                            transform: [{ translateX: dragX }, { scale: chipScale }],
                          },
                        ]}
                      >
                        <Pressable
                          android_disableSound
                          onPress={openLastMix}
                          onLongPress={startMixDrag}
                          delayLongPress={280}
                          hitSlop={8}
                          style={[
                            styles.mixChip,
                            isDragging && styles.mixChipDragging,
                            overTrash && styles.mixChipDeleteReady,
                          ]}
                        >
                          <View style={styles.mixChipAvatars}>
                            {mixChipImages.slice(0, 3).map((image, index) => (
                              <MusicArtwork
                                key={image}
                                uri={image}
                                size={32}
                                style={[
                                  styles.mixChipAvatar,
                                  index > 0 ? { marginLeft: -8 } : null,
                                ]}
                                contentFit="cover"
                                cachePolicy="memory-disk"
                              />
                            ))}
                            {mixChipImages.length === 0 ? (
                              <View style={styles.mixChipAvatar}>
                                <Ionicons name="people" size={12} color={Colors.darkMode ? "rgba(255,255,255,0.82)" : Colors.text} />
                              </View>
                            ) : null}
                          </View>
                          <Ionicons
                            name={overTrash ? "trash" : "albums"}
                            size={16}
                            color={overTrash ? Colors.error : Colors.text}
                          />
                        </Pressable>
                      </Animated.View>
                    </GestureDetector>
                  ) : null}
                  <Pressable
                    android_disableSound
                    onPress={() => {
                      togglePlay();
                    }}
                    hitSlop={14}
                    style={({ pressed }) => [
                      styles.iconButton,
                      {
                        width: miniControlSize,
                        height: miniControlSize,
                        borderRadius: miniControlRadius,
                      },
                      styles.iconButtonPrimary,
                      {
                        backgroundColor: miniButtonPrimaryBg,
                        borderColor: miniButtonPrimaryBorder,
                      },
                      pressed && styles.miniButtonPressed,
                    ]}
                  >
                    <Ionicons
                      name={transportActive ? "pause" : "play"}
                      size={21}
                      color={playIconColor}
                      style={!transportActive ? { marginLeft: 1 } : undefined}
                    />
                  </Pressable>
                  <MiniPlayerSecondaryControlButton
                    control={miniPlayerSecondaryControl}
                    size={miniControlSize}
                    radius={miniControlRadius}
                    backgroundColor={miniSecondaryButtonBg}
                    borderColor={miniSecondaryButtonBorder}
                    iconColor={miniSecondaryIconColor}
                    shellStyle={styles.iconButton}
                    onQueue={openMiniPlayerQueue}
                    onNext={nextSong}
                    onPrev={prevSong}
                    onMore={openMiniPlayerSongOptions}
                  />
                </View>
              </View>

              <MiniPlayerProgressBar fillColor={playerProgressFillColor} />

              <Animated.View
                pointerEvents={isDragging ? "auto" : "none"}
                style={[
                  styles.mixTrashDock,
                  overTrash && styles.mixTrashDockActive,
                  {
                    opacity: trashOpacity,
                    transform: [
                      { translateX: trashShiftX },
                      { translateY: trashShiftY },
                      { scale: trashScale },
                    ],
                  },
                ]}
              >
                <Ionicons
                  name={overTrash ? "trash" : "trash-outline"}
                  size={17}
                  color={overTrash ? Colors.error : Colors.text}
                />
              </Animated.View>
            </Reanimated.View>
          ) : null}

          <Reanimated.View
            style={[
              styles.navContent,
              isIOS && styles.navContentIOS,
              {
                backgroundColor: navBaseBg,
                paddingHorizontal: navHorizontalPadding,
                height: TAB_BAR_HEIGHT + resolvedBottomInset,
                paddingBottom: resolvedBottomInset,
                borderTopWidth: hasActiveMiniPlayer ? StyleSheet.hairlineWidth : 0,
                borderTopColor: Colors.cardBorder,
              },
              !hasActiveMiniPlayer && styles.navContentNavOnly,
              navStyle,
            ]}
          >
            {NAV_ITEMS.map((item) => {
              const isFocused = item.route === activeTab;

              return (
                <MemoizedNavTabItem
                  key={item.route}
                  item={item}
                  isFocused={isFocused}
                  isAndroid={isAndroid}
                  isIOS={isIOS}
                  navIconSize={navIconSize}
                  navLabelSize={navLabelSize}
                  navLabelLineHeight={navLabelLineHeight}
                  activeNavColor={activeNavColor}
                  navInactiveColor={navInactiveColor}
                  onPress={handleTabPress}
                  onLongPress={noopLongPress}
                />
              );
            })}
          </Reanimated.View>
        </View>
      </View>
    </>
  );
}

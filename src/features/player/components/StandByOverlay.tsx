import React, { memo, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  AccessibilityInfo,
  BackHandler,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, Image as SvgImage, LinearGradient as SvgLinearGradient, Mask, Rect, Stop } from "react-native-svg";
import { useAppIsActive } from "@/lib/appActivity";
import { PingPongScroll } from "@/components/PingPongScroll";
import { PlayerSlider } from "@/components/PlayerSlider";
import { formatDuration, type Song } from "@/lib/musicData";
import { getPlaybackProgressSnapshot, subscribePlaybackProgress } from "@/services/audio/playbackProgressStore";
import { unescapeHtml } from "@/utils/stringUtils";
import {
  getStandByBackdropGeometry,
  getStandByBackdropPalette,
  getStandByCrimsonBackdropPalette,
  getStandByLayout,
  STANDBY_CONTROL_SIZE,
  STANDBY_MIN_CONTROLS_WIDTH,
} from "./standByLayout";
import type { StandByStyle } from "../hooks/useStandByMode";
import { StandByAmbientBackdrop } from "./StandByAmbientBackdrop";
import { StandByActions, type StandByPanel } from "./StandByActions";
import { StandBySidePanel } from "./StandBySidePanel";
import * as Animated from "@/lib/nativeAnimated";
import { PlaybackInfo } from "./PlaybackInfo";

export interface StandByOverlayProps {
  visible: boolean;
  rootViewport?: { width: number; height: number };
  song: Song | null;
  accentColor?: string;
  ambientColor?: string;
  backgroundColor?: string;
  liked: boolean;
  queue: Song[];
  queueIndex: number;
  isPlaying: boolean;
  isShuffled: boolean;
  repeatMode: "off" | "all" | "one";
  volume?: number;
  standByStyle: StandByStyle;
  controlsDimmed: boolean;
  sleepTimerLabel?: string;
  onTogglePlay: () => void;
  onSkipNext: () => void;
  onSkipPrev: () => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onChangeVolume?: (volume: number) => void;
  onSeek: (progressRatio: number) => void;
  onSelectStyle: (style: StandByStyle) => void;
  onToggleLike: () => void;
  onPlayQueueSong: (song: Song) => void;
  onExitStandBy?: () => void;
  onTouchActivity: () => void;
}

export const StandByOverlay = memo(function StandByOverlay({
  visible,
  rootViewport,
  song,
  accentColor = "#E4E4E7",
  ambientColor,
  backgroundColor = "#243B55",
  liked,
  queue,
  queueIndex,
  isPlaying,
  isShuffled,
  repeatMode,
  volume = 1,
  standByStyle,
  controlsDimmed,
  sleepTimerLabel,
  onTogglePlay,
  onSkipNext,
  onSkipPrev,
  onToggleShuffle,
  onToggleRepeat,
  onChangeVolume,
  onSeek,
  onSelectStyle,
  onToggleLike,
  onPlayQueueSong,
  onExitStandBy,
  onTouchActivity,
}: StandByOverlayProps) {
  const dimensions = useWindowDimensions();
  const { fontScale } = dimensions;
  const { width, height } = rootViewport ?? dimensions;
  const insets = useSafeAreaInsets();
  const [viewport, setViewport] = useState({
    width: Math.max(0, width - insets.left - insets.right),
    height, rootWidth: width, rootHeight: height,
  });
  const measureViewport = useCallback(({ nativeEvent }: LayoutChangeEvent) => {
    const { width: nextWidth, height: nextHeight } = nativeEvent.layout;
    if (nextWidth <= 0 || nextHeight <= 0) return;
    setViewport(previous => previous.width === nextWidth && previous.height === nextHeight && previous.rootWidth === width && previous.rootHeight === height
      ? previous : { width: nextWidth, height: nextHeight, rootWidth: width, rootHeight: height });
  }, [width, height]);
  const isNightMode = standByStyle === "night";
  const isAmbient = standByStyle === "ambient";
  const shouldDim = controlsDimmed && !isAmbient;
  // Measure inside native safe-area padding: window dimensions can lag rotation.
  const measured = viewport.rootWidth === width && viewport.rootHeight === height;
  const verticalInset = Math.max(insets.top, insets.bottom);
  const layout = getStandByLayout(
    measured ? viewport.width : Math.max(0, width - insets.left - insets.right),
    measured ? viewport.height : height,
    fontScale, { top: verticalInset, right: 0, bottom: verticalInset, left: 0 });
  // Until the native preference is known, use a static transition.
  const [reduceMotion, setReduceMotion] = useState(true);
  const [panelState, setPanelState] = useState<{ visible: boolean; panel: StandByPanel | null }>({
    visible, panel: null,
  });
  if (panelState.visible !== visible) setPanelState({ visible, panel: null });
  const panel = panelState.visible === visible ? panelState.panel : null;
  const setPanel = useCallback((selected: StandByPanel | null) => {
    setPanelState({ visible, panel: selected });
  }, [visible]);
  const togglePanel = useCallback((selected: StandByPanel) => {
    setPanelState(previous => ({
      visible,
      panel: previous.visible === visible && previous.panel === selected ? null : selected,
    }));
  }, [visible]);
  const coverSource = useMemo(() => (song?.coverUrl ? { uri: song.coverUrl } : undefined), [song?.coverUrl]);
  const [dimOpacity] = useState(() => new Animated.Value(1));
  const dimTargetRef = useRef(1);
  const lastAudibleVolumeRef = useRef(1);
  useEffect(() => {
    const target = visible && shouldDim ? 0.72 : 1;
    if (visible && dimTargetRef.current === target) return;
    dimOpacity.stopAnimation();
    if (!visible || reduceMotion) {
      dimTargetRef.current = target;
      dimOpacity.setValue(target);
      return;
    }
    dimTargetRef.current = target;
    const animation = Animated.timing(dimOpacity, {
      toValue: target, duration: 450, easing: Easing.inOut(Easing.quad),
      useNativeDriver: true, isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [visible, shouldDim, reduceMotion, dimOpacity]);
  const backToControls = useCallback(() => {
    onTouchActivity();
    setPanel(null);
  }, [onTouchActivity, setPanel]);

  const handleHardwareBack = useEffectEvent(() => {
    if (panel !== null) backToControls();
    else onExitStandBy?.();
    return true;
  });
  useEffect(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", handleHardwareBack);
    return () => subscription.remove();
  }, [visible]);

  useEffect(() => {
    let mounted = true;
    let preferenceChanged = false;
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
      preferenceChanged = true;
      if (mounted) setReduceMotion(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted && !preferenceChanged) setReduceMotion(enabled);
    }).catch(() => {});
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  if (!visible) return null;

  const primaryColor = isNightMode ? "#FFF5F6" : "rgba(255, 255, 255, 0.94)";
  const secondaryColor = isNightMode ? "rgba(255, 209, 214, 0.78)" : "rgba(255, 255, 255, 0.68)";
  const timeColor = isNightMode ? "rgba(255, 196, 202, 0.74)" : "rgba(255, 255, 255, 0.56)";
  const selectedColor = isNightMode ? "#FF3B30" : accentColor;
  const runAction = (action: () => void) => {
    onTouchActivity();
    action();
  };
  const imageBlurRadius = Platform.OS === "android" ? 36 : 60;
  const compactControls = layout.compact || layout.controlsWidth < STANDBY_CONTROL_SIZE * 4 + 64;
  const sameOrientationDimensions = (width >= height) === (dimensions.width >= dimensions.height);
  const fullWidth = sameOrientationDimensions ? Math.max(width, dimensions.width) : width;
  const fullHeight = sameOrientationDimensions
    ? Math.max(height, dimensions.height, measured ? viewport.height : height)
    : Math.max(height, measured ? viewport.height : height);
  const { artworkBleedWidth, backdropImageStyle: landscapeBackdropStyle } = getStandByBackdropGeometry(fullWidth, fullHeight);
  const { isLightCover, safeBase, bridgeColors } = getStandByBackdropPalette(backgroundColor, ambientColor ?? accentColor);
  const crimsonPalette = getStandByCrimsonBackdropPalette();
  const backdropImageStyle = layout.showArtwork && landscapeBackdropStyle
    ? landscapeBackdropStyle
    : StyleSheet.absoluteFillObject;
  const rightPaneInset = layout.showArtwork && layout.controlsWidth >= 380 ? styles.rightPaneInset : null;
  const verticalSpacing = { gap: Math.max(10, Math.min(24, Math.round(layout.contentHeight / 22))) };
  const clampedVolume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;

  // Keep transport visible; short or enlarged-text windows scroll the whole pane.
  const scrollAll = layout.contentHeight < 300 || fontScale > 1.4;
  const trackDetails = <StandByTrackDetails song={song} compact={layout.compact} reduceMotion={reduceMotion}
    isNightMode={isNightMode} liked={liked} primaryColor={primaryColor} secondaryColor={secondaryColor}
    selectedColor={selectedColor} runAction={runAction} onToggleLike={onToggleLike}
    onSelectStyle={onSelectStyle} onExitStandBy={onExitStandBy} />;

  const playbackControls = renderStandByPlaybackControls({
    compactControls, runAction, onToggleShuffle, isShuffled, onSkipPrev, onTogglePlay, isPlaying, onSkipNext, onToggleRepeat, repeatMode, primaryColor, secondaryColor, selectedColor,
  });

  const volumeControl = onChangeVolume ? <StandByVolumeControl visible={visible} onChangeVolume={onChangeVolume}
    onTouchActivity={onTouchActivity} runAction={runAction} clampedVolume={clampedVolume}
    lastAudibleVolumeRef={lastAudibleVolumeRef} isNightMode={isNightMode}
    primaryColor={primaryColor} secondaryColor={secondaryColor} /> : null;

  const transport = (
    <View testID="standby-transport" style={[styles.transport, verticalSpacing]}>
      <StandByProgress active={visible} songDuration={song?.duration ?? 0} color={timeColor} isNightMode={isNightMode} onSeek={onSeek} onTouchActivity={onTouchActivity} />

      {layout.controlsWidth < STANDBY_MIN_CONTROLS_WIDTH ? (
        <ScrollView horizontal style={styles.narrowControls} contentContainerStyle={{ width: STANDBY_MIN_CONTROLS_WIDTH }} showsHorizontalScrollIndicator={false} bounces={false}>
          {playbackControls}
        </ScrollView>
      ) : playbackControls}

      {volumeControl}
    </View>
  );

  const actionsBar = (
    <StandByActions
      activePanel={panel}
      isShuffled={isShuffled}
      isNightMode={isNightMode}
      timerLabel={sleepTimerLabel}
      compact={layout.compact}
      primaryColor={primaryColor}
      secondaryColor={secondaryColor}
      onSelectPanel={togglePanel}
      onTouchActivity={onTouchActivity}
    />
  );

  return (
    <View style={[styles.surface, { backgroundColor: isNightMode ? crimsonPalette.safeBase : safeBase }]}>
      <StandByBackdrop visible={visible} isAmbient={isAmbient} song={song} accentColor={accentColor}
        ambientColor={ambientColor} backgroundColor={backgroundColor} reduceMotion={reduceMotion}
        fullWidth={fullWidth} fullHeight={fullHeight} coverSource={coverSource} isNightMode={isNightMode}
        imageBlurRadius={imageBlurRadius} backdropImageStyle={backdropImageStyle} isLightCover={isLightCover}
        crimsonPalette={crimsonPalette} bridgeColors={bridgeColors} showArtwork={layout.showArtwork}
        artworkBleedWidth={artworkBleedWidth} dimOpacity={dimOpacity} />
    <SafeAreaView
      edges={["left", "right"]}
      testID="standby-overlay"
      pointerEvents={visible ? "auto" : "none"}
      accessibilityViewIsModal={visible}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? "yes" : "no-hide-descendants"}
      onAccessibilityEscape={panel === null ? onExitStandBy : backToControls}
      onTouchStart={onTouchActivity}
      style={[styles.safeArea, { backgroundColor: "transparent" }]}
    >
      <Animated.View onLayout={measureViewport} testID="standby-viewport" style={[
        styles.root,
        {
          paddingLeft: layout.paddingLeft,
          paddingRight: layout.paddingRight,
          paddingTop: layout.paddingTop,
          paddingBottom: layout.paddingBottom,
          gap: layout.gap,
          opacity: dimOpacity,
        },
      ]}
    >
      {layout.showArtwork && (
        <View testID="standby-artwork" collapsable={false} style={[styles.artworkColumn, { width: layout.artworkColumnWidth }]}>
          {!song?.coverUrl ? (
            <View style={[styles.artworkFallback, isNightMode && styles.nightArtworkFallback]}>
              <Ionicons name="musical-notes" size={Math.min(layout.artworkColumnWidth, layout.contentHeight) * 0.35} color={secondaryColor} />
            </View>
          ) : null}
        </View>
      )}

      <View testID="standby-content" style={styles.contentSection}>
        {panel === null ? (
          <View style={[styles.playerPane, rightPaneInset]}>
            {scrollAll ? (
              <ScrollView style={styles.panelScroll} contentContainerStyle={[styles.content, verticalSpacing]} showsVerticalScrollIndicator={false} bounces={false}>
                {trackDetails}
                {transport}
                {actionsBar}
              </ScrollView>
            ) : (
              <>
                <ScrollView testID="standby-metadata-scroll" style={styles.metadataScroll} contentContainerStyle={styles.metadataContent} showsVerticalScrollIndicator={false} bounces={false}>
                  {trackDetails}
                </ScrollView>
                <View style={styles.centerTransportWrap}>
                  {transport}
                </View>
                <View style={styles.bottomActionsWrap}>
                  {actionsBar}
                </View>
              </>
            )}
          </View>
        ) : (
          <View style={[styles.detailPane, rightPaneInset]}>
            {trackDetails}
            <View style={styles.sidePanelBody}>
              {visible && song && <StandBySidePanel panel={panel} song={song} queue={queue} queueIndex={queueIndex} primaryColor={primaryColor} secondaryColor={secondaryColor} reduceMotion={reduceMotion} onPlayQueueSong={onPlayQueueSong} onSeek={onSeek} onTouchActivity={onTouchActivity} onBack={backToControls} />}
            </View>
            <View style={styles.bottomActionsWrap}>
              {actionsBar}
            </View>
          </View>
        )}
      </View>
      </Animated.View>
    </SafeAreaView>
    </View>
  );
});


function StandByTrackDetails({
  song, compact, reduceMotion, isNightMode, liked, primaryColor, secondaryColor,
  selectedColor, runAction, onToggleLike, onSelectStyle, onExitStandBy,
}: Pick<StandByOverlayProps, "song" | "liked" | "onToggleLike" | "onSelectStyle" | "onExitStandBy"> & {
  compact: boolean;
  reduceMotion: boolean;
  isNightMode: boolean;
  primaryColor: string;
  secondaryColor: string;
  selectedColor: string;
  runAction: (action: () => void) => void;
}) {
  const hasArtworkBackdrop = Boolean(song?.coverUrl);
  const title = unescapeHtml(song?.title || "No track playing");
  const artist = unescapeHtml(song?.artist || "Unknown Artist");
  const titleStyle = [styles.trackTitle, compact && styles.compactTrackTitle, { color: primaryColor }];
  const artistStyle = [styles.trackArtist, compact && styles.compactTrackArtist, { color: secondaryColor }];
  const pingPongFade = isNightMode ? "rgba(43, 8, 14, 0.96)" : "rgba(20, 24, 34, 0.95)";
  const nextStyle = isNightMode ? "ambient" : "night";
  const styleName = isNightMode ? "Night" : "Ambient";
  return (
    <View style={styles.headerBlock}>
      <View testID="standby-track-info" style={styles.trackInfo}>
        <View style={styles.trackText} accessible accessibilityLabel={`${title}, ${artist}`}>
          <PingPongScroll
            text={title}
            style={titleStyle}
            velocity={14}
            paused={reduceMotion}
            showFade={!hasArtworkBackdrop}
            fadeColor={pingPongFade}
            fadeWidth={compact ? 14 : 18}
            startDelay={1500}
            endDelay={1200}
          />
          <PingPongScroll
            text={artist}
            style={artistStyle}
            velocity={11}
            paused={reduceMotion}
            showFade={!hasArtworkBackdrop}
            fadeColor={pingPongFade}
            fadeWidth={compact ? 14 : 18}
            startDelay={2000}
            endDelay={1200}
          />
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => runAction(onToggleLike)}
            style={styles.headerButton}
            accessibilityRole="button"
            accessibilityLabel={liked ? "Remove from liked songs" : "Save to liked songs"}
            accessibilityState={{ selected: liked }}
          >
            <Ionicons name={liked ? "heart" : "heart-outline"} size={19} color={liked ? selectedColor : primaryColor} />
          </Pressable>
          <Pressable
            onPress={() => runAction(() => onSelectStyle(nextStyle))}
            style={[styles.headerButton, isNightMode && styles.nightHeaderButton]}
            accessibilityRole="button"
            accessibilityLabel={`StandBy style: ${styleName}`}
            accessibilityHint={`Switch to ${isNightMode ? "Ambient" : "Night"}`}
            accessibilityValue={{ text: styleName }}
          >
            <Ionicons name={isNightMode ? "flame" : "color-palette-outline"} size={19} color={isNightMode ? selectedColor : primaryColor} />
          </Pressable>
          {onExitStandBy && (
            <Pressable
              onPress={() => runAction(onExitStandBy)}
              style={styles.headerButton}
              accessibilityRole="button"
              accessibilityLabel="Close StandBy"
            >
              <Ionicons name="close" size={20} color={primaryColor} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}


function StandByVolumeControl({
  visible, onChangeVolume, onTouchActivity, runAction, clampedVolume,
  lastAudibleVolumeRef, isNightMode, primaryColor, secondaryColor,
}: Pick<StandByOverlayProps, "visible" | "onTouchActivity"> & {
  onChangeVolume: NonNullable<StandByOverlayProps["onChangeVolume"]>;
  runAction: (action: () => void) => void;
  clampedVolume: number;
  lastAudibleVolumeRef: React.RefObject<number>;
  isNightMode: boolean;
  primaryColor: string;
  secondaryColor: string;
}) {
  return (
    <View testID="standby-volume" style={styles.volumeRow}>
      <Pressable
        onPress={() => runAction(() => {
          if (clampedVolume > 0.02) {
            lastAudibleVolumeRef.current = clampedVolume;
            onChangeVolume(0);
          } else {
            onChangeVolume(lastAudibleVolumeRef.current);
          }
        })}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={clampedVolume <= 0.02 ? "Unmute" : "Mute"}
      >
        <Ionicons
          name={clampedVolume <= 0.02 ? "volume-mute" : "volume-low"}
          size={15}
          color={isNightMode ? primaryColor : "rgba(255, 255, 255, 0.88)"}
        />
      </Pressable>
      <View style={styles.volumeSliderWrap}>
        <PlayerSlider
          onDarkBackground
          capsuleOnly
          fillColor={isNightMode ? "#FF3B30" : undefined}
          trackColor={isNightMode ? "rgba(255, 92, 92, 0.28)" : undefined}
          value={clampedVolume}
          minimumValue={0}
          maximumValue={1}
          disabled={!visible}
          onSlidingStart={onTouchActivity}
          onValueChange={(next) => {
            onTouchActivity();
            onChangeVolume(Math.max(0, Math.min(1, next)));
          }}
          onSlidingComplete={(next) => {
            onTouchActivity();
            onChangeVolume(Math.max(0, Math.min(1, next)));
          }}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Volume"
        />
      </View>
      <Ionicons name="volume-high" size={17} color={isNightMode ? secondaryColor : "rgba(255, 255, 255, 0.80)"} />
    </View>
  );
}

function StandByBackdrop({
  visible, isAmbient, song, accentColor, ambientColor, backgroundColor, reduceMotion,
  fullWidth, fullHeight, coverSource, isNightMode, imageBlurRadius, backdropImageStyle,
  isLightCover, crimsonPalette, bridgeColors, showArtwork, artworkBleedWidth, dimOpacity,
}: Pick<StandByOverlayProps, "visible" | "song" | "ambientColor"> & {
  accentColor: string;
  backgroundColor: string;
  isAmbient: boolean;
  reduceMotion: boolean;
  fullWidth: number;
  fullHeight: number;
  coverSource: { uri: string } | undefined;
  isNightMode: boolean;
  imageBlurRadius: number;
  backdropImageStyle: React.ComponentProps<typeof Image>["style"];
  isLightCover: boolean;
  crimsonPalette: ReturnType<typeof getStandByCrimsonBackdropPalette>;
  bridgeColors: ReturnType<typeof getStandByBackdropPalette>["bridgeColors"];
  showArtwork: boolean;
  artworkBleedWidth: number;
  dimOpacity: Animated.Value;
}) {
  return (
    <>
      {visible && isAmbient && song && <StandByAmbientBackdrop key={song.id} song={song} accentColor={ambientColor ?? accentColor} backgroundColor={backgroundColor} reduceMotion={reduceMotion} width={fullWidth} height={fullHeight} />}
      {visible && !isAmbient && coverSource && (
        <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFillObject}>
          <Image
            source={coverSource}
            contentFit="cover"
            blurRadius={imageBlurRadius}
            transition={0}
            style={backdropImageStyle}
          />
          <BlurView
            intensity={isNightMode || isLightCover ? 22 : 16}
            tint={isNightMode || isLightCover ? "systemUltraThinMaterialDark" : "default"}
            style={StyleSheet.absoluteFillObject}
          />
          <LinearGradient
            colors={isNightMode ? crimsonPalette.bridgeColors : bridgeColors}
            locations={isNightMode ? [0.24, 0.44, 0.62, 1] : [0.30, 0.48, 0.64, 1]}
            start={{ x: 0, y: 0.25 }}
            end={{ x: 1, y: 0.85 }}
            style={StyleSheet.absoluteFillObject}
          />
        </View>
      )}
      {showArtwork && coverSource && artworkBleedWidth > 0 && fullHeight > 0 && (
        <Animated.View
          pointerEvents="none"
          accessible={false}
          style={[styles.fullBleedArtwork, { width: artworkBleedWidth, height: fullHeight, opacity: dimOpacity }]}
        >
          <Svg width={artworkBleedWidth} height={fullHeight}>
            <Defs>
              <SvgLinearGradient
                id="standbyArtFade"
                x1="0"
                y1="0"
                x2={String(artworkBleedWidth)}
                y2="0"
                gradientUnits="userSpaceOnUse"
              >
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity={1} />
                <Stop offset={isNightMode ? "0.54" : "0.56"} stopColor="#FFFFFF" stopOpacity={1} />
                <Stop offset={isNightMode ? "0.65" : "0.66"} stopColor="#FFFFFF" stopOpacity={0.86} />
                <Stop offset="0.76" stopColor="#FFFFFF" stopOpacity={0.58} />
                <Stop offset="0.86" stopColor="#FFFFFF" stopOpacity={0.28} />
                <Stop offset="0.94" stopColor="#FFFFFF" stopOpacity={0.09} />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
              </SvgLinearGradient>
              <Mask
                id="standbyArtMask"
                maskUnits="userSpaceOnUse"
                maskContentUnits="userSpaceOnUse"
                maskType="alpha"
                x="0"
                y="0"
                width={artworkBleedWidth}
                height={fullHeight}
              >
                <Rect x="0" y="0" width={artworkBleedWidth} height={fullHeight} fill="url(#standbyArtFade)" />
              </Mask>
            </Defs>
            <SvgImage
              href={coverSource}
              x="0"
              y="0"
              width={artworkBleedWidth}
              height={fullHeight}
              opacity={1}
              preserveAspectRatio="xMidYMid slice"
              mask="url(#standbyArtMask)"
            />
          </Svg>
        </Animated.View>
      )}
      {visible && isNightMode && (
        <LinearGradient
          pointerEvents="none"
          colors={crimsonPalette.glazeColors}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFillObject}
        />
      )}
    </>
  );
}

function renderStandByPlaybackControls({
  compactControls, runAction, onToggleShuffle, isShuffled, onSkipPrev, onTogglePlay, isPlaying, onSkipNext, onToggleRepeat, repeatMode, primaryColor, secondaryColor, selectedColor,
}:
  Pick<StandByOverlayProps, "onToggleShuffle" | "isShuffled" | "onSkipPrev" | "onTogglePlay" | "isPlaying" | "onSkipNext" | "onToggleRepeat" | "repeatMode"> & {
    compactControls: boolean; runAction: (action: () => void) => void; primaryColor: string; secondaryColor: string; selectedColor: string;
  }) {
  const controlButtonStyle = [styles.controlButton, compactControls && styles.compactControl];
  return (
    <View testID="standby-playback-controls" style={styles.controls}>
      <Pressable
        onPress={() => runAction(onToggleShuffle)}
        style={[...controlButtonStyle, styles.flexControl]}
        accessibilityRole="button"
        accessibilityLabel="Shuffle"
        accessibilityState={{ selected: isShuffled }}
      >
        <MaterialCommunityIcons name="shuffle-variant" size={compactControls ? 18 : 20} color={isShuffled ? selectedColor : secondaryColor} />
      </Pressable>
      <Pressable onPress={() => runAction(onSkipPrev)} style={[...controlButtonStyle, styles.flexControl]} accessibilityRole="button" accessibilityLabel="Previous track">
        <Ionicons name="play-back" size={compactControls ? 28 : 32} color={primaryColor} />
      </Pressable>
      <View style={[styles.playSlot, compactControls && styles.compactPlaySlot]}>
        <Pressable
          onPress={() => runAction(onTogglePlay)}
          style={({ pressed }) => [styles.playButton, compactControls && styles.compactPlayButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? "Pause" : "Play"}
        >
          <Ionicons name={isPlaying ? "pause" : "play"} size={compactControls ? 38 : 44} color={primaryColor} />
        </Pressable>
      </View>
      <Pressable onPress={() => runAction(onSkipNext)} style={[...controlButtonStyle, styles.flexControl]} accessibilityRole="button" accessibilityLabel="Next track">
        <Ionicons name="play-forward" size={compactControls ? 28 : 32} color={primaryColor} />
      </Pressable>
      <Pressable
        onPress={() => runAction(onToggleRepeat)}
        style={[...controlButtonStyle, styles.flexControl]}
        accessibilityRole="button"
        accessibilityLabel={`Repeat: ${repeatMode}`}
        accessibilityState={{ selected: repeatMode !== "off" }}
      >
        <MaterialCommunityIcons name={repeatMode === "one" ? "repeat-once" : "repeat"} size={compactControls ? 18 : 20} color={repeatMode !== "off" ? selectedColor : secondaryColor} />
      </Pressable>
    </View>
  );
}

const subscribeInactive = () => () => {};

/** Playback ticks update only the slider and timestamps, never artwork. */
const StandByProgress = memo(function StandByProgress({ active, songDuration, color, isNightMode, onSeek, onTouchActivity }: {
  active: boolean;
  songDuration: number;
  color: string;
  isNightMode?: boolean;
  onSeek: (ratio: number) => void;
  onTouchActivity: () => void;
}) {
  const foreground = useAppIsActive();
  const { positionMillis, duration } = useSyncExternalStore(
    active && foreground ? subscribePlaybackProgress : subscribeInactive,
    getPlaybackProgressSnapshot,
    getPlaybackProgressSnapshot
  );
  const durationSeconds = Number.isFinite(duration) && duration > 0 ? duration / 1000 : Number.isFinite(songDuration) && songDuration > 0 ? songDuration : 0;
  const positionSeconds = Number.isFinite(positionMillis) ? Math.max(0, positionMillis / 1000) : 0;
  const value = durationSeconds > 0 ? Math.min(positionSeconds, durationSeconds) : positionSeconds;
  const handleSeek = useCallback((seconds: number) => {
    if (!active || !foreground) return;
    onTouchActivity();
    if (durationSeconds > 0 && Number.isFinite(seconds)) onSeek(Math.max(0, Math.min(1, seconds / durationSeconds)));
  }, [active, durationSeconds, foreground, onSeek, onTouchActivity]);

  return (
    <View testID="standby-progress" style={styles.progress}>
      <PlayerSlider
        onDarkBackground
        capsuleOnly
        fillColor={isNightMode ? "#FF3B30" : undefined}
        trackColor={isNightMode ? "rgba(255, 92, 92, 0.28)" : undefined}
        value={durationSeconds > 0 ? value : 0}
        minimumValue={0}
        maximumValue={durationSeconds || 1}
        disabled={!active || !foreground || durationSeconds <= 0}
        onSlidingStart={onTouchActivity}
        onValueChange={onTouchActivity}
        onSlidingComplete={handleSeek}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Playback position"
        accessibilityValue={durationSeconds > 0 ? { min: 0, max: durationSeconds, now: value, text: `${formatDuration(Math.floor(value))} of ${formatDuration(Math.floor(durationSeconds))}` } : { text: "Duration unavailable" }}
      />
      <View style={styles.timeRow}>
        <Text pointerEvents="none" style={[styles.timeText, { color }]}>{formatDuration(Math.floor(value))}</Text>
        <PlaybackInfo compact color={color} />
        <Text pointerEvents="none" style={[styles.timeText, { color }]}>{durationSeconds > 0 ? `-${formatDuration(Math.ceil(Math.max(0, durationSeconds - value)))}` : "--:--"}</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  surface: { ...StyleSheet.absoluteFillObject, overflow: "hidden", zIndex: 9999 },
  safeArea: { flex: 1, backgroundColor: "transparent" },
  root: { flex: 1, flexDirection: "row", alignItems: "stretch", overflow: "hidden" },
  fullBleedArtwork: { position: "absolute", top: 0, bottom: 0, left: 0, overflow: "hidden" },
  artworkColumn: { alignItems: "center", justifyContent: "center" },
  artworkFallback: { flex: 1, width: "100%", alignItems: "center", justifyContent: "center", borderRadius: 20, backgroundColor: "rgba(24, 26, 32, 0.72)" },
  nightArtworkFallback: { backgroundColor: "rgba(180, 24, 42, 0.18)" },
  contentSection: { flex: 1, minWidth: 0, overflow: "hidden" },
  rightPaneInset: { paddingLeft: 24, paddingRight: 16 },
  playerPane: { flex: 1, minHeight: 0, justifyContent: "space-between", gap: 8 },
  centerTransportWrap: { flex: 1, justifyContent: "center" },
  bottomActionsWrap: { flexShrink: 0, paddingHorizontal: 8, paddingBottom: 2 },
  panelScroll: { flex: 1, minHeight: 0 },
  metadataScroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  metadataContent: { flexGrow: 0 },
  headerBlock: { gap: 8 },
  transport: { flexShrink: 0, gap: 10 },
  content: { flexGrow: 1, justifyContent: "space-between", gap: 10 },
  detailPane: { flex: 1, minHeight: 0, justifyContent: "space-between", gap: 8 },
  sidePanelBody: { flex: 1, minHeight: 0, paddingHorizontal: 8 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  headerButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: "transparent", alignItems: "center", justifyContent: "center" },
  nightHeaderButton: { backgroundColor: "rgba(255, 59, 48, 0.22)" },
  trackInfo: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 8, paddingTop: 4 },
  trackText: { flex: 1, minWidth: 0, justifyContent: "center" },
  trackTitle: { fontSize: 20, lineHeight: 26, fontFamily: "Inter_700Bold", letterSpacing: -0.3 },
  compactTrackTitle: { fontSize: 18, lineHeight: 23 },
  trackArtist: { fontSize: 17, lineHeight: 22, fontFamily: "Inter_400Regular", marginTop: 1 },
  compactTrackArtist: { fontSize: 15, lineHeight: 19, marginTop: 1 },
  progress: { paddingHorizontal: 8 },
  timeRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: -12 },
  timeText: { fontSize: 12, lineHeight: 15, fontFamily: "Inter_500Medium", fontVariant: ["tabular-nums"] },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  controlButton: { width: 68, height: 61, alignItems: "center", justifyContent: "center" },
  compactControl: { height: 48 },
  flexControl: { flex: 1, minWidth: 42 },
  playSlot: { flex: 1, minWidth: 66, height: 66, alignItems: "center", justifyContent: "center" },
  compactPlaySlot: { minWidth: 56, height: 52 },
  narrowControls: { flexGrow: 0, flexShrink: 0 },
  playButton: { width: 66, height: 66, alignItems: "center", justifyContent: "center" },
  compactPlayButton: { width: 56, height: 52 },
  volumeRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 8 },
  volumeSliderWrap: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.72 },
});

import { useAppColors } from "@/contexts/AppearanceContext";
import {
  blendHexColors,
  colorWithAlpha,
  createChillLightAmbientColor,
  normalizeHexColor,
  resolveLightAmbientPalette,
  rgbToHsl,
} from "@/lib/colorMath";
import type { YouTubeVideoQualityPreference } from "@/lib/storage";
import {
  ARTWORK_AMBIENT_TRANSITION_DURATION_MS,
  type ArtworkPalette,
} from "@/lib/colorExtractor";
import * as Animated from "@/lib/nativeAnimated";
import type { Song } from "@/lib/musicData";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet } from "react-native";
import { useStyles } from "../styles/playerScreenStyles";
import { BackgroundYoutubeVideo } from "./BackgroundYoutubeVideo";

type PlayerAmbientGradientStops = readonly [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
];

const PLAYER_AMBIENT_GRADIENT_LOCATIONS = [
  0, 0.12, 0.26, 0.42, 0.58, 0.74, 1,
] as const;

const TOP_VIDEO_SCRIM_LOCATIONS = [0, 0.18, 0.36, 0.56, 0.78, 1] as const;
const TOP_VIDEO_SCRIM_COLORS = [
  "rgba(0,0,0,0.16)",
  "rgba(0,0,0,0.09)",
  "rgba(0,0,0,0.04)",
  "rgba(0,0,0,0.015)",
  "rgba(0,0,0,0.004)",
  "rgba(0,0,0,0)",
] as const;

const DARK_AMBIENT_WEIGHTS = [1, 0.88, 0.68, 0.44, 0.22, 0.07, 0] as const;

const BOTTOM_VIDEO_SCRIM_LOCATIONS = [0, 0.14, 0.28, 0.44, 0.60, 0.75, 0.88, 1] as const;
const BOTTOM_TAIL_GRADIENT_LOCATIONS = [0, 0.16, 0.34, 0.54, 0.72, 0.88, 1] as const;

const AMBIENT_OVERFLOW_TAIL_PX = 48;
const VIDEO_FRAME_HEIGHT_RATIO = 0.755;
const VIDEO_LETTERBOX_CROP_RATIO = 0.175;
const VIDEO_BOTTOM_SCRIM_HEIGHT_RATIO = 0.45;

function buildBottomVideoScrimColors(endColor: string) {
  return [
    colorWithAlpha(endColor, 0),
    colorWithAlpha(endColor, 0.02),
    colorWithAlpha(endColor, 0.07),
    colorWithAlpha(endColor, 0.16),
    colorWithAlpha(endColor, 0.32),
    colorWithAlpha(endColor, 0.54),
    colorWithAlpha(endColor, 0.80),
    endColor,
  ] as const;
}

function resolveDarkAmbientTopColor(palette: ArtworkPalette): string {
  const base = normalizeHexColor(palette.background) ?? "#0E1016";
  const accent = normalizeHexColor(palette.accent);
  if (!accent) return base;
  const { s } = rgbToHsl(
    parseInt(accent.slice(1, 3), 16),
    parseInt(accent.slice(3, 5), 16),
    parseInt(accent.slice(5, 7), 16)
  );
  if (s < 0.12) return base;
  return blendHexColors(base, accent, 0.2);
}

function getPlayerGradient(
  background: string,
  palette: ArtworkPalette,
  darkMode: boolean
): PlayerAmbientGradientStops {
  if (darkMode) {
    // Opaque single-hue stops avoid Android rgba alpha-jump banding and black breaks at the top.
    const topColor = resolveDarkAmbientTopColor(palette);
    return DARK_AMBIENT_WEIGHTS.map((weight) =>
      weight === 0 ? "#000000" : blendHexColors("#000000", topColor, weight)
    ) as unknown as PlayerAmbientGradientStops;
  }
  const lightAmbient = resolveLightAmbientPalette(palette, background);
  return [
    blendHexColors(background, lightAmbient.primaryTint, 0.16),
    createChillLightAmbientColor(lightAmbient.primaryTint, background, {
      chromaMix: 0.27,
      tintLightness: 0.55,
    }),
    createChillLightAmbientColor(lightAmbient.primaryTint, background, {
      chromaMix: 0.30,
      tintLightness: 0.54,
    }),
    createChillLightAmbientColor(lightAmbient.secondaryTint, background, {
      chromaMix: 0.23,
      tintLightness: 0.56,
    }),
    createChillLightAmbientColor(lightAmbient.primaryTint, background, {
      chromaMix: 0.16,
      tintLightness: 0.58,
    }),
    createChillLightAmbientColor(lightAmbient.secondaryTint, background, {
      chromaMix: 0.08,
      tintLightness: 0.60,
    }),
    background,
  ];
}

export interface PlayerAmbientBackdropProps {
  shouldRender: boolean;
  freezeColors?: boolean;
  screenHeight: number;
  isLowEnd: boolean;
  quality: YouTubeVideoQualityPreference;
  backgroundVideoId: string | null;
  isScreenFocused: boolean;
  fullscreenLyricsVisible: boolean;
  initialOffsetMs: number;
  trackScrollX: Animated.Value;
  activeQueueIndex: number;
  trackPageWidth: number;
  artworkPalette: ArtworkPalette;
  screenSong: Song;
  videoVisible?: boolean;
  progressLineY?: number;
  onVideoFirstFrame: () => void;
  onVideoUnavailable?: () => void;
};

export const PlayerAmbientBackdrop = React.memo(function PlayerAmbientBackdrop({
  shouldRender,
  freezeColors = false,
  screenHeight,
  isLowEnd,
  quality,
  backgroundVideoId,
  isScreenFocused,
  fullscreenLyricsVisible,
  initialOffsetMs,
  trackScrollX,
  activeQueueIndex,
  trackPageWidth,
  artworkPalette,
  screenSong,
  videoVisible = false,
  progressLineY,
  onVideoFirstFrame,
  onVideoUnavailable,
}: PlayerAmbientBackdropProps) {
  const { background, darkMode } = useAppColors();
  const styles = useStyles();
  const videoBoxH = Math.max(
    320,
    Math.round(progressLineY ?? screenHeight * VIDEO_FRAME_HEIGHT_RATIO)
  );
  const videoCropVertical = Math.round(videoBoxH * VIDEO_LETTERBOX_CROP_RATIO);
  const ambientH = screenHeight + AMBIENT_OVERFLOW_TAIL_PX;
  const bottomTailH = Math.max(200, ambientH - videoBoxH + 2);
  const bottomScrimH = Math.round(videoBoxH * VIDEO_BOTTOM_SCRIM_HEIGHT_RATIO);
  const videoEndColor = useMemo(
    () => blendHexColors("#000000", artworkPalette.background, 0.22),
    [artworkPalette.background]
  );
  const swipeBackingColor = useMemo(
    () => blendHexColors("#000000", artworkPalette.background, 0.65),
    [artworkPalette.background]
  );
  const videoBottomScrimColors = useMemo(
    () => buildBottomVideoScrimColors(videoEndColor),
    [videoEndColor]
  );
  const bottomTailColors = useMemo(
    () =>
      [
        videoEndColor,
        blendHexColors("#000000", artworkPalette.background, 0.15),
        blendHexColors("#000000", artworkPalette.background, 0.08),
        blendHexColors("#000000", artworkPalette.background, 0.03),
        blendHexColors("#000000", artworkPalette.background, 0.01),
        "#000000",
        "#000000",
      ] as const,
    [artworkPalette.background, videoEndColor]
  );
  const hasBackground = shouldRender && Boolean(backgroundVideoId || screenSong?.id);
  const gradientStops = useMemo(() => getPlayerGradient(background, artworkPalette, darkMode),
    [artworkPalette, background, darkMode]);
  const [stopsA, setStopsA] = useState(gradientStops);
  const [stopsB, setStopsB] = useState<PlayerAmbientGradientStops | null>(null);
  const activeStopsRef = useRef(gradientStops);
  const [opacityA] = useState(() => new Animated.Value(1));
  const [opacityB] = useState(() => new Animated.Value(0));
  const scrimOpacity = useMemo(() => new Animated.Value(0), []);
  const didInitScrimRef = useRef(false);
  const activeLayerRef = useRef<0 | 1>(0);

  useEffect(() => {
    if (!didInitScrimRef.current) {
      didInitScrimRef.current = true;
      scrimOpacity.setValue(videoVisible ? 1 : 0);
      return;
    }
    scrimOpacity.stopAnimation();
    const scrimTransition = Animated.parallel([
      Animated.timing(scrimOpacity, {
        toValue: videoVisible ? 1 : 0,
        duration: videoVisible ? 420 : 240,
        useNativeDriver: true,
        isInteraction: false,
      }),
    ]);
    scrimTransition.start();
    return () => scrimTransition.stop();
  }, [scrimOpacity, videoVisible]);

  useEffect(() => {
    if (freezeColors || gradientStops.join("|") === activeStopsRef.current.join("|")) return;

    const nextLayer = activeLayerRef.current === 0 ? 1 : 0;
    const fadeOut = nextLayer === 0 ? opacityB : opacityA;
    const fadeIn = nextLayer === 0 ? opacityA : opacityB;
    if (nextLayer === 0) setStopsA(gradientStops);
    else setStopsB(gradientStops);
    activeStopsRef.current = gradientStops;

    fadeOut.stopAnimation();
    fadeIn.stopAnimation();
    fadeIn.setValue(0);
    activeLayerRef.current = nextLayer;
    const transition = Animated.parallel([
      Animated.timing(fadeIn, {
        toValue: 1,
        duration: ARTWORK_AMBIENT_TRANSITION_DURATION_MS,
        useNativeDriver: true,
        isInteraction: false,
      }),
      Animated.timing(fadeOut, {
        toValue: 0,
        duration: ARTWORK_AMBIENT_TRANSITION_DURATION_MS,
        useNativeDriver: true,
        isInteraction: false,
      }),
    ]);
    transition.start();
    return () => transition.stop();
  }, [freezeColors, gradientStops, opacityA, opacityB]);

  const containerStyle = useMemo(
    () => (hasBackground ? [styles.backgroundYoutubeContainer, { height: ambientH }] : undefined),
    [hasBackground, ambientH, styles.backgroundYoutubeContainer]
  );
  const swipeVideoOpacity = useMemo(
    () =>
      trackScrollX.interpolate({
        inputRange: [
          (activeQueueIndex - 1) * trackPageWidth,
          activeQueueIndex * trackPageWidth,
          (activeQueueIndex + 1) * trackPageWidth,
        ],
        outputRange: [0, 1, 0],
        extrapolate: "clamp",
      }),
    [activeQueueIndex, trackPageWidth, trackScrollX]
  );
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[styles.ambientColorContainer, { height: ambientH }]}
      >
        <Animated.View style={[StyleSheet.absoluteFillObject, { opacity: opacityA }]}>
          <LinearGradient
            colors={stopsA}
            locations={PLAYER_AMBIENT_GRADIENT_LOCATIONS}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFillObject}
          />
        </Animated.View>
        {stopsB && <Animated.View style={[StyleSheet.absoluteFillObject, { opacity: opacityB }]}>
          <LinearGradient
            colors={stopsB}
            locations={PLAYER_AMBIENT_GRADIENT_LOCATIONS}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFillObject}
          />
        </Animated.View>}
      </Animated.View>
      {hasBackground ? (
        <Animated.View pointerEvents="none" style={containerStyle}>
          <Animated.View
            pointerEvents="none"
            style={{ position: "absolute", left: 0, right: 0, top: 0, height: videoBoxH, overflow: "hidden" }}
          >
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFillObject,
                {
                  backgroundColor: swipeBackingColor,
                  opacity: scrimOpacity,
                },
              ]}
            />
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFillObject, { opacity: swipeVideoOpacity }]}
            >
              <BackgroundYoutubeVideo
                key={`bg-video-${backgroundVideoId || screenSong.id}`}
                videoId={backgroundVideoId || ""}
                active={isScreenFocused && !fullscreenLyricsVisible}
                initialOffsetMs={initialOffsetMs}
                isLowEnd={isLowEnd}
                quality={quality}
                song={screenSong}
                cropVertical={videoCropVertical}
                onFirstFrame={onVideoFirstFrame}
                onVideoUnavailable={onVideoUnavailable}
              />
            </Animated.View>
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { opacity: scrimOpacity }]}>
              <LinearGradient
                colors={TOP_VIDEO_SCRIM_COLORS}
                locations={TOP_VIDEO_SCRIM_LOCATIONS}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={{ position: "absolute", left: 0, right: 0, top: 0, height: 180 }}
              />
              <LinearGradient
                colors={videoBottomScrimColors}
                locations={BOTTOM_VIDEO_SCRIM_LOCATIONS}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={{ position: "absolute", left: 0, right: 0, bottom: -1, height: bottomScrimH }}
              />
            </Animated.View>
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: videoBoxH - 2,
              height: bottomTailH,
              opacity: scrimOpacity,
            }}
          >
            <LinearGradient
              colors={bottomTailColors}
              locations={BOTTOM_TAIL_GRADIENT_LOCATIONS}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFillObject}
            />
          </Animated.View>
        </Animated.View>
      ) : null}
    </>
  );
});

PlayerAmbientBackdrop.displayName = "PlayerAmbientBackdrop";

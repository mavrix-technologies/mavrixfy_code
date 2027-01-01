import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import {
  blendHexColors,
  createChillLightAmbientColor,
  resolveLightAmbientPalette,
} from "@/lib/colorMath";
import {
  ARTWORK_AMBIENT_GRADIENT_LOCATIONS,
  ARTWORK_AMBIENT_TRANSITION_DURATION_MS,
  colorWithAlpha,
  extractArtworkColors,
  getArtworkAmbientGradientStops,
  type ArtworkAmbientGradientStops,
} from "@/lib/colorExtractor";
import { resolveFestivalModePalette } from "@/services/festivalPresets";
import { type FestivalThemeConfig } from "@/services/festivalThemeService";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  Easing,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import { usePlaybackNowPlaying } from "@/services/audio/PlaybackEngine";
import { AI_FLOW_DARK_COLORS, AI_FLOW_LIGHT_COLORS } from "../constants/aiFlowColors";

const useDefaultGradientColors = createThemedStyles(({ background }): ArtworkAmbientGradientStops => [
  background, background, background, background,
]);

const useRefreshColors = createThemedStyles(({ background, darkMode }) => {
  const palette = darkMode ? AI_FLOW_DARK_COLORS : AI_FLOW_LIGHT_COLORS;
  return {
    opening: [
      blendHexColors(background, palette[1], darkMode ? 0.78 : 0.97),
      blendHexColors(background, palette[2], darkMode ? 0.62 : 0.94),
      blendHexColors(background, palette[3], darkMode ? 0.56 : 0.88),
      blendHexColors(background, palette[4], darkMode ? 0.47 : 0.73),
    ] as const,
    closing: [
      blendHexColors(background, palette[2], darkMode ? 0.50 : 0.86),
      blendHexColors(background, palette[1], darkMode ? 0.60 : 0.91),
      blendHexColors(background, palette[3], darkMode ? 0.79 : 0.98),
      blendHexColors(background, palette[4], darkMode ? 0.65 : 0.90),
    ] as const,
  };
});

const GRADIENT_START = { x: 0.5, y: 0 } as const;
const GRADIENT_END = { x: 0.5, y: 1 } as const;
const HOME_GRADIENT_START = { x: 0.15, y: 0 } as const;
const HOME_GRADIENT_END = { x: 0.85, y: 1 } as const;
const TRANSITION_EASING = Easing.bezier(0.25, 0.1, 0.25, 1);

let gCachedCoverUrl: string | null = null;
let gCachedColorStops: ArtworkAmbientGradientStops | undefined;
let gCachedBackground: string | undefined;

interface HomeAmbientBackdropProps {
  themeConfig?: FestivalThemeConfig;
  scrollY?: number | SharedValue<number>;
  homeRefreshRevision?: number;
  homeRefreshProgress?: SharedValue<number>;
  homeRefreshActivity?: SharedValue<number>;
  refreshing?: boolean;
}

export const HomeAmbientBackdrop = React.memo(function HomeAmbientBackdrop({
  themeConfig,
  scrollY = 0,
  homeRefreshRevision,
  homeRefreshProgress,
  homeRefreshActivity,
  refreshing = false,
}: HomeAmbientBackdropProps) {
  const { background, darkMode } = useAppColors();
  const defaultGradient = useDefaultGradientColors();
  const refreshColors = useRefreshColors();
  const reduceMotion = useReducedMotion();
  const { currentSong } = usePlaybackNowPlaying();
  const isFestivalMode = themeConfig?.enabled === true;
  const coverUrl = currentSong?.coverUrl || null;
  const cachedStops = coverUrl && coverUrl === gCachedCoverUrl && background === gCachedBackground
    ? gCachedColorStops
    : undefined;

  const [colorsA, setColorsA] = useState<ArtworkAmbientGradientStops>(cachedStops ?? defaultGradient);
  const [colorsB, setColorsB] = useState<ArtworkAmbientGradientStops>(defaultGradient);

  const activeLayerRef = useRef<0 | 1>(0);
  const appliedPalette = useRef({ coverUrl: cachedStops ? coverUrl : null, background });
  const opacityA = useSharedValue(1);
  const opacityB = useSharedValue(0);
  const idleProgress = useSharedValue(1);
  const refreshProgress = homeRefreshProgress ?? idleProgress;
  const lastRefreshRevision = useRef(homeRefreshRevision);

  const animatedStyleA = useAnimatedStyle(() => ({
    opacity: opacityA.value,
  }));

  const animatedStyleB = useAnimatedStyle(() => ({
    opacity: opacityB.value,
  }));

  const scrollTranslateStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.max(0, typeof scrollY === "number" ? scrollY : scrollY.value) }],
  }));
  const openingStyle = useAnimatedStyle(() => ({
    opacity: refreshing
      ? interpolate(homeRefreshActivity?.value ?? 0, [0, 0.5, 1], [0.44, 0.19, 0.44])
      : interpolate(refreshProgress.value, [0, 0.21, 0.49, 1], [0.32, 0.91, 0.67, 0]),
  }));
  const closingStyle = useAnimatedStyle(() => ({
    opacity: reduceMotion ? 0 : refreshing
      ? interpolate(homeRefreshActivity?.value ?? 0, [0, 0.5, 1], [0.06, 0.45, 0.06])
      : interpolate(refreshProgress.value, [0, 0.27, 0.56, 1], [0, 0, 0.79, 0]),
  }));

  useEffect(() => {
    if (homeRefreshRevision === lastRefreshRevision.current) return;
    lastRefreshRevision.current = homeRefreshRevision;
    if (!homeRefreshRevision) return;
    refreshProgress.value = 0;
    refreshProgress.value = withTiming(1, {
      duration: reduceMotion ? 700 : 1450,
      easing: Easing.linear,
      reduceMotion: ReduceMotion.Never,
    });
  }, [homeRefreshRevision, reduceMotion, refreshProgress]);

  useEffect(() => {
    const displayed = appliedPalette.current;
    if (isFestivalMode || (displayed.coverUrl === coverUrl && displayed.background === background)) return;

    const transition = (stops: ArtworkAmbientGradientStops) => {
      const nextLayer = activeLayerRef.current === 0 ? 1 : 0;
      const timing = { duration: ARTWORK_AMBIENT_TRANSITION_DURATION_MS, easing: TRANSITION_EASING };
      if (nextLayer === 0) setColorsA(stops);
      else setColorsB(stops);
      opacityA.value = withTiming(nextLayer === 0 ? 1 : 0, timing);
      opacityB.value = withTiming(nextLayer === 1 ? 1 : 0, timing);
      activeLayerRef.current = nextLayer;
      appliedPalette.current = { coverUrl, background };
    };

    if (!coverUrl) {
      transition(defaultGradient);
      return;
    }

    let isMounted = true;
    extractArtworkColors(coverUrl).then((palette) => {
      if (!isMounted) return;

      const tint = palette.rawDominant ?? palette.accent;
      let newStops: ArtworkAmbientGradientStops;
      if (darkMode) {
        newStops = getArtworkAmbientGradientStops(tint, palette.background, background);
      } else {
        const lightAmbient = resolveLightAmbientPalette(palette, background);
        newStops = [
          blendHexColors(background, lightAmbient.primaryTint, 0.14),
          lightAmbient.screenTint,
          createChillLightAmbientColor(lightAmbient.secondaryTint, background, {
            chromaMix: 0.12,
            tintLightness: 0.58,
          }),
          background,
        ];
      }
      gCachedCoverUrl = coverUrl;
      gCachedColorStops = newStops;
      gCachedBackground = background;

      transition(newStops);
    });

    return () => {
      isMounted = false;
    };
  }, [coverUrl, isFestivalMode, opacityA, opacityB, background, darkMode, defaultGradient]);

  const festiveAccent = themeConfig?.themeAccentColor || "#014D52";
  const festivalPalette = isFestivalMode
    ? resolveFestivalModePalette(themeConfig?.preset, darkMode, festiveAccent)
    : null;
  const festivalGradientColors = festivalPalette && themeConfig?.preset
    ? (darkMode
      ? ([
        festivalPalette.headerTop,
        festivalPalette.headerMid,
        colorWithAlpha(festivalPalette.headerMid, 0.72),
        background,
      ] as const)
      : ([
        festivalPalette.headerTop,
        festivalPalette.headerMid,
        background,
        background,
      ] as const))
    : ([
      colorWithAlpha(festiveAccent, darkMode ? 0.38 : 0.16),
      colorWithAlpha(festiveAccent, darkMode ? 0.14 : 0.08),
      darkMode ? "rgba(11, 15, 20, 0.85)" : background,
      background,
    ] as const);
  const backdrop = isFestivalMode ? (
    <Animated.View style={[styles.smallerFestiveGlowContainer, scrollTranslateStyle]} pointerEvents="none">
      <LinearGradient
        colors={festivalGradientColors}
        locations={ARTWORK_AMBIENT_GRADIENT_LOCATIONS}
        start={GRADIENT_START}
        end={GRADIENT_END}
        style={styles.gradientFill}
      />
    </Animated.View>
  ) : (
    <Animated.View
      style={[styles.originalGlowContainer, scrollTranslateStyle]}
      pointerEvents="none"
      aria-hidden
    >
      <Animated.View style={[styles.gradientFill, animatedStyleA]}>
        <LinearGradient
          colors={colorsA}
          locations={ARTWORK_AMBIENT_GRADIENT_LOCATIONS}
          start={GRADIENT_START}
          end={GRADIENT_END}
          style={styles.gradientFill}
        />
      </Animated.View>
      <Animated.View style={[styles.gradientFill, animatedStyleB]}>
        <LinearGradient
          colors={colorsB}
          locations={ARTWORK_AMBIENT_GRADIENT_LOCATIONS}
          start={GRADIENT_START}
          end={GRADIENT_END}
          style={styles.gradientFill}
        />
      </Animated.View>
    </Animated.View>
  );

  if (!homeRefreshRevision && !refreshing) return backdrop;

  return (
    <>
      {backdrop}
      <Animated.View style={styles.gradientFill} pointerEvents="none" aria-hidden testID="home-refresh-ambient">
        <Animated.View style={[styles.gradientFill, openingStyle]}>
          <LinearGradient
            colors={refreshColors.opening}
            locations={ARTWORK_AMBIENT_GRADIENT_LOCATIONS}
            start={HOME_GRADIENT_START}
            end={HOME_GRADIENT_END}
            style={styles.gradientFill}
          />
        </Animated.View>
        <Animated.View style={[styles.gradientFill, closingStyle]}>
          <LinearGradient
            colors={refreshColors.closing}
            locations={ARTWORK_AMBIENT_GRADIENT_LOCATIONS}
            start={HOME_GRADIENT_START}
            end={HOME_GRADIENT_END}
            style={styles.gradientFill}
          />
        </Animated.View>
      </Animated.View>
    </>
  );
});

const styles = StyleSheet.create({
  smallerFestiveGlowContainer: {
    position: "absolute",
    top: -240,
    left: 0,
    right: 0,
    height: 520,
    zIndex: 0,
  },
  originalGlowContainer: {
    position: "absolute",
    top: -300,
    left: 0,
    right: 0,
    height: 780,
    zIndex: 0,
  },
  gradientFill: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});

export default HomeAmbientBackdrop;

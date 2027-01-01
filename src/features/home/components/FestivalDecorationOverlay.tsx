import { useAppIsActive } from "@/lib/appActivity";
import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

export interface FestivalDecorationOverlayProps {
  decoration?: "none" | "snow" | "winter_newyear" | string;
  darkMode?: boolean;
  accentColor?: string;
  secondaryColor?: string;
  active?: boolean;
}

interface DecorationSpec {
  id: number;
  leftPct: number;
  topPct: number;
  size: number;
  kind: "dot" | "sparkle";
  delayMs: number;
  durationMs: number;
  driftX: number;
  driftY: number;
}

const WINTER_NEWYEAR_PARTICLES: DecorationSpec[] = [
  { id: 0, leftPct: 6, topPct: 16, size: 5, kind: "dot", delayMs: 0, durationMs: 3200, driftX: 4, driftY: 8 },
  { id: 1, leftPct: 15, topPct: 62, size: 10, kind: "sparkle", delayMs: 240, durationMs: 2800, driftX: -3, driftY: 6 },
  { id: 2, leftPct: 24, topPct: 28, size: 4, kind: "dot", delayMs: 520, durationMs: 3500, driftX: 5, driftY: 9 },
  { id: 3, leftPct: 33, topPct: 74, size: 8, kind: "sparkle", delayMs: 120, durationMs: 3000, driftX: -4, driftY: 5 },
  { id: 4, leftPct: 43, topPct: 20, size: 5, kind: "dot", delayMs: 700, durationMs: 3400, driftX: 4, driftY: 7 },
  { id: 5, leftPct: 52, topPct: 56, size: 11, kind: "sparkle", delayMs: 380, durationMs: 2600, driftX: 3, driftY: 6 },
  { id: 6, leftPct: 61, topPct: 18, size: 4, kind: "dot", delayMs: 900, durationMs: 3600, driftX: -5, driftY: 9 },
  { id: 7, leftPct: 69, topPct: 68, size: 9, kind: "sparkle", delayMs: 160, durationMs: 2900, driftX: 4, driftY: 6 },
  { id: 8, leftPct: 77, topPct: 32, size: 6, kind: "dot", delayMs: 610, durationMs: 3300, driftX: -4, driftY: 8 },
  { id: 9, leftPct: 84, topPct: 72, size: 9, kind: "sparkle", delayMs: 440, durationMs: 2700, driftX: 3, driftY: 5 },
  { id: 10, leftPct: 91, topPct: 24, size: 4, kind: "dot", delayMs: 820, durationMs: 3100, driftX: -3, driftY: 7 },
  { id: 11, leftPct: 95, topPct: 58, size: 8, kind: "sparkle", delayMs: 300, durationMs: 2950, driftX: -4, driftY: 6 },
];

const SNOW_ONLY_PARTICLES = WINTER_NEWYEAR_PARTICLES.filter((p) => p.kind === "dot");

const DecorationParticle = memo(function DecorationParticle({
  spec,
  color,
  animate,
}: {
  spec: DecorationSpec;
  color: string;
  animate: boolean;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!animate) {
      cancelAnimation(progress);
      progress.set(0);
      return;
    }
    progress.set(
      withDelay(
        spec.delayMs,
        withRepeat(
          withSequence(
            withTiming(1, { duration: spec.durationMs, easing: Easing.inOut(Easing.sin) }),
            withTiming(0, { duration: spec.durationMs, easing: Easing.inOut(Easing.sin) }),
          ),
          -1,
          false,
        ),
      ),
    );
    return () => cancelAnimation(progress);
  }, [animate, progress, spec.delayMs, spec.durationMs]);

  const animatedStyle = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: spec.kind === "sparkle" ? 0.35 + p * 0.55 : 0.28 + p * 0.42,
      transform: [
        { translateX: p * spec.driftX },
        { translateY: p * spec.driftY },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.particle,
        {
          left: `${spec.leftPct}%`,
          top: `${spec.topPct}%`,
          width: spec.size,
          height: spec.size,
        },
        animatedStyle,
      ]}
    >
      <Svg width={spec.size} height={spec.size} viewBox="0 0 16 16" accessible={false}>
        {spec.kind === "sparkle" ? (
          <Path d="M8 1L9.6 6.4L15 8L9.6 9.6L8 15L6.4 9.6L1 8L6.4 6.4Z" fill={color} />
        ) : (
          <Circle cx="8" cy="8" r="5" fill={color} />
        )}
      </Svg>
    </Animated.View>
  );
});

export const FestivalDecorationOverlay = memo(function FestivalDecorationOverlay({
  decoration,
  darkMode = true,
  accentColor,
  secondaryColor,
  active = true,
}: FestivalDecorationOverlayProps) {
  const isAppActive = useAppIsActive();
  const reduceMotion = useReducedMotion();

  if (!decoration || decoration === "none") {
    return null;
  }

  const particles =
    decoration === "snow" ? SNOW_ONLY_PARTICLES : WINTER_NEWYEAR_PARTICLES;
  const shouldAnimate = Boolean(active) && isAppActive && !reduceMotion;
  const snowColor = darkMode ? "rgba(255,255,255,0.88)" : accentColor || "#6A96C4";
  const sparkleColor = secondaryColor || (darkMode ? "#FFD580" : "#B7791F");

  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={StyleSheet.absoluteFillObject}
    >
      {particles.map((spec) => (
        <DecorationParticle
          key={spec.id}
          spec={spec}
          color={spec.kind === "sparkle" ? sparkleColor : snowColor}
          animate={shouldAnimate}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  particle: {
    position: "absolute",
  },
});

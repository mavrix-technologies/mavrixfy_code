import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Rect } from "react-native-svg";

export type VoiceOrbPhase = "listening" | "transcribing" | "thinking" | "speaking" | "idle";

export interface VoiceOrbProps {
  phase: VoiceOrbPhase;
  voiceLevel?: number;
  size?: number;
  active?: boolean;
}

const AnimatedRect = Animated.createAnimatedComponent(Rect);

// Official Mavrixfy 10-bar "M" waveform proportions & brand gradient stops
const MAVRIXFY_BARS = [
  { id: "m0", index: 0, baseHeight: 0.24, color: "#007BFF" },
  { id: "m1", index: 1, baseHeight: 0.46, color: "#008FFF" },
  { id: "m2", index: 2, baseHeight: 0.72, color: "#00A8FF" },
  { id: "m3", index: 3, baseHeight: 0.38, color: "#00C6FF" },
  { id: "m4", index: 4, baseHeight: 0.24, color: "#00DFEE" },
  { id: "m5", index: 5, baseHeight: 0.24, color: "#00E8C6" },
  { id: "m6", index: 6, baseHeight: 0.38, color: "#14EB8A" },
  { id: "m7", index: 7, baseHeight: 0.72, color: "#76F02E" },
  { id: "m8", index: 8, baseHeight: 0.46, color: "#B2F500" },
  { id: "m9", index: 9, baseHeight: 0.24, color: "#C8F700" },
] as const;

function MavrixfyWaveBar({
  index,
  baseHeight,
  color,
  barWidth,
  centerX,
  centerY,
  maxWaveHeight,
  phase,
  voiceBoost,
  waveTick,
}: {
  index: number;
  baseHeight: number;
  color: string;
  barWidth: number;
  centerX: number;
  centerY: number;
  maxWaveHeight: number;
  phase: VoiceOrbPhase;
  voiceBoost: SharedValue<number>;
  waveTick: SharedValue<number>;
}) {
  const animatedProps = useAnimatedProps(() => {
    let ratio = baseHeight;
    if (phase === "speaking") {
      // Multi-harmonic beat modulation per bar so waves respond like speech/music rather than a uniform sine
      const primary = 0.5 + 0.5 * Math.sin(waveTick.value * Math.PI * 2 * (1 + (index % 3) * 0.5) + index * 0.9);
      const secondary = 0.5 + 0.5 * Math.cos(waveTick.value * Math.PI * 2 * 2 - index * 1.15);
      const beat = primary * 0.65 + secondary * 0.35;
      ratio = Math.min(0.92, baseHeight * 0.55 + beat * 0.42);
    } else if (phase === "thinking" || phase === "transcribing") {
      const pos = waveTick.value * 10;
      const dist = Math.min(Math.abs(pos - index), Math.abs(pos - (index + 10)), Math.abs(pos - (index - 10)));
      const lift = Math.max(0, 1 - dist / 2.2);
      ratio = Math.min(0.84, baseHeight * 0.78 + lift * 0.28);
    } else if (phase === "listening") {
      // Voice-dependent per-bar response centered around live mic amplitude
      const weight = 0.45 + ((index === 2 || index === 7) ? 0.55 : (index === 1 || index === 8) ? 0.4 : (index === 3 || index === 6) ? 0.32 : 0.18);
      ratio = Math.min(0.94, baseHeight * 0.85 + voiceBoost.value * 0.55 * weight);
    }

    const h = Math.max(barWidth * 1.4, maxWaveHeight * ratio);
    return {
      y: centerY - h / 2,
      height: h,
    };
  });

  return (
    <AnimatedRect
      x={centerX - barWidth / 2}
      width={barWidth}
      rx={barWidth / 2}
      ry={barWidth / 2}
      fill={color}
      animatedProps={animatedProps}
    />
  );
}

export default function VoiceOrb({
  phase,
  voiceLevel = 0,
  size = 136,
  active = true,
}: VoiceOrbProps) {
  const voiceBoost = useSharedValue(0);
  const waveTick = useSharedValue(0);

  useEffect(() => {
    if (active && phase === "listening") {
      voiceBoost.value = withSpring(Math.max(0.05, Math.min(1, voiceLevel)), {
        damping: 16,
        stiffness: 200,
      });
    } else {
      voiceBoost.value = withTiming(0, { duration: 160 });
    }
  }, [active, phase, voiceBoost, voiceLevel]);

  useEffect(() => {
    if (!active) {
      cancelAnimation(waveTick);
      return;
    }

    if (phase === "speaking") {
      waveTick.value = 0;
      waveTick.value = withRepeat(
        withTiming(1, { duration: 960, easing: Easing.linear }),
        -1,
        false
      );
    } else if (phase === "thinking" || phase === "transcribing") {
      waveTick.value = 0;
      waveTick.value = withRepeat(
        withTiming(1, { duration: 1300, easing: Easing.linear }),
        -1,
        false
      );
    } else {
      cancelAnimation(waveTick);
      waveTick.value = withTiming(0, { duration: 180 });
    }

    return () => {
      cancelAnimation(waveTick);
    };
  }, [active, phase, waveTick]);

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + voiceBoost.value * 0.04 }],
  }));

  const center = size / 2;
  const maxWaveHeight = size * 0.68;
  const totalWaveWidth = size * 0.72;
  const step = totalWaveWidth / (MAVRIXFY_BARS.length - 1);
  const barWidth = step * 0.54;
  const startX = center - totalWaveWidth / 2;

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Animated.View style={[styles.layer, containerStyle]}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {MAVRIXFY_BARS.map((bar) => (
            <MavrixfyWaveBar
              key={bar.id}
              index={bar.index}
              baseHeight={bar.baseHeight}
              color={bar.color}
              barWidth={barWidth}
              centerX={startX + bar.index * step}
              centerY={center}
              maxWaveHeight={maxWaveHeight}
              phase={phase}
              voiceBoost={voiceBoost}
              waveTick={waveTick}
            />
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  layer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
});

import { useAppColors } from "@/contexts/AppearanceContext";
import { useContext } from "react";
import { StyleSheet } from "react-native";
import Animated, { interpolate, useAnimatedStyle } from "react-native-reanimated";
import { AI_FLOW_DARK_COLORS } from "../constants/aiFlowColors";
import { HomeRefreshProgress } from "../hooks/homeRefreshProgress";

export function HomeRefreshOutline({ itemId, index, radius }: { itemId: string; index: number; radius: number }) {
  const motion = useContext(HomeRefreshProgress);
  const progress = motion?.progress;
  const isSuggested = motion?.suggestedIds?.has(itemId);
  const { darkMode } = useAppColors();
  const delay = Math.min(index, 5) * 0.035;
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress?.value ?? 1, [0.14 + delay, 0.38 + delay, 0.68 + delay, 1],
      isSuggested ? [0, 1, 0.6, 0] : [0, 0.73, 0.32, 0], "clamp"),
  }));
  const accent = AI_FLOW_DARK_COLORS[(darkMode ? 2 : 1) + index % 3];

  return (
    <Animated.View
      pointerEvents="none"
      aria-hidden
      style={[styles.outline, { borderRadius: radius, borderColor: accent }, style]}
    />
  );
}

const styles = StyleSheet.create({
  outline: { ...StyleSheet.absoluteFillObject, borderWidth: 1.5 },
});

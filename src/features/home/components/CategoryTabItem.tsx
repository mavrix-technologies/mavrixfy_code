import { LiquidGlassView } from "@/components/LiquidGlassView";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { colorWithAlpha } from "@/lib/colorMath";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import type { MusicCategoryItem } from "../constants/homeNavConstants";
import { AI_FLOW_DARK_COLORS } from "../constants/aiFlowColors";

export interface CategoryTabItemProps {
  item: MusicCategoryItem;
  active: boolean;
  index?: number;
  activeBackgroundColor?: string;
  activeTextColor?: string;
  inactiveBackgroundColor?: string;
  inactiveTextColor?: string;
  onPress: (item: MusicCategoryItem) => void;
}

export const HomeAiMenuPill = React.memo(function HomeAiMenuPill({
  onPress,
}: {
  onPress: () => void;
}) {
  const styles = useStyles();
  const flowX = useSharedValue(0);

  useEffect(() => {
    flowX.value = withRepeat(
      withTiming(-120, { duration: 3800, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [flowX]);

  const flowAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: flowX.value }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Ask Mavrixfy AI"
      accessibilityHint="Opens the Mavrixfy AI music assistant"
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      onPress={onPress}
      style={({ pressed }) => [styles.pillOuterWrap, styles.aiPillContainer, pressed && styles.pillPressed]}
    >
      <Animated.View pointerEvents="none" style={[styles.aiFlowLayer, flowAnimatedStyle]}>
        <LinearGradient
          colors={AI_FLOW_DARK_COLORS}
          start={{ x: 0, y: 0.2 }}
          end={{ x: 1, y: 0.8 }}
          style={styles.aiFlowGradient}
        />
      </Animated.View>
      <View style={styles.aiContentRow}>
        <Ionicons
          name="sparkles"
          size={14}
          color="#FFFFFF"
        />
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[
            styles.pillText,
            styles.pillTextActive,
            { color: "#FFFFFF" },
          ]}
        >
          Ask AI
        </Text>
      </View>
    </Pressable>
  );
});

export const CategoryTabItem = React.memo(function CategoryTabItem({
  item,
  active,
  activeBackgroundColor,
  activeTextColor,
  inactiveBackgroundColor,
  inactiveTextColor,
  onPress,
}: CategoryTabItemProps) {
  const Colors = useAppColors();
  const styles = useStyles();

  const handlePress = useCallback(() => {
    onPress(item);
  }, [item, onPress]);

  const pillFillColor = activeBackgroundColor || Colors.primaryFill;
  const pillActiveTextColor = activeTextColor || Colors.onPrimaryFill;
  const pillInactiveFill = inactiveBackgroundColor || (
    Colors.darkMode ? "rgba(255, 255, 255, 0.12)" : colorWithAlpha(Colors.text, 0.08)
  );
  const pillInactiveTextColor = inactiveTextColor || Colors.text;

  const useLiquidGlass = !active && !inactiveBackgroundColor;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`Category ${item.label}`}
      accessibilityHint="View this category"
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.pillOuterWrap,
        styles.standardPill,
        {
          backgroundColor: active ? pillFillColor : useLiquidGlass ? "transparent" : pillInactiveFill,
          borderColor: active || useLiquidGlass
            ? "transparent"
            : Colors.darkMode
              ? "rgba(255, 255, 255, 0.08)"
              : Colors.cardBorder,
          borderWidth: active || useLiquidGlass ? 0 : StyleSheet.hairlineWidth,
        },
        pressed && styles.pillPressed,
      ]}
    >
      {useLiquidGlass ? (
        <LiquidGlassView
          pointerEvents="none"
          borderRadius={17}
          glassStyle="clear"
          intensity={28}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        style={[
          styles.pillText,
          active && styles.pillTextActive,
          { color: active ? pillActiveTextColor : pillInactiveTextColor },
        ]}
      >
        {item.label}
      </Text>
    </Pressable>
  );
});

const useStyles = createThemedStyles(() => StyleSheet.create({
  pillOuterWrap: {
    marginRight: 8,
    borderRadius: 999,
  },
  standardPill: {
    height: 34,
    paddingHorizontal: 15,
    borderRadius: 999,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  aiPillContainer: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#2B1B54",
  },
  aiFlowLayer: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width: 240,
  },
  aiFlowGradient: {
    flex: 1,
  },
  aiContentRow: {
    zIndex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  pillText: {
    fontSize: 13.5,
    lineHeight: 17,
    fontFamily: "Inter_600SemiBold",
    includeFontPadding: false,
    letterSpacing: -0.1,
  },
  pillTextActive: {
    fontFamily: "Inter_700Bold",
  },
  pillPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }],
  },
}));

import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut, useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { AI_FLOW_DARK_COLORS } from "../constants/aiFlowColors";

export function HomeRefreshIndicator({ progress, top }: { progress: SharedValue<number>; top: number }) {
  const styles = useStyles();
  const { darkMode } = useAppColors();
  const rotation = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.value * 360}deg` }] }));

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityRole="progressbar"
      accessibilityLabel="Finding picks"
      accessibilityState={{ busy: true }}
      testID="home-refresh-indicator"
      entering={FadeIn.duration(160)}
      exiting={FadeOut.duration(180)}
      style={[styles.position, { top }]}
    >
      <View style={styles.pill}>
        <View style={styles.ring}>
          <Animated.View style={[StyleSheet.absoluteFill, rotation]}>
            <LinearGradient
              colors={[darkMode ? "#322143" : "#E7DDF7", AI_FLOW_DARK_COLORS[1], AI_FLOW_DARK_COLORS[3]]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <View style={styles.ringCenter} />
        </View>
        <Text style={styles.label}>Finding picks…</Text>
      </View>
    </Animated.View>
  );
}

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  position: { position: "absolute", left: 0, right: 0, zIndex: 105, alignItems: "center" },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.cardBorderStrong,
    backgroundColor: Colors.surface,
  },
  ring: { width: 18, height: 18, borderRadius: 9, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  ringCenter: { width: 14, height: 14, borderRadius: 7, backgroundColor: Colors.surface },
  label: { color: Colors.text, fontFamily: "Inter_600SemiBold", fontSize: 12 },
}));

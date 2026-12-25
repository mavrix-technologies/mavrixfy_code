import { createThemedStyles } from "@/contexts/AppearanceContext";
import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

const ROW_WIDTHS = [
  ["62%", "40%"],
  ["48%", "34%"],
  ["70%", "46%"],
  ["54%", "38%"],
  ["66%", "42%"],
  ["50%", "30%"],
  ["60%", "44%"],
  ["44%", "32%"],
] as const;

export const SearchResultsSkeleton = memo(function SearchResultsSkeleton({
  kind,
}: {
  kind: "songs" | "artists" | "playlists";
}) {
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      pulse.value = 0.7;
      return;
    }
    pulse.value = withRepeat(
      withTiming(0.42, { duration: 750, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [pulse, reduceMotion]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  const artStyle =
    kind === "artists"
      ? styles.artistArt
      : kind === "playlists"
        ? styles.playlistArt
        : styles.songArt;

  return (
    <Animated.View
      style={[styles.container, pulseStyle]}
      accessibilityRole="progressbar"
      accessibilityLabel={`Loading ${kind}`}
    >
      {ROW_WIDTHS.map(([titleW, subW]) => (
        <View key={`${kind}-skel-${titleW}`} style={kind === "songs" ? styles.songRow : styles.largeRow}>
          <View style={[styles.block, artStyle]} />
          <View style={styles.textCol}>
            <View style={[styles.block, styles.titleBar, { width: titleW }]} />
            <View style={[styles.block, styles.subBar, { width: subW }]} />
          </View>
        </View>
      ))}
    </Animated.View>
  );
});

const useStyles = createThemedStyles((Colors) => {
  const bone = Colors.darkMode ? "rgba(255, 255, 255, 0.09)" : Colors.surfaceLight;
  return StyleSheet.create({
    container: {
      paddingTop: 4,
    },
    songRow: {
      height: 64,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      gap: 14,
    },
    largeRow: {
      minHeight: 74,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 8,
      gap: 13,
    },
    block: {
      backgroundColor: bone,
    },
    songArt: {
      width: 48,
      height: 48,
      borderRadius: 6,
    },
    artistArt: {
      width: 56,
      height: 56,
      borderRadius: 28,
    },
    playlistArt: {
      width: 56,
      height: 56,
      borderRadius: 8,
    },
    textCol: {
      flex: 1,
      gap: 8,
      justifyContent: "center",
    },
    titleBar: {
      height: 13,
      borderRadius: 6,
    },
    subBar: {
      height: 10,
      borderRadius: 5,
    },
  });
});

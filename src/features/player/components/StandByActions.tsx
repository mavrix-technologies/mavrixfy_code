import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { STANDBY_CONTROL_SIZE } from "./standByLayout";

export type StandByPanel = "queue" | "lyrics" | "timer";

export interface StandByActionsProps {
  primaryColor: string;
  secondaryColor: string;
  activePanel?: StandByPanel | null;
  isShuffled?: boolean;
  isNightMode?: boolean;
  compact?: boolean;
  timerLabel?: string;
  onSelectPanel: (panel: StandByPanel) => void;
  onTouchActivity: () => void;
}

/** Apple Music-style bottom bar shared across controls, lyrics, queue, and timer. */
export const StandByActions = memo(function StandByActions(props: StandByActionsProps) {
  const run = (action: () => void) => { props.onTouchActivity(); action(); };
  const isLyrics = props.activePanel === "lyrics";
  const isTimer = props.activePanel === "timer";
  const isQueue = props.activePanel === "queue";
  return (
    <View style={styles.actions}>
      <Pressable
        onPress={() => run(() => props.onSelectPanel("lyrics"))}
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel="Show lyrics"
        accessibilityState={{ selected: isLyrics }}
      >
        <View style={[styles.iconSlot, props.compact && styles.compactIconSlot, isLyrics && (props.isNightMode ? styles.nightActivePill : styles.activePill)]}>
          <Ionicons name={isLyrics ? "chatbox-ellipses" : "chatbox-ellipses-outline"} size={21} color={props.primaryColor} />
        </View>
      </Pressable>
      <Pressable
        onPress={() => run(() => props.onSelectPanel("timer"))}
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel={props.timerLabel ? `Sleep timer: ${props.timerLabel}` : "Sleep timer"}
        accessibilityState={{ selected: isTimer }}
      >
        <View style={[styles.iconSlot, props.compact && styles.compactIconSlot, isTimer && (props.isNightMode ? styles.nightActivePill : styles.activePill)]}>
          <MaterialIcons name="timer" size={21} color={props.primaryColor} />
        </View>
        {props.timerLabel ? <Text numberOfLines={1} style={[styles.timerBadge, { color: props.primaryColor }]}>{props.timerLabel}</Text> : null}
      </Pressable>
      <Pressable
        onPress={() => run(() => props.onSelectPanel("queue"))}
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel="Show playback queue"
        accessibilityState={{ selected: isQueue }}
      >
        <View style={[styles.iconSlot, props.compact && styles.compactIconSlot, isQueue && (props.isNightMode ? styles.nightActivePill : styles.activePill)]}>
          <MaterialIcons name="queue-music" size={22} color={props.primaryColor} />
          {props.isShuffled ? (
            <View style={[styles.shuffleBadge, props.isNightMode && styles.nightShuffleBadge]}>
              <MaterialCommunityIcons name="shuffle-variant" size={10} color={props.primaryColor} />
            </View>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  actions: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  button: { width: STANDBY_CONTROL_SIZE, minHeight: STANDBY_CONTROL_SIZE, alignItems: "center", justifyContent: "center" },
  iconSlot: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", position: "relative" },
  compactIconSlot: { width: 34, height: 34, borderRadius: 17 },
  activePill: { backgroundColor: "rgba(255, 255, 255, 0.22)" },
  nightActivePill: { backgroundColor: "rgba(255, 59, 48, 0.28)" },
  shuffleBadge: {
    position: "absolute",
    top: 1,
    right: 0,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.24)",
    alignItems: "center",
    justifyContent: "center",
  },
  nightShuffleBadge: { backgroundColor: "rgba(255, 59, 48, 0.34)" },
  timerBadge: { fontSize: 10, lineHeight: 12, fontFamily: "Inter_600SemiBold", marginTop: 1 },
});

import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { triggerImpact } from "@/lib/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ImpactFeedbackStyle } from "expo-haptics";
import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

export function SegmentPicker<T extends string | number>({
  options,
  value,
  loadingValue,
  onChange,
}: {
  options: { label: string; value: T; icon?: keyof typeof Ionicons.glyphMap }[];
  value: T;
  loadingValue?: T | null;
  onChange: (value: T) => void;
}) {
  const Colors = useAppColors();
  const styles = useStyles();
  return (
    <View style={styles.segmentTrack}>
      {options.map((opt) => {
        const selected = value === opt.value;
        const isLoading = loadingValue === opt.value;
        return (
          <Pressable
            key={String(opt.value)}
            disabled={Boolean(loadingValue)}
            accessibilityRole="button"
            accessibilityLabel={opt.label}
            accessibilityState={{ selected, disabled: Boolean(loadingValue) }}
            style={[styles.segmentTab, selected && styles.segmentTabSelected]}
            onPress={() => {
              void triggerImpact(ImpactFeedbackStyle.Light);
              onChange(opt.value);
            }}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color={Colors.text} style={{ transform: [{ scale: 0.75 }] }} />
            ) : opt.icon ? (
              <Ionicons
                name={opt.icon}
                size={18}
                color={selected ? Colors.text : Colors.subtext}
              />
            ) : (
              <Text
                style={[
                  styles.segmentTabText,
                  selected && styles.segmentTabTextSelected,
                ]}
              >
                {opt.label}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export type SimpleRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  value?: string;
  onPress?: () => void;
  trailing?: React.ReactNode;
  danger?: boolean;
  isLast?: boolean;
};

export function SimpleRow({
  icon,
  title,
  value,
  onPress,
  trailing,
  danger = false,
  isLast = false,
}: SimpleRowProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  return (
    <Pressable
      disabled={!onPress}
      onPress={
        onPress
          ? () => {
              void triggerImpact(ImpactFeedbackStyle.Light);
              onPress();
            }
          : undefined
      }
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.row,
        !isLast && styles.rowDivider,
        pressed && onPress && styles.rowActive,
      ]}
    >
      <Ionicons
        name={icon}
        size={22}
        color={danger ? Colors.error : Colors.subtext}
        style={styles.rowIcon}
      />
      <Text style={[styles.rowTitle, danger && styles.rowTitleDanger]}>
        {title}
      </Text>
      <View style={styles.rowRight}>
        {value ? <Text style={styles.rowValue} numberOfLines={1}>{value}</Text> : null}
        {trailing ??
          (onPress ? (
            <Ionicons
              name="chevron-forward"
              size={18}
              color={Colors.darkMode ? "rgba(255, 255, 255, 0.25)" : Colors.subtext}
            />
          ) : null)}
      </View>
    </Pressable>
  );
}

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 16,
    minHeight: 56,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.darkMode ? "rgba(255, 255, 255, 0.07)" : Colors.cardBorder,
  },
  rowActive: {
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.03)" : Colors.surfaceLight,
  },
  rowIcon: {
    marginRight: 14,
  },
  rowTitle: {
    flex: 1,
    color: Colors.text,
    fontSize: 15.5,
    fontFamily: "Inter_500Medium",
  },
  rowTitleDanger: {
    color: Colors.darkMode ? "#FF5252" : Colors.error,
  },
  rowRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: "65%",
  },
  rowValue: {
    flexShrink: 1,
    color: Colors.darkMode ? "rgba(255, 255, 255, 0.45)" : Colors.subtext,
    fontSize: 14.5,
    fontFamily: "Inter_400Regular",
  },
  segmentTrack: {
    flexDirection: "row",
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.08)" : "rgba(15, 23, 42, 0.06)",
    borderRadius: 10,
    padding: 3,
  },
  segmentTab: {
    flex: 1,
    paddingVertical: 9,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  segmentTabSelected: {
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.16)" : "#FFFFFF",
    boxShadow: Colors.darkMode ? "0px 1px 3px rgba(0, 0, 0, 0.2)" : "0px 1px 3px rgba(0, 0, 0, 0.08)",
  },
  segmentTabText: {
    textAlign: "center",
    color: Colors.darkMode ? "rgba(255, 255, 255, 0.45)" : Colors.subtext,
    fontSize: 13.5,
    fontFamily: "Inter_500Medium",
  },
  segmentTabTextSelected: {
    color: Colors.text,
    fontFamily: "Inter_600SemiBold",
  },
}));

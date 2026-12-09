import { LiquidGlassView } from "@/components/LiquidGlassView";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

export interface LiquidGlassChipProps {
  label: string;
  onPress: () => void;
  leadingIcon?: ComponentProps<typeof Ionicons>["name"];
  trailingIcon?: ComponentProps<typeof Ionicons>["name"];
  iconColor?: string;
  active?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export default function LiquidGlassChip({
  label,
  onPress,
  leadingIcon,
  trailingIcon,
  iconColor,
  active = false,
  accessibilityLabel,
  style,
}: LiquidGlassChipProps) {
  const Colors = useAppColors();
  const styles = useStyles();

  const content = (
    <>
      {leadingIcon ? (
        <Ionicons
          name={leadingIcon}
          size={14}
          color={active ? Colors.onPrimaryFill : iconColor ?? Colors.primary}
        />
      ) : null}
      <Text style={[styles.label, active && styles.labelActive]}>{label}</Text>
      {trailingIcon ? (
        <Ionicons
          name={trailingIcon}
          size={14}
          color={active ? Colors.onPrimaryFill : Colors.subtext}
        />
      ) : null}
    </>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.pressable, pressed && styles.pressed, style]}
    >
      {active ? (
        <View style={[styles.glass, styles.activeFill]}>{content}</View>
      ) : (
        <LiquidGlassView borderRadius={17} glassStyle="clear" intensity={28} style={styles.glass}>
          {content}
        </LiquidGlassView>
      )}
    </Pressable>
  );
}

const useStyles = createThemedStyles((Colors) =>
  StyleSheet.create({
    pressable: {
      maxWidth: "100%",
      borderRadius: 17,
    },
    pressed: {
      opacity: 0.72,
      transform: [{ scale: 0.97 }],
    },
    glass: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 34,
      paddingHorizontal: 12,
      paddingVertical: 7,
      gap: 6,
      borderRadius: 17,
    },
    activeFill: {
      backgroundColor: Colors.primaryFill,
    },
    label: {
      flexShrink: 1,
      fontFamily: "Inter_500Medium",
      fontSize: 12.5,
      lineHeight: 16,
      color: Colors.text,
    },
    labelActive: {
      fontFamily: "Inter_600SemiBold",
      color: Colors.onPrimaryFill,
    },
  })
);

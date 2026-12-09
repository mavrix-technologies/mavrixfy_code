import { useAppColors } from "@/contexts/AppearanceContext";
import { triggerImpact } from "@/lib/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import React from "react";
import { Pressable,StyleProp,StyleSheet,ViewStyle } from "react-native";

export interface ActionPlayButtonProps {
  isPlaying: boolean;
  onPress: () => void;
  size?: number;
  color?: string;
  iconColor?: string;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export const ActionPlayButton: React.FC<ActionPlayButtonProps> = ({
  isPlaying,
  onPress,
  size = 52,
  color: colorProp,
  iconColor: iconColorProp,
  disabled = false,
  accessibilityLabel,
  style,
}) => {
  const Colors = useAppColors();
  const color = colorProp ?? Colors.primaryFill;
  const iconColor = iconColorProp ?? Colors.onPrimaryFill;
  const iconSize = Math.round(size * 0.46);
  const handlePress = () => {
    if (disabled) return;
    void triggerImpact(Haptics.ImpactFeedbackStyle.Medium);
    onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || (isPlaying ? "Pause" : "Play")}
      style={({ pressed }) => [
        styles.button,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        pressed && styles.buttonPressed,
        disabled && styles.buttonDisabled,
        style,
      ]}
    >
      <Ionicons
        name={isPlaying ? "pause" : "play"}
        size={iconSize}
        color={iconColor}
        style={!isPlaying ? { marginLeft: Math.max(1, Math.round(size * 0.04)) } : undefined}
      />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 4px 12px rgba(23, 33, 28, 0.15)",
  },
  buttonPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.9,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
});

export default ActionPlayButton;

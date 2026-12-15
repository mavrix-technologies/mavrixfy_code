import { useAppColors } from "@/contexts/AppearanceContext";
import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { Text,View } from "react-native";
import { Pressable } from "react-native-gesture-handler";
import { useStyles } from "../styles/playerScreenStyles";

export interface PlayerEmptyStateProps {
  topInset: number;
  onClose: () => void;
}

export const PlayerEmptyState = React.memo(function PlayerEmptyState({
  topInset,
  onClose,
}: PlayerEmptyStateProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  return (
    <View style={[styles.emptyContainer, { paddingTop: topInset }]}>
      <View style={styles.emptyState}>
        <Ionicons name="musical-notes-outline" size={64} color={Colors.inactive} />
        <Text style={styles.emptyText}>No song playing</Text>
        <Pressable onPress={onClose} accessibilityLabel="Minimise player" accessibilityRole="button" style={styles.emptyBackButton}>
          <Ionicons name="arrow-down" size={26} color={Colors.text} />
        </Pressable>
      </View>
    </View>
  );
});

PlayerEmptyState.displayName = "PlayerEmptyState";

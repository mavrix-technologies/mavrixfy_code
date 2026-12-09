import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { triggerImpact } from "@/lib/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ImpactFeedbackStyle } from "expo-haptics";
import { memo,useCallback } from "react";
import { Pressable,StyleSheet,Text,View } from "react-native";

interface CreatePlaylistTileProps {
  onPress: () => void;
}

export const CreatePlaylistTile = memo(function CreatePlaylistTile({
  onPress,
}: CreatePlaylistTileProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const handlePress = useCallback(() => {
    void triggerImpact(ImpactFeedbackStyle.Light);
    onPress();
  }, [onPress]);

  return (
    <Pressable
      style={({ pressed }) => [styles.gridCard, pressed && styles.pressed]}
      android_ripple={{ color: Colors.subtext }}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel="Create playlist"
    >
      <View style={styles.cardContainer}>
        <View style={styles.createCoverWrapper}>
          <Ionicons name="add" size={36} color={Colors.darkMode ? "#F8FBF9" : Colors.text} />
        </View>
        <View style={styles.cardInfo}>
          <Text style={styles.playlistTitle} numberOfLines={1}>Create Playlist</Text>
          <Text style={styles.playlistSubtitle} numberOfLines={1}>Tap to add</Text>
        </View>
      </View>
    </Pressable>
  );
});

export const CreatePlaylistListItem = memo(function CreatePlaylistListItem({
  onPress,
}: CreatePlaylistTileProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const handlePress = useCallback(() => {
    void triggerImpact(ImpactFeedbackStyle.Light);
    onPress();
  }, [onPress]);

  return (
    <Pressable
      style={({ pressed }) => [styles.listCard, pressed && styles.listPressed]}
      android_ripple={{ color: Colors.subtext }}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel="Create playlist"
    >
      <View style={styles.listContent}>
        <View style={styles.listCover}>
          <Ionicons name="add" size={28} color={Colors.darkMode ? "#F8FBF9" : Colors.text} />
        </View>
        <View style={styles.listInfo}>
          <Text style={styles.listTitle} numberOfLines={1}>
            Create Playlist
          </Text>
          <Text style={styles.listSubtitle} numberOfLines={1}>
            Tap to add
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  gridCard: {
    width: "48%",
    marginBottom: 16,
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }],
  },
  cardContainer: {
    borderRadius: 16,
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.04)" : Colors.surfaceLight,
    padding: 12,
  },
  createCoverWrapper: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: Colors.darkMode ? "#181C22" : Colors.surface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  cardInfo: {
    gap: 2,
  },
  playlistTitle: {
    color: Colors.text,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.2,
    fontFamily: "Inter_600SemiBold",
  },
  playlistSubtitle: {
    color: Colors.subtext,
    fontSize: 12,
    lineHeight: 15,
    fontFamily: "Inter_400Regular",
  },
  listCard: {
    marginHorizontal: 20,
    marginBottom: 10,
    borderRadius: 14,
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.04)" : Colors.surfaceLight,
    overflow: "hidden",
  },
  listPressed: {
    opacity: 0.72,
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.08)" : Colors.surfaceLight,
  },
  listContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
  },
  listCover: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: Colors.darkMode ? "#181C22" : Colors.surface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  listInfo: {
    flex: 1,
    marginLeft: 14,
    justifyContent: "center",
    gap: 4,
  },
  listTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    letterSpacing: -0.2,
  },
  listSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.subtext,
  },
}));

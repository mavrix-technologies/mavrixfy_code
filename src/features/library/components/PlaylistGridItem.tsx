import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { memo } from "react";
import { Pressable,StyleSheet,Text,View } from "react-native";
import { type DisplayPlaylist } from "./PlaylistListItem";

interface PlaylistGridItemProps {
  item: DisplayPlaylist;
  onPress: (playlist: DisplayPlaylist) => void;
  onLongPress: (playlist: DisplayPlaylist) => void;
}

export const PlaylistGridItem = memo(function PlaylistGridItem({
  item,
  onPress,
  onLongPress,
}: PlaylistGridItemProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const trackCount = item.songs?.length || 0;

  return (
    <Pressable
      style={({ pressed }) => [styles.gridCard, pressed && styles.pressed]}
      android_ripple={{ color: Colors.subtext }}
      onPress={() => onPress(item)}
      onLongPress={() => onLongPress(item)}
    >
      <View style={styles.cardContainer}>
        {item.coverUrl ? (
          <View style={styles.coverWrapper}>
            <Image
              recyclingKey={item.id}
              source={{ uri: item.coverUrl }}
              style={styles.coverImage}
              contentFit="cover"
              transition={150}
              cachePolicy="memory-disk"
            />
            <View style={styles.playIconCircle}>
              <Ionicons name="play" size={18} color="#000000" />
            </View>
          </View>
        ) : (
          <View style={[styles.coverWrapper, styles.coverPlaceholder]}>
            <Ionicons name="musical-notes" size={32} color={Colors.subtext} />
          </View>
        )}
        <View style={styles.cardInfo}>
          <Text style={styles.playlistTitle} numberOfLines={2}>
            {item.name}
          </Text>
          <Text style={styles.playlistSubtitle} numberOfLines={1}>
            {trackCount} {trackCount === 1 ? "song" : "songs"}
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
    opacity: 0.7,
  },
  cardContainer: {
    borderRadius: 16,
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.04)" : Colors.surfaceLight,
    padding: 12,
  },
  coverWrapper: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: Colors.surface,
    position: "relative",
    marginBottom: 10,
  },
  coverImage: {
    width: "100%",
    height: "100%",
  },
  coverPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.06)" : Colors.surfaceLight,
  },
  playIconCircle: {
    position: "absolute",
    right: 8,
    bottom: 8,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primaryFill,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0px 2px 4px rgba(0, 0, 0, 0.3)",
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
}));

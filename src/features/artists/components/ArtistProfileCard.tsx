import { displayArtworkUrl } from "@/lib/artworkDisplay";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import type { ArtistCard } from "@/data/providers/ArtistProvider";
import { getBestImageUrl } from "@/lib/musicData";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import Animated, { FadeIn, FadeOut, ReduceMotion } from "react-native-reanimated";
import { memo, useCallback, useState } from "react";
import {
Pressable,
StyleSheet,
Text,
View,
} from "react-native";

export interface ArtistProfileCardProps {
  artist: ArtistCard;
  cardWidth: number;
  isSelected?: boolean;
  selectMode?: boolean;
  picker?: boolean;
  onPress: (artist: ArtistCard) => void;
  onLongPress?: (artist: ArtistCard) => void;
}

const selectionWaveBars = [
  { id: "left-edge", height: 4 },
  { id: "left-inner", height: 8 },
  { id: "center", height: 11 },
  { id: "right-inner", height: 6 },
  { id: "right-edge", height: 4 },
];

export const ArtistProfileCard = memo(function ArtistProfileCard({
  artist,
  cardWidth,
  isSelected = false,
  selectMode = false,
  picker = false,
  onPress,
  onLongPress,
}: ArtistProfileCardProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const handlePress = useCallback(() => {
    onPress(artist);
  }, [artist, onPress]);

  const handleLongPress = useCallback(() => {
    if (onLongPress) {
      onLongPress(artist);
    }
  }, [artist, onLongPress]);

  const [failedUrl, setFailedUrl] = useState("");
  const imageUrl = displayArtworkUrl(getBestImageUrl(artist.image), cardWidth);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={artist.name}
      accessibilityState={selectMode || picker ? { selected: isSelected } : undefined}
      style={({ pressed }) => [
        styles.card,
        { width: cardWidth },
        pressed && !picker && styles.cardPressed,
      ]}
      onPress={handlePress}
      onLongPress={handleLongPress}
      delayLongPress={300}
    >
      <View style={[styles.avatarWrap, { width: cardWidth, height: cardWidth }, picker && { borderWidth: 0 }]}>
        {imageUrl && failedUrl !== imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            onError={() => setFailedUrl(imageUrl)}
            transition={150}
            cachePolicy="memory-disk"
            recyclingKey={`artist-grid-${artist.id}`}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.avatarFallback]}>
            {picker ? <Text style={{ fontSize: cardWidth * 0.27, color: Colors.text, fontFamily: "Inter_700Bold" }}>
              {artist.name.split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join("").toUpperCase()}
            </Text> : <Ionicons name="person" size={cardWidth * 0.38} color={Colors.subtext} />}
          </View>
        )}

        {/* Outer subtle ring border */}
        {!picker && <View style={styles.avatarRing} />}

        {/* Selection State Overlays */}
        {picker ? null : isSelected ? (
          <>
            <View style={styles.selectedOverlay}>
              <View style={styles.checkBadge}>
                <Ionicons name="checkmark" size={16} color="#000000" />
              </View>
            </View>
            <View style={styles.selectedBorder} />
          </>
        ) : selectMode ? (
          <View style={styles.dimOverlay}>
            <View style={styles.unselectedBadge} />
          </View>
        ) : null}

        {/* Verified Badge */}
        {artist.isVerified && !selectMode && !picker && (
          <View style={styles.verifiedDot}>
            <Ionicons name="checkmark-circle" size={16} color={Colors.primary} />
          </View>
        )}
      </View>

      <Text
        style={[
          styles.cardName,
          isSelected && !picker && { color: Colors.primary },
          picker && { color: isSelected ? Colors.primary : Colors.text, fontFamily: isSelected ? "Inter_700Bold" : "Inter_500Medium" },
        ]}
        numberOfLines={2}
      >
        {artist.name}
      </Text>

      {picker && <View style={{ height: 10 }}>
        {isSelected && <Animated.View style={styles.wave} entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(120).reduceMotion(ReduceMotion.System)}>
          {selectionWaveBars.map(({ id, height }) => <View key={id} style={{ width: 2, height, backgroundColor: Colors.primary, borderRadius: 1 }} />)}
        </Animated.View>}
      </View>}
      {!picker && <Text style={styles.cardSub} numberOfLines={1}>
        {artist.dominantLanguage ? artist.dominantLanguage : "Artist"}
      </Text>}
    </Pressable>
  );
});

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  card: {
    alignItems: "center",
    gap: 6,
  },
  wave: { flexDirection: "row", alignItems: "center", gap: 2, height: 10 },
  cardPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.97 }],
  },
  avatarWrap: {
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: Colors.darkMode ? "#16181F" : Colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  avatarRing: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.06)",
  },
  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.darkMode ? "#1C1E26" : Colors.surfaceLight,
    borderRadius: 999,
  },
  selectedOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
  },
  checkBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.primaryFill,
    alignItems: "center",
    justifyContent: "center",
  },
  dimOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.25)",
    borderRadius: 999,
    alignItems: "flex-end",
    padding: 6,
  },
  unselectedBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.6)",
    backgroundColor: "rgba(0, 0, 0, 0.3)",
  },
  selectedBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 999,
    borderWidth: 2.5,
    borderColor: Colors.primary,
  },
  verifiedDot: {
    position: "absolute",
    bottom: 3,
    right: 3,
    backgroundColor: Colors.background,
    borderRadius: 999,
    padding: 1,
  },
  cardName: {
    color: Colors.text,
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
    lineHeight: 17,
    marginTop: 2,
  },
  cardSub: {
    color: Colors.darkMode ? "rgba(255, 255, 255, 0.45)" : Colors.subtext,
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    textTransform: "capitalize",
    marginTop: -2,
  },
}));

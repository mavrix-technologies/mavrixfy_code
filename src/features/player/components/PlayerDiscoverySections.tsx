import { useAppColors } from "@/contexts/AppearanceContext";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { MusicArtwork } from "@/components/MusicArtwork";
import { memo,useCallback } from "react";
import {
ActivityIndicator,
FlatList,
Pressable,
Text,
View,
} from "react-native";

import { getBestImageUrl,type Song } from "@/lib/musicData";
import { useStyles } from "../styles/playerScreenStyles";

export const AboutArtistCard = memo(({
  artistDetails,
  loading,
  darkBackdrop = false,
  onPress,
}: {
  artistDetails: any;
  loading: boolean;
  darkBackdrop?: boolean;
  onPress: () => void;
}) => {
  const Colors = useAppColors();
  const styles = useStyles();
  const useDark = Colors.darkMode || darkBackdrop;
  const lightSurface = useDark && !Colors.darkMode ? { backgroundColor: "#242424", borderColor: "rgba(255, 255, 255, 0.08)" } : null;
  const lightTitle = useDark && !Colors.darkMode ? { color: "#FFFFFF" } : null;
  const lightSubtext = useDark && !Colors.darkMode ? { color: "#A7A7A7" } : null;
  if (loading) {
    return (
      <View style={styles.artistCardContainer}>
        <View style={styles.artistSectionHeader}>
          <Text style={[styles.artistSectionTitle, lightTitle]}>About the Artist</Text>
        </View>
        <View style={[styles.artistProfileCard, lightSurface]}>
          <ActivityIndicator size="small" color={useDark ? "rgba(255,255,255,0.35)" : Colors.subtext} />
          <Text style={[styles.artistLoadingText, lightSubtext]}>Loading artist</Text>
        </View>
      </View>
    );
  }

  if (!artistDetails) return null;

  const imageUrl = artistDetails.image?.length ? getBestImageUrl(artistDetails.image) : "";
  const bioText = artistDetails.bio?.[0]?.text || "";

  return (
    <View style={styles.artistCardContainer}>
      <View style={styles.artistSectionHeader}>
        <Text style={[styles.artistSectionTitle, lightTitle]}>About the Artist</Text>
      </View>

      <Pressable
        style={({ pressed }) => [styles.artistProfileCard, lightSurface, pressed && styles.artistProfilePressed]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`View ${artistDetails.name}`}
      >
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={[styles.artistAvatar, useDark && !Colors.darkMode ? { backgroundColor: "#242424" } : null]}
            contentFit="cover"
            transition={120}
          />
        ) : (
          <View style={[styles.artistAvatar, styles.artistAvatarFallback, useDark && !Colors.darkMode ? { backgroundColor: "#242424" } : null]}>
            <Ionicons name="person" size={28} color={useDark ? "rgba(255,255,255,0.5)" : Colors.subtext} />
          </View>
        )}

        <View style={styles.artistProfileBody}>
          <Text style={[styles.artistProfileName, lightTitle]} numberOfLines={1}>
            {artistDetails.name}
          </Text>
          {bioText ? (
            <Text style={[styles.artistProfileBio, lightSubtext]} numberOfLines={2}>
              {bioText}
            </Text>
          ) : (
            <Text style={[styles.artistProfileSubtext, lightSubtext]} numberOfLines={1}>Artist profile</Text>
          )}
          <View style={styles.artistViewLink}>
            <Text style={[styles.artistViewLinkText, lightSubtext]}>View artist</Text>
            <Ionicons name="chevron-forward" size={14} color={useDark ? "rgba(255,255,255,0.78)" : Colors.subtext} />
          </View>
        </View>
      </Pressable>
    </View>
  );
});

AboutArtistCard.displayName = "AboutArtistCard";

const RELATED_CARD_SNAP_INTERVAL = 170;

export const RelatedSongCard = memo(({ song, darkBackdrop = false, onPress }: { song: Song; darkBackdrop?: boolean; onPress: (song: Song) => void }) => {
  const Colors = useAppColors();
  const styles = useStyles();
  const overrideLight = darkBackdrop && !Colors.darkMode;
  const handlePress = useCallback(() => {
    onPress(song);
  }, [onPress, song]);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.relatedSongCard,
        pressed && styles.relatedSongCardPressed,
      ]}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`Play ${song.title} by ${song.artist}`}
    >
      <MusicArtwork
        uri={song.coverUrl}
        size={154}
        recyclingKey={song.id}
        style={[styles.relatedSongArtwork, overrideLight ? { backgroundColor: "#242424" } : null]}
        contentFit="cover"
        transition={0}
      />
      <View style={styles.relatedSongInfo}>
        <Text style={[styles.relatedSongTitle, overrideLight ? { color: "#FFFFFF" } : null]} numberOfLines={2}>
          {song.title}
        </Text>
        <Text style={[styles.relatedSongArtist, overrideLight ? { color: "#A7A7A7" } : null]} numberOfLines={1}>
          {song.artist}
        </Text>
      </View>
    </Pressable>
  );
});

RelatedSongCard.displayName = "RelatedSongCard";

export const RelatedSongsSection = memo(({
  songs,
  darkBackdrop = false,
  onSongPress,
}: {
  songs: Song[];
  darkBackdrop?: boolean;
  onSongPress: (song: Song) => void;
}) => {
  const Colors = useAppColors();
  const styles = useStyles();
  const renderItem = useCallback(
    ({ item }: { item: Song }) => (
      <RelatedSongCard song={item} darkBackdrop={darkBackdrop} onPress={onSongPress} />
    ),
    [darkBackdrop, onSongPress]
  );

  if (songs.length === 0) return null;

  return (
    <View style={styles.relatedSongsContainer}>
      <View style={styles.artistSectionHeader}>
        <Text style={[styles.artistSectionTitle, darkBackdrop && !Colors.darkMode ? { color: "#FFFFFF" } : null]}>You Might Also Like</Text>
      </View>
      <FlatList
        data={songs}
        keyExtractor={(song) => song.id}
        renderItem={renderItem}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.relatedCardsScroll}
        decelerationRate="fast"
        snapToInterval={RELATED_CARD_SNAP_INTERVAL}
        snapToAlignment="start"
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={3}
      />
    </View>
  );
});

RelatedSongsSection.displayName = "RelatedSongsSection";

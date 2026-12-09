import { displayArtworkUrl } from "@/lib/artworkDisplay";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import type { ArtistCard } from "@/data/providers/ArtistProvider";
import { triggerImpact } from "@/lib/haptics";
import { getBestImageUrl } from "@/lib/musicData";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { memo,useCallback } from "react";
import {
FlatList,
Pressable,
StyleSheet,
Text,
View,
} from "react-native";

const ARTIST_CARD_WIDTH = 104;
const ARTIST_CARD_GAP = 14;

const ArtistItem = memo(function ArtistItem({
  artist,
  onPress,
}: {
  artist: ArtistCard;
  onPress: (artist: ArtistCard) => void;
}) {
  const styles = useStyles();
  const handlePress = useCallback(() => {
    onPress(artist);
  }, [artist, onPress]);

  const imageUrl = displayArtworkUrl(getBestImageUrl(artist.image), ARTIST_CARD_WIDTH);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.artistCard,
        pressed && styles.artistCardPressed,
      ]}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${artist.name} artist profile`}
    >
      <Image
        source={{ uri: imageUrl || undefined }}
        style={styles.artistImage}
        contentFit="cover"
        cachePolicy="memory-disk"
        recyclingKey={artist.id}
        transition={150}
      />
      <Text style={styles.artistName} numberOfLines={1}>
        {artist.name}
      </Text>
      <Text style={styles.artistRole} numberOfLines={1}>
        Artist
      </Text>
    </Pressable>
  );
});

export const HomeArtistsSection = memo(function HomeArtistsSection({
  artists,
}: {
  artists: ArtistCard[];
}) {
  const Colors = useAppColors();
  const styles = useStyles();
  const router = useRouter();

  const handleArtistPress = useCallback(
    (artist: ArtistCard) => {
      void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
      const imageUrl = getBestImageUrl(artist.image);
      router.push({
        pathname: "/artist/[id]",
        params: {
          id: artist.id,
          name: artist.name,
          image: imageUrl || "",
        },
      });
    },
    [router]
  );

  const renderItem = useCallback(
    ({ item }: { item: ArtistCard }) => (
      <ArtistItem artist={item} onPress={handleArtistPress} />
    ),
    [handleArtistPress]
  );

  const keyExtractor = useCallback((item: ArtistCard) => `artist-${item.id}`, []);
  const ItemSeparatorComponent = useCallback(() => <View style={{ width: ARTIST_CARD_GAP }} />, []);
  const getItemLayout = useCallback(
    (_: ArrayLike<ArtistCard> | null | undefined, index: number) => ({
      length: ARTIST_CARD_WIDTH + ARTIST_CARD_GAP,
      offset: (ARTIST_CARD_WIDTH + ARTIST_CARD_GAP) * index,
      index,
    }),
    []
  );

  if (artists.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Featured Artists</Text>
        <Pressable
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="View all artists"
          style={({ pressed }) => [styles.viewAllBtn, pressed && styles.viewAllBtnPressed]}
          onPress={() => {
            void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
            router.push("/artists");
          }}
        >
          <Text style={styles.viewAllText}>View all</Text>
          <Ionicons name="chevron-forward" size={14} color={Colors.primary} />
        </Pressable>
      </View>

      <FlatList
        data={artists}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        horizontal
        nestedScrollEnabled
        directionalLockEnabled
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={ItemSeparatorComponent}
        getItemLayout={getItemLayout}
        initialNumToRender={6}
        maxToRenderPerBatch={5}
        windowSize={5}
        removeClippedSubviews
      />
    </View>
  );
});

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  container: {
    marginVertical: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  title: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: -0.3,
  },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  viewAllBtnPressed: {
    opacity: 0.7,
  },
  viewAllText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.primary,
  },
  listContent: {
    paddingHorizontal: 16,
  },
  artistCard: {
    width: ARTIST_CARD_WIDTH,
    alignItems: "center",
  },
  artistCardPressed: {
    opacity: 0.8,
  },
  artistImage: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.darkMode ? "#161B22" : Colors.surface,
  },
  artistName: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    marginTop: 8,
    textAlign: "center",
  },
  artistRole: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.darkMode ? "rgba(255,255,255,0.6)" : Colors.subtext,
    marginTop: 2,
    textAlign: "center",
  },
}));

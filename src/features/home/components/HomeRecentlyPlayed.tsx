import { createThemedStyles } from "@/contexts/AppearanceContext";
import { triggerImpact } from "@/lib/haptics";
import type { Song } from "@/lib/musicData";
import type { RecentlyPlayedItem } from "@/lib/storage";
import { ImpactFeedbackStyle } from "expo-haptics";
import { MusicArtwork } from "@/components/MusicArtwork";
import { useRouter } from "expo-router";
import { memo, useCallback, useMemo } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

type RecentSongFallback = RecentlyPlayedItem & {
  artist?: string;
  audioUrl?: string;
  duration?: number;
  album?: string;
  genre?: string;
};

const RECENT_CARD_WIDTH = 112;
const RECENT_CARD_GAP = 12;

const RecentCard = memo(function RecentCard({
  item,
  onPress,
}: {
  item: RecentlyPlayedItem;
  onPress: (item: RecentlyPlayedItem) => void;
}) {
  const styles = useStyles();
  const handlePress = useCallback(() => {
    onPress(item);
  }, [item, onPress]);

  const subtitle = useMemo(() => {
    if (item.data && typeof item.data === "object") {
      if (item.data.artist) return item.data.artist;
      if (item.data.subtitle) return item.data.subtitle;
      if (item.data.channelTitle) return item.data.channelTitle;
      if (item.data.author) return item.data.author;
    }
    const fallback = item as RecentSongFallback;
    if (fallback.artist) return fallback.artist;
    return item.type === "song" ? "Song" : "Playlist";
  }, [item]);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.recentCard,
        pressed && styles.recentCardPressed,
      ]}
      onPress={handlePress}
    >
      <MusicArtwork
        uri={item.imageUrl}
        size={RECENT_CARD_WIDTH}
        recyclingKey={item.id}
        style={styles.recentImage}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={0}
      />
      <Text style={styles.recentTitle} numberOfLines={1}>
        {item.name}
      </Text>
      <Text style={styles.recentSubtitle} numberOfLines={1}>
        {subtitle}
      </Text>
    </Pressable>
  );
});

export const HomeRecentlyPlayed = memo(function HomeRecentlyPlayed({
  items,
  playSong,
}: {
  items: RecentlyPlayedItem[];
  playSong: (song: Song, queue?: Song[]) => void;
}) {
  const styles = useStyles();
  const router = useRouter();
  const { width } = useWindowDimensions();

  const handleRecentPress = useCallback(
    (item: RecentlyPlayedItem) => {
      void triggerImpact(ImpactFeedbackStyle.Light);

      if (item.type === "song") {
        let song: Song | null = null;
        if (item.data && typeof item.data === "object" && item.data.id) {
          song = item.data as Song;
        } else {
          const fallback = item as RecentSongFallback;
          song = {
            id: item.id,
            title: item.name || "Unknown Song",
            artist: fallback.artist || "Unknown Artist",
            coverUrl: item.imageUrl || "",
            audioUrl: fallback.audioUrl || "",
            duration: fallback.duration || 0,
            album: fallback.album || "",
            genre: fallback.genre || "",
          };
        }

        if (song?.id) {
          const songQueue = items
            .filter((i): i is RecentlyPlayedItem & { data: Song } =>
              i.type === "song" && Boolean(i.data && typeof i.data === "object" && i.data.id)
            )
            .map((i) => i.data);
          playSong(song, songQueue.length > 0 ? songQueue : [song]);
          return;
        }
      }

      const isJioSaavn = item.type === "jiosaavn-playlist";
      const isYouTube = /^youtube_(?:playlist|album)_/.test(item.id);
      router.push({
        pathname: "/playlist/[id]",
        params: {
          id: item.id,
          jiosaavn: String(isJioSaavn),
          youtube: String(isYouTube),
          album: String(item.id.startsWith("youtube_album_")),
          firestore: String(!isJioSaavn && !isYouTube),
          title: item.name,
          cover: item.imageUrl || "",
        },
      });
    },
    [items, playSong, router]
  );

  const renderItem = useCallback(
    ({ item }: { item: RecentlyPlayedItem }) => (
      <RecentCard item={item} onPress={handleRecentPress} />
    ),
    [handleRecentPress]
  );

  const keyExtractor = useCallback((item: RecentlyPlayedItem) => `recent-${item.id}-${item.type}`, []);
  const ItemSeparatorComponent = useCallback(() => <View style={{ width: RECENT_CARD_GAP }} />, []);
  const getItemLayout = useCallback(
    (_: ArrayLike<RecentlyPlayedItem> | null | undefined, index: number) => ({
      length: RECENT_CARD_WIDTH + RECENT_CARD_GAP,
      offset: (RECENT_CARD_WIDTH + RECENT_CARD_GAP) * index,
      index,
    }),
    []
  );

  if (items.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Recently Played</Text>
        <Pressable onPress={() => router.push("/listening-history" as any)} accessibilityRole="button" accessibilityLabel="Search listening history" hitSlop={10}>
          <Text style={styles.recentSubtitle}>See all</Text>
        </Pressable>
      </View>

      <FlatList
        data={items}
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
        initialNumToRender={Math.max(1, Math.ceil(width / (RECENT_CARD_WIDTH + RECENT_CARD_GAP)))}
        maxToRenderPerBatch={3}
        windowSize={3}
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
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  title: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: -0.3,
  },
  listContent: {
    paddingHorizontal: 16,
  },
  recentCard: {
    width: RECENT_CARD_WIDTH,
  },
  recentCardPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  recentImage: {
    width: RECENT_CARD_WIDTH,
    height: RECENT_CARD_WIDTH,
    borderRadius: 14,
    backgroundColor: Colors.darkMode ? "#161B22" : Colors.surface,
  },
  recentTitle: {
    fontSize: 13,
    lineHeight: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    marginTop: 6,
    letterSpacing: -0.2,
  },
  recentSubtitle: {
    fontSize: 11.5,
    lineHeight: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.darkMode ? "rgba(255, 255, 255, 0.60)" : Colors.subtext,
    marginTop: 2,
  },
}));

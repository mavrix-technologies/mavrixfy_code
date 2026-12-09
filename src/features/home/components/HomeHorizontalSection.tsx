import { createThemedStyles } from "@/contexts/AppearanceContext";
import { homeDisplayText } from "./homeDisplayText";
import { triggerImpact } from "@/lib/haptics";
import type { JioSaavnImage } from "@/lib/musicData";
import * as Haptics from "expo-haptics";
import { MusicArtwork } from "@/components/MusicArtwork";
import { getBestImageUrl } from "@/lib/musicData";
import { useRouter } from "expo-router";
import { memo,useCallback } from "react";
import { HomeRefreshOutline } from "./HomeRefreshOutline";
import {
FlatList,
Pressable,
StyleSheet,
Text,
View,
useWindowDimensions,
} from "react-native";

const CARD_WIDTH = 140;
const CARD_GAP = 14;

export interface HomeCardItem {
  id: string;
  name: string;
  imageUrl?: string;
  image?: JioSaavnImage[];
  subtitle?: string;
  songCount?: number;
  type?: string;
  source?: string;
  url?: string;
}

const HorizontalCard = memo(function HorizontalCard({
  item,
  onPress,
  index,
}: {
  item: HomeCardItem;
  onPress: (item: HomeCardItem) => void;
  index: number;
}) {
  const styles = useStyles();
  const handlePress = useCallback(() => {
    onPress(item);
  }, [item, onPress]);

  const imageUrl = item.imageUrl || getBestImageUrl(item.image || []);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed,
      ]}
      onPress={handlePress}
    >
      <View>
        <MusicArtwork
          uri={imageUrl}
          size={CARD_WIDTH}
          recyclingKey={item.id}
          style={styles.cardImage}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={0}
        />
        <HomeRefreshOutline itemId={item.id} index={index} radius={styles.cardImage.borderRadius} />
      </View>
      <Text style={styles.cardTitle} numberOfLines={1}>
        {homeDisplayText(item.name, "Playlist")}
      </Text>
      {item.subtitle ? (
        <Text style={styles.cardSubtitle} numberOfLines={1}>
          {homeDisplayText(item.subtitle, "Playlist")}
        </Text>
      ) : item.songCount && item.songCount > 0 ? (
        <Text style={styles.cardSubtitle} numberOfLines={1}>
          {item.songCount} {item.songCount === 1 ? "song" : "songs"}
        </Text>
      ) : (
        <Text style={styles.cardSubtitle} numberOfLines={1}>
          {item.type === "album" ? "Album" : item.type === "song" ? "Song" : "Playlist"}
        </Text>
      )}
    </Pressable>
  );
});

export const HomeHorizontalSection = memo(function HomeHorizontalSection({
  title,
  caption,
  items,
  isAlbum = false,
  isFirestore = false,
  onItemPress,
  onSongPress,
}: {
  title: string;
  caption?: string;
  items: HomeCardItem[];
  isAlbum?: boolean;
  isFirestore?: boolean;
  onItemPress?: (item: HomeCardItem) => void;
  onSongPress?: (item: HomeCardItem) => void;
}) {
  const styles = useStyles();
  const router = useRouter();
  const { width } = useWindowDimensions();

  const handleCardPress = useCallback(
    (item: HomeCardItem) => {
      void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
      if (onItemPress) { onItemPress(item); return; }
      const imageUrl = item.imageUrl || getBestImageUrl(item.image || []);
      const isSong = item.type === "song" || Boolean(item.url?.includes("/song/"));
      if (isSong && onSongPress) { onSongPress(item); return; }
      const isAlbumItem = isAlbum || item.type === "album" || Boolean(item.url?.includes("/album/"));

      router.push({
        pathname: "/playlist/[id]",
        params: {
          id: item.id,
          jiosaavn: String(!isFirestore && item.source !== "youtube"),
          youtube: String(item.source === "youtube"),
          album: String(isAlbumItem),
          song: String(isSong),
          type: item.type || (isSong ? "song" : isAlbumItem ? "album" : "playlist"),
          firestore: String(isFirestore || item.source === "firestore"),
          title: item.name,
          cover: imageUrl || "",
          link: item.url || "",
          songCount: String(item.songCount ?? 0),
        },
      });
    },
    [isAlbum, isFirestore, router, onItemPress, onSongPress]
  );

  const renderItem = useCallback(
    ({ item, index }: { item: HomeCardItem; index: number }) => (
      <HorizontalCard item={item} onPress={handleCardPress} index={index} />
    ),
    [handleCardPress]
  );

  const keyExtractor = useCallback((item: HomeCardItem) => `sec-${item.id}`, []);
  const ItemSeparatorComponent = useCallback(() => <View style={styles.separator} />, [styles]);
  const getItemLayout = useCallback(
    (_: ArrayLike<HomeCardItem> | null | undefined, index: number) => ({
      length: CARD_WIDTH + CARD_GAP,
      offset: (CARD_WIDTH + CARD_GAP) * index,
      index,
    }),
    []
  );

  if (items.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{homeDisplayText(title)}</Text>
        {caption && <Text style={styles.cardSubtitle}>{caption}</Text>}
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
        initialNumToRender={Math.max(1, Math.ceil(width / (CARD_WIDTH + CARD_GAP)))}
        maxToRenderPerBatch={2}
        windowSize={3}
        removeClippedSubviews
      />
    </View>
  );
});

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  separator: {
    width: CARD_GAP,
  },
  container: {
    marginVertical: 14,
  },
  header: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: -0.4,
  },
  listContent: {
    paddingHorizontal: 16,
  },
  card: {
    width: CARD_WIDTH,
  },
  cardPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  cardImage: {
    width: CARD_WIDTH,
    height: CARD_WIDTH,
    borderRadius: 16,
    backgroundColor: Colors.darkMode ? "#161B22" : Colors.surface,
  },
  cardTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    marginTop: 8,
    letterSpacing: -0.2,
  },
  cardSubtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.darkMode ? "rgba(255, 255, 255, 0.60)" : Colors.subtext,
    marginTop: 3,
  },
}));

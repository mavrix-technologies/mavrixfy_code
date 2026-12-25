import { homeDisplayText } from "./homeDisplayText";
import EqualizerBars from "@/components/EqualizerBars";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { triggerImpact } from "@/lib/haptics";
import { type Song } from "@/lib/musicData";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { MusicArtwork } from "@/components/MusicArtwork";
import { useRouter } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { usePlaybackRowState } from "@/services/audio/PlaybackEngine";
import { HomeRefreshOutline } from "./HomeRefreshOutline";

function chunkArray<T>(arr: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size));
  }
  return result;
}

const QuickPickItem = memo(function QuickPickItem({
  song,
  accentColor,
  onPress,
  onOptionsPress,
  width,
  index,
}: {
  song: Song;
  accentColor: string;
  onPress: (song: Song) => void;
  onOptionsPress: (song: Song) => void;
  width: number;
  index: number;
}) {
  const Colors = useAppColors();
  const styles = useStyles();
  const { isActive, isPlaying } = usePlaybackRowState(song?.id);

  const handlePress = useCallback(() => {
    onPress(song);
  }, [onPress, song]);

  const handleMorePress = useCallback(() => {
    onOptionsPress(song);
  }, [onOptionsPress, song]);

  return (
    <View style={[styles.quickPickRow, { width }]}>
      <Pressable
        style={({ pressed }) => [
          styles.quickPickMain,
          pressed && styles.quickPickRowPressed,
        ]}
        onPress={handlePress}
      >
        <View>
          <MusicArtwork
            uri={song.coverUrl}
            size={48}
            recyclingKey={song.id}
            style={styles.quickPickCover}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={0}
          />
          <HomeRefreshOutline index={index} radius={styles.quickPickCover.borderRadius} />
        </View>
        <View style={styles.quickPickInfo}>
          <View style={styles.quickPickTitleRow}>
            {isActive && (
              <EqualizerBars
                color={accentColor}
                size={2}
                gap={1.5}
                isPlaying={isPlaying}
              />
            )}
            <Text
              style={[
                styles.quickPickTitle,
                isActive && styles.quickPickTitleActive,
              ]}
              numberOfLines={1}
            >
              {homeDisplayText(song.title, "Song")}
            </Text>
          </View>
          <Text style={styles.quickPickArtist} numberOfLines={1}>
            {homeDisplayText(song.artist, "Artist")}
          </Text>
        </View>
      </Pressable>

      <Pressable
        style={styles.quickPickMore}
        onPress={handleMorePress}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Ionicons
          name="ellipsis-vertical"
          size={18}
          color={Colors.darkMode ? "rgba(255, 255, 255, 0.70)" : Colors.subtext}
        />
      </Pressable>
    </View>
  );
});

export const HomeQuickPicks = memo(function HomeQuickPicks({
  songs,
  playSong,
}: {
  songs: Song[];
  playSong: (song: Song, queue?: Song[]) => void;
}) {
  const Colors = useAppColors();
  const styles = useStyles();
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const columnWidth = useMemo(() => Math.round(Math.min(windowWidth * 0.85, 340)), [windowWidth]);
  const accentColor = Colors.primary;
  const warmedKeyRef = useRef("");

  // Silently warm top 2 Quick Picks on Wi-Fi (respecting Data Saver) so the
  // very first song tap on Home feels instant without wasting cellular data.
  useEffect(() => {
    const candidates = songs.filter((s) => s?.id && (s.source === "youtube" || s.id.startsWith("youtube_"))).slice(0, 2);
    const key = candidates.map((s) => s.id).join(",");
    if (!key || warmedKeyRef.current === key) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      void (async () => {
        try {
          const [network, { getSettings }, { getRequestedQualityPreference }, { resolveYouTubeStream }] = await Promise.all([
            import("expo-network"),
            import("@/lib/storage"),
            import("@/services/audio/PlayerPlaybackResolver"),
            import("@/services/youtube/YouTubeMusic"),
          ]);
          const [state, settings] = await Promise.all([
            network.getNetworkStateAsync(),
            getSettings(),
          ]);
          if (cancelled || settings.dataSaverEnabled || !state.isConnected || state.isInternetReachable === false) return;
          if (state.type !== network.NetworkStateType.WIFI && state.type !== network.NetworkStateType.ETHERNET) return;
          warmedKeyRef.current = key;
          const { lossyQuality, preferJioSaavn } = await getRequestedQualityPreference();
          if (!cancelled) {
            await Promise.allSettled(
              candidates.map((song) => resolveYouTubeStream(song, lossyQuality, preferJioSaavn))
            );
          }
        } catch {
          // Best-effort pre-warm only.
        }
      })();
    }, 1500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [songs]);

  const handleSongPress = useCallback(
    (song: Song) => {
      void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
      playSong(song, songs);
    },
    [playSong, songs]
  );

  const handleOptionsPress = useCallback(
    (song: Song) => {
      void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
      router.push({
        pathname: "/song-options",
        params: {
          song: JSON.stringify(song),
          showDownload: "1",
          canRemove: "0",
          optionContext: "home",
        },
      });
    },
    [router]
  );

  const chunks = useMemo(() => chunkArray(songs, 4), [songs]);

  const renderColumn = useCallback(
    ({ item, index }: { item: Song[]; index: number }) => (
      <View style={{ width: columnWidth, gap: 8 }}>
        {item.map((song, row) => (
          <QuickPickItem
            key={song.id}
            song={song}
            accentColor={accentColor}
            onPress={handleSongPress}
            onOptionsPress={handleOptionsPress}
            width={columnWidth}
            index={index * 4 + row}
          />
        ))}
      </View>
    ),
    [accentColor, columnWidth, handleOptionsPress, handleSongPress]
  );

  const keyExtractor = useCallback((col: Song[], idx: number) => (col[0]?.id ? `col-${col[0].id}` : `col-${idx}`), []);
  const ItemSeparatorComponent = useCallback(() => <View style={{ width: 14 }} />, []);
  const getItemLayout = useCallback(
    (_: ArrayLike<Song[]> | null | undefined, index: number) => ({
      length: columnWidth + 14,
      offset: (columnWidth + 14) * index,
      index,
    }),
    [columnWidth]
  );

  if (songs.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Quick Picks</Text>
      </View>

      <FlatList
        data={chunks}
        keyExtractor={keyExtractor}
        renderItem={renderColumn}
        horizontal
        nestedScrollEnabled
        directionalLockEnabled
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        snapToInterval={columnWidth + 14}
        decelerationRate="fast"
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={ItemSeparatorComponent}
        getItemLayout={getItemLayout}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={3}
        removeClippedSubviews
      />
    </View>
  );
});

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  container: {
    marginTop: 40,
    marginBottom: 18,
  },

  header: {
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  title: {
    fontSize: 18.5,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: -0.2,
  },
  listContent: {
    paddingHorizontal: 16,
  },
  quickPickRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderRadius: 0,
    overflow: "hidden",
  },

  quickPickMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  quickPickRowPressed: {
    opacity: 0.75,
  },
  quickPickCover: {
    width: 44,
    height: 44,
    borderRadius: 6,
    backgroundColor: Colors.darkMode ? "#1C2128" : Colors.surfaceLight,
  },

  quickPickInfo: {
    flex: 1,
    paddingRight: 6,
  },
  quickPickTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  quickPickTitle: {
    fontSize: 13.5,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    flex: 1,
  },
  quickPickTitleActive: {
    color: Colors.primary,
    fontFamily: "Inter_700Bold",
  },
  quickPickArtist: {
    fontSize: 11.5,
    fontFamily: "Inter_400Regular",
    color: Colors.darkMode ? "rgba(255, 255, 255, 0.65)" : Colors.subtext,
    marginTop: 1.5,
  },
  quickPickMore: {
    padding: 6,
  },
}));


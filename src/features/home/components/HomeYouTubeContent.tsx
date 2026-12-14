import { createThemedStyles } from "@/contexts/AppearanceContext";
import { memo, useCallback, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { usePlayerRowActions } from "@/contexts/PlayerContext";
import type { YouTubeHomeSection } from "@/services/youtube/YouTubeMusic";
import { youtubePlaylistPublisher } from "@/services/youtube/YouTubePlaylistIdentity";
import { HomeHorizontalSection, type HomeCardItem } from "./HomeHorizontalSection";
import { homeDisplayText } from "./homeDisplayText";
import { HomeSectionSkeleton } from "./HomeSkeletons";

const regionDisplayNames = Intl.DisplayNames ? new Intl.DisplayNames(["en"], { type: "region" }) : undefined;

export const HomeYouTubeContent = memo(function HomeYouTubeContent({ section }: { section: YouTubeHomeSection }) {
  const { playSong } = usePlayerRowActions();
  const songs = useMemo<HomeCardItem[]>(() => section.songs.map(song => ({
    id: song.id, name: song.title, imageUrl: song.coverUrl,
    subtitle: song.youtubePublisher && song.artist !== song.youtubePublisher
      ? `${homeDisplayText(song.artist, "Artist")} · ${song.youtubePublisher}`
      : homeDisplayText(song.artist, "Artist"),
    type: "song", source: "youtube",
  })), [section.songs]);
  const playlists = useMemo<HomeCardItem[]>(() => section.playlists.map(item => ({
    ...item, imageUrl: item.coverUrl, subtitle: homeDisplayText(item.kind === "album" ? item.description || "Album" : youtubePlaylistPublisher(item).label, item.kind === "album" ? "Album" : "Playlist"), type: item.kind === "album" ? "album" : "playlist",
  })), [section.playlists]);
  const items = useMemo(() => {
    const combined: HomeCardItem[] = [];
    for (let i = 0; i < Math.max(songs.length, playlists.length); i++) {
      if (playlists[i]) combined.push(playlists[i]);
      if (songs[i]) combined.push(songs[i]);
    }
    return combined;
  }, [songs, playlists]);
  const handleSong = useCallback((item: HomeCardItem) => {
    const song = section.songs.find(song => song.id === item.id);
    if (song) void playSong(song, section.songs);
  }, [section.songs, playSong]);
  const caption = section.id === "youtube-for-you" ? "Based on your recent listening" : undefined;
  return <HomeHorizontalSection title={homeDisplayText(section.title)} caption={caption} items={items} onSongPress={handleSong} />;
});

export const HomeYouTubeStatus = memo(function HomeYouTubeStatus({ hasFeed, loading, failed, online, onRetry, emptyMessage }: {
  hasFeed: boolean; loading: boolean; failed: boolean; online: boolean; onRetry: () => void; emptyMessage?: string;
}) {
  const styles = useStyles();
  if (hasFeed && !failed) return emptyMessage ? <View style={styles.notice}><Text style={styles.message}>{emptyMessage}</Text></View> : null;
  if (!hasFeed && loading) return <HomeSectionSkeleton />;
  if (!failed && online) return null;
  return <View style={styles.notice}>
    <Text style={styles.message}>{online ? "Recommendations could not load right now." : "Connect to load recommendations."}</Text>
    {online && <Pressable accessibilityRole="button" onPress={onRetry} disabled={loading} hitSlop={10}><Text style={styles.retry}>{loading ? "Loading…" : "Retry"}</Text></Pressable>}
  </View>;
});

export function HomePlaylistRegion({ country, hasPlaylists, message, locating, loading, online, onLocate, onRetry }: {
  country: string;
  hasPlaylists: boolean;
  message?: string;
  locating: boolean;
  loading: boolean;
  online: boolean;
  onLocate: () => void;
  onRetry: () => void;
}) {
  const styles = useStyles();
  const countryName = regionDisplayNames ? regionDisplayNames.of(country) : country;
  return <View>
    <View style={styles.notice}>
      {message && <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>}
      {!hasPlaylists && !loading && <>
        <Text style={styles.message}>{online ? "No playlists available right now." : "Connect to load playlists."}</Text>
        {online && <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={10}>
          <Text style={styles.retry}>Retry playlists</Text>
        </Pressable>}
      </>}
      <Pressable accessibilityRole="button" accessibilityHint={`Current playlist region is ${countryName || country}`}
        onPress={onLocate} disabled={!online || locating} hitSlop={10}>
        <Text style={styles.retry}>{locating ? "Finding your country…" : "Use my location"}</Text>
      </Pressable>
    </View>
    {loading && !hasPlaylists && <HomeSectionSkeleton />}
  </View>;
}
const useStyles = createThemedStyles(Colors => StyleSheet.create({
  notice: { paddingHorizontal: 16, paddingVertical: 14, gap: 8 },
  message: { color: Colors.darkMode ? "rgba(255,255,255,0.6)" : Colors.subtext, fontFamily: "Inter_400Regular", fontSize: 13 },
  retry: { color: Colors.text, fontFamily: "Inter_600SemiBold", fontSize: 14 },
}));

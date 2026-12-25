import { memo, useCallback, useMemo, useSyncExternalStore } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { MusicArtwork } from "@/components/MusicArtwork";
import type { Song } from "@/lib/musicData";
import { useSongLyrics } from "@/components/yumaLyrics/useSongLyrics";
import { toYumaDocument } from "@/components/yumaLyrics/lyricsDocument";
import { YumaKaraokeView } from "@/components/yumaLyrics/YumaKaraokeView";
import { getPlaybackProgressSnapshot, subscribePlaybackProgress } from "@/services/audio/playbackProgressStore";
import { useAppIsActive } from "@/lib/appActivity";
import { unescapeHtml } from "@/utils/stringUtils";
import QueueSleepTimer from "./QueueSleepTimer";

export type StandByView = "controls" | "lyrics" | "queue" | "timer";
interface ContentProps {
  view: Exclude<StandByView, "controls">; song: Song; queue: Song[]; queueIndex: number; isPlaying: boolean;
  onSeek: (ratio: number) => void; onPlayQueueSong: (song: Song) => void; onTouchActivity: () => void; onBack: () => void;
}
const idleSubscription = () => () => {};

export const StandByContent = memo(function StandByContent(props: ContentProps) {
  if (props.view === "lyrics") return <LiveLyrics key={props.song.id} {...props} />;
  if (props.view === "timer") return <QueueSleepTimer embedded primaryColor="#fff" secondaryColor="rgba(255,255,255,0.65)" onBack={props.onBack} />;
  return <UpcomingTracks {...props} />;
});

const LiveLyrics = memo(function LiveLyrics({ song, isPlaying, onSeek, onTouchActivity }: ContentProps) {
  const { lyricsData, loading } = useSongLyrics(song);
  const document = useMemo(() => lyricsData ? toYumaDocument(lyricsData) : null, [lyricsData]);
  const foreground = useAppIsActive();
  const progress = useSyncExternalStore(foreground && lyricsData?.synced ? subscribePlaybackProgress : idleSubscription,
    getPlaybackProgressSnapshot, getPlaybackProgressSnapshot);
  const seek = useCallback((seconds: number) => {
    const total = progress.duration > 0 ? progress.duration / 1000 : song.duration;
    if (!lyricsData?.synced || !Number.isFinite(seconds) || !Number.isFinite(total) || total <= 0) return;
    onTouchActivity();
    onSeek(Math.max(0, Math.min(1, seconds / total)));
  }, [lyricsData?.synced, progress.duration, song.duration, onSeek, onTouchActivity]);
  if (loading) return <View style={styles.empty}><ActivityIndicator color="white" /></View>;
  if (!document?.lines.length) return <View style={styles.empty}><Text style={styles.muted}>No Romanized lyrics available for this song</Text></View>;
  return <YumaKaraokeView document={document} sessionKey={song.id} currentPositionSeconds={progress.positionMillis / 1000}
    isPlaying={isPlaying && foreground} accentColor="#FFFFFF" onSeek={seek} />;
});

const UpcomingTrackRow = memo(function UpcomingTrackRow({
  item,
  onTouchActivity,
  onPlayQueueSong,
}: {
  item: Song;
  onTouchActivity: () => void;
  onPlayQueueSong: (song: Song) => void;
}) {
  const handlePress = useCallback(() => {
    onTouchActivity();
    onPlayQueueSong(item);
  }, [item, onPlayQueueSong, onTouchActivity]);

  return (
    <Pressable
      style={styles.queueRow}
      accessibilityRole="button"
      accessibilityLabel={"Play " + unescapeHtml(item.title)}
      onPress={handlePress}
    >
      <MusicArtwork uri={item.coverUrl} size={42} style={styles.queueCover} />
      <View style={styles.queueText}>
        <Text numberOfLines={1} style={styles.queueTitle}>{unescapeHtml(item.title)}</Text>
        <Text numberOfLines={1} style={styles.muted}>{unescapeHtml(item.artist)}</Text>
      </View>
    </Pressable>
  );
});

const upcomingKeyExtractor = (song: Song, index: number) => song.id + ":" + index;

const UpcomingTracks = memo(function UpcomingTracks({ queue, queueIndex, onPlayQueueSong, onTouchActivity }: ContentProps) {
  const upcoming = useMemo(() => queue.slice(Math.max(0, queueIndex + 1)), [queue, queueIndex]);
  const renderItem = useCallback(
    ({ item }: { item: Song }) => (
      <UpcomingTrackRow item={item} onTouchActivity={onTouchActivity} onPlayQueueSong={onPlayQueueSong} />
    ),
    [onPlayQueueSong, onTouchActivity]
  );

  return <FlatList data={upcoming} keyExtractor={upcomingKeyExtractor}
    showsVerticalScrollIndicator={false} initialNumToRender={5} maxToRenderPerBatch={5} windowSize={5}
    contentInsetAdjustmentBehavior="never" onScrollBeginDrag={onTouchActivity}
    renderItem={renderItem}
    ListEmptyComponent={<View style={styles.empty}><Text style={styles.muted}>You’re at the end of the queue.</Text></View>} />;
});
const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  muted: { color: "rgba(255,255,255,0.65)", fontSize: 14, lineHeight: 20 },
  queueRow: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12 },
  queueCover: { width: 42, height: 42, borderRadius: 6 },
  queueText: { flex: 1, minWidth: 0 },
  queueTitle: { color: "white", fontSize: 15, fontWeight: "600", marginBottom: 3 },
});

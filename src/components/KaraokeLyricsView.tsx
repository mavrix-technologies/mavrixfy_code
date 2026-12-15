import type { Song } from '@/lib/musicData';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import { memo, useMemo } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { getSpotifyLyricsBg } from './karaokeLyricsUtils';
import { styles } from './styles/karaokeLyricsStyles';
import { YumaKaraokeView } from './yumaLyrics/YumaKaraokeView';
import { toYumaDocument } from './yumaLyrics/lyricsDocument';
import { useSongLyrics } from './yumaLyrics/useSongLyrics';

export { FullscreenKaraokeModal } from './FullscreenKaraokeModal';
export { getSpotifyLyricsBg } from './karaokeLyricsUtils';

interface KaraokeLyricsViewProps {
  song: Song | null;
  currentPositionSeconds: number;
  durationSeconds?: number;
  isPlaying?: boolean;
  onTogglePlay?: () => void;
  onSeek: (seconds: number) => void;
  accentColor?: string;
  onToggleFullScreen?: () => void;
}

export const KaraokeLyricsView = memo(function KaraokeLyricsView({ song, currentPositionSeconds,
  isPlaying = false, onSeek, accentColor, onToggleFullScreen }: KaraokeLyricsViewProps) {
  const { lyricsData, loading } = useSongLyrics(song);
  const document = useMemo(() => lyricsData ? toYumaDocument(lyricsData) : null, [lyricsData]);
  if (!song) return null;
  const backgroundColor = getSpotifyLyricsBg(accentColor, song.title || song.id);
  return <View style={[styles.spotifyCardContainer, { backgroundColor }]}>
    <Pressable onPress={onToggleFullScreen} accessibilityRole="button" accessibilityLabel="Open full-screen lyrics" style={styles.spotifyCardHeader}>
      <Text style={styles.spotifyCardHeaderTitle}>Synced lyrics</Text>
      <MaterialIcons name="lyrics" size={22} color="#FFFFFF" />
    </Pressable>
    {loading ? <View style={styles.spotifyCardLoading}>
      <ActivityIndicator size="small" color="#FFFFFF" /><Text style={styles.spotifyCardSubtext}>Loading lyrics...</Text>
    </View> : document && document.lines.length ?
      <View style={{ height: 160, marginBottom: 16 }}>
        <YumaKaraokeView document={document} sessionKey={song.id} currentPositionSeconds={currentPositionSeconds}
          isPlaying={isPlaying} onSeek={onSeek} compact />
      </View> : <View style={styles.spotifyCardLoading}>
        <Ionicons name="musical-notes-outline" size={22} color="rgba(255,255,255,0.4)" />
        <Text style={styles.spotifyCardSubtext}>No Romanized lyrics available for this song</Text>
      </View>}
    <View style={styles.spotifyCardFooter}>
      <Pressable android_disableSound onPress={onToggleFullScreen} style={({ pressed }) => [styles.spotifyShowLyricsPill, pressed && styles.spotifyShowLyricsPillPressed]}>
        <Text style={styles.spotifyShowLyricsText}>Show lyrics</Text>
      </Pressable>
    </View>
  </View>;
});

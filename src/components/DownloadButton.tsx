/**
 * Download Button Component
 * 
 * Shows download/delete button for native/JioSaavn songs
 * Supports offline playback
 */

import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { useDownloads,useSongDownload } from '@/contexts/DownloadContext';
import { formatBytes } from '@/lib/downloads/storagePolicy';
import { triggerImpact } from '@/lib/haptics';
import type { Song } from '@/lib/musicData';
import { requestDownloadWithRewardedAd } from '@/services/ads/rewardedDownloadAdService';
import { resolvePlaybackUrlWithDetails, withResolvedPlaybackUrl } from '@/services/audio/PlayerPlaybackResolver';
import { isYouTubeSong } from '@/services/youtube/YouTubeMusic';
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { ActivityIndicator,Alert,Pressable,StyleSheet,Text,View } from 'react-native';

interface DownloadButtonProps {
  song: Song;
  size?: number;
  color?: string;
  onDownloadComplete?: (localUri: string) => void;
  onDownloadDeleted?: () => void;
  style?: any;
  showLabel?: boolean;
}

export default function DownloadButton({
  song,
  size = 24,
  color: colorProp,
  onDownloadDeleted,
  style,
  showLabel = false,
}: DownloadButtonProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const color = colorProp ?? Colors.text;
  const { downloadSong, removeDownload } = useDownloads();
  const [isPreparing, setIsPreparing] = useState(false);
  const download = useSongDownload(song.id);

  const isDownloaded = download?.status === 'completed';
  const isDownloading =
    isPreparing ||
    download?.status === 'downloading' ||
    download?.status === 'queued' ||
    download?.status === 'waiting_for_wifi' ||
    download?.status === 'waiting_for_charging';

  const progress = (download?.progress ?? 0) / 100;

  async function handleDownload() {
    if (isDownloading) return;

    setIsPreparing(true);
    try {
      let targetSong = song;
      if (!isYouTubeSong(targetSong) && !targetSong.downloadUrl && !targetSong.audioUrl) {
        try {
          const resolved = await resolvePlaybackUrlWithDetails(targetSong);
          if (resolved?.url) {
            targetSong = withResolvedPlaybackUrl(targetSong, resolved.url);
          }
        } catch {
          // Fall through
        }
      }

      const estimatedBytes = (targetSong.duration || 0) * 25_000;
      const sizeLabel = estimatedBytes > 0 ? `~${formatBytes(estimatedBytes)}` : 'unknown size';

      setIsPreparing(false);

      Alert.alert(
        'Download Song',
        `Download "${targetSong.title}" for offline playback?\n\nSize: ${sizeLabel}`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Download',
            onPress: async () => {
              try {
                const allowed = await requestDownloadWithRewardedAd(targetSong.title);
                if (!allowed) return;

                const res = await downloadSong(targetSong);
                if (!res.ok) {
                  Alert.alert('Download Failed', res.reason || 'Could not queue download');
                }
              } catch (err: any) {
                Alert.alert('Download Failed', err.message || 'An error occurred');
              }
            }
          }
        ]
      );
    } catch (err: any) {
      setIsPreparing(false);
      Alert.alert('Download Failed', err.message || 'An error occurred');
    }
  }

  async function handleDeleteDownload() {
    Alert.alert(
      'Delete Download',
      `Remove "${song.title}" from downloads?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await removeDownload(song.id);
            onDownloadDeleted?.();
          }
        }
      ]
    );
  }

  return (
    <Pressable
      onPress={() => {
        void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
        if (isDownloaded) {
          void handleDeleteDownload();
        } else {
          void handleDownload();
        }
      }}
      disabled={isDownloading}
      style={({ pressed }) => [
        showLabel ? styles.rowButton : styles.button,
        pressed && styles.buttonPressed,
        style,
      ]}
    >
      <View style={showLabel ? styles.iconContainer : null}>
        {isDownloading ? (
          <View style={styles.progressContainer}>
            <ActivityIndicator size="small" color={Colors.primary} />
            {progress > 0 && (
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
              </View>
            )}
          </View>
        ) : (
          <Ionicons
            name={isDownloaded ? "checkmark-circle" : "arrow-down-circle-outline"}
            size={size}
            color={isDownloaded ? Colors.primary : color}
          />
        )}
      </View>
      {showLabel && (
        <Text style={[styles.rowText, isDownloaded && styles.labelActive]}>
          {isDownloading
            ? "Downloading..."
            : isDownloaded
            ? "Downloaded"
            : "Download"}
        </Text>
      )}
    </Pressable>
  );
}

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  button: {
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rowButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  iconContainer: {
    width: 32,
    marginRight: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    color: Colors.text,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_400Regular',
  },
  labelActive: {
    color: Colors.primary,
  },
  buttonPressed: {
    opacity: 0.6,
  },
  progressContainer: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressBar: {
    position: 'absolute',
    bottom: -4,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: Colors.darkMode ? 'rgba(255, 255, 255, 0.2)' : Colors.cardBorderStrong,
    borderRadius: 1,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.primaryFill,
    borderRadius: 1,
  },
}));

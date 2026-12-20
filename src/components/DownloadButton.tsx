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
import { resolveAudioStreamWithQuality, type Song } from '@/lib/musicData';
import { requestDownloadWithRewardedAd } from '@/services/ads/rewardedDownloadAdService';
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
  const { downloadSong, removeDownload, preferences } = useDownloads();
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

  function handleDownload() {
    if (isDownloading) return;
    const selection = isYouTubeSong(song) ? null : resolveAudioStreamWithQuality(song.downloadUrl, preferences.quality);
    const estimatedBytes = (selection?.bitrate ?? 0) * 125 * song.duration;
    const sizeLabel = estimatedBytes > 0 ? `Estimated size: ${formatBytes(estimatedBytes)}` : 'Size appears once the download starts.';
    Alert.alert(
        'Download Song',
        `Download "${song.title}" for offline playback?\n\n${sizeLabel}`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Download',
            onPress: async () => {
              setIsPreparing(true);
              try {
                const allowed = await requestDownloadWithRewardedAd(song.title);
                if (!allowed) return;

                const res = await downloadSong(song);
                if (!res.ok) {
                  Alert.alert('Download Failed', res.reason || 'Could not queue download');
                }
              } catch (err: any) {
                Alert.alert('Download Failed', err.message || 'An error occurred');
              } finally {
                setIsPreparing(false);
              }
            }
          }
        ]
    );
  }

  const transferred = download?.bytesDownloaded ?? 0;
  const total = download?.totalBytes ?? 0;
  const speed = download?.transferBytesPerSecond ?? 0;
  const transferLabel = [
    transferred > 0 ? `${formatBytes(transferred)}${total > 0 ? ` / ${formatBytes(total)}` : ''}` : null,
    speed > 0 ? `${formatBytes(speed)}/s` : null,
  ].filter(Boolean).join(' · ');
  const label = download?.status === 'waiting_for_wifi' ? 'Waiting for Wi-Fi'
    : download?.status === 'waiting_for_charging' ? 'Waiting for charging'
    : download?.status === 'queued' ? 'Queued'
    : download?.status === 'downloading' ? transferLabel || 'Downloading…'
    : isPreparing ? 'Preparing download…'
    : isDownloaded ? (download.fileSizeBytes ? `Downloaded · ${formatBytes(download.fileSizeBytes)}` : 'Downloaded')
    : 'Download';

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
      accessibilityRole="button"
      accessibilityLabel={label}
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
          {label}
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

import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { useDownloads } from "@/contexts/DownloadContext";
import { formatBytes } from "@/lib/downloads/storagePolicy";
import { triggerImpact } from "@/lib/haptics";
import { type AppSettings } from "@/lib/storage";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ImpactFeedbackStyle } from "expo-haptics";
import { useCallback } from "react";
import { Alert,Pressable,StyleSheet,Switch,Text,View } from "react-native";
import {
DOWNLOAD_QUALITY_OPTIONS,
MINI_PLAYER_OPTIONS,
QUALITY_OPTIONS,
SMART_AUTOPLAY_OPTIONS,
VIDEO_QUALITY_OPTIONS,
} from "../constants/settingsConstants";
import { SegmentPicker } from "./SettingsUIComponents";
import { MusicLanguagePicker } from "@/components/MusicLanguagePicker";

interface ProfilePlaybackSectionProps {
  section: "streaming-downloads" | "playback" | "controls";
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onQualityChange: (value: AppSettings["streamingQuality"], reapply?: boolean) => Promise<void>;
  loadingQuality?: AppSettings["streamingQuality"] | null;
}

export function ProfilePlaybackSection({
  section,
  settings,
  updateSettings,
  onQualityChange,
  loadingQuality,
}: ProfilePlaybackSectionProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const handleDataSaverToggle = useCallback(
    async (enabled: boolean) => {
      await updateSettings({ dataSaverEnabled: enabled, videoBackgroundQuality: enabled ? "low" : "auto" });
      await onQualityChange(settings.streamingQuality, true);
    },
    [onQualityChange, updateSettings, settings.streamingQuality]
  );

  const { storageSummary, removeAllDownloads } = useDownloads();

  const handleConfirmClearDownloads = useCallback(() => {
    const totalBytes = storageSummary?.totalDownloadedBytes || 0;
    const formatted = totalBytes > 0 ? ` (${formatBytes(totalBytes)})` : "";

    void triggerImpact(ImpactFeedbackStyle.Medium);

    Alert.alert(
      "Delete All Downloads",
      `Are you sure you want to delete all offline downloaded songs${formatted}? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete All",
          style: "destructive",
          onPress: async () => {
            void triggerImpact(ImpactFeedbackStyle.Heavy);
            await removeAllDownloads();
          },
        },
      ]
    );
  }, [storageSummary?.totalDownloadedBytes, removeAllDownloads]);

  return (
    <>
      {section === "streaming-downloads" && (
        <View style={styles.sectionGroup}>
        {/* Streaming Quality */}
        <View style={styles.groupBlock}>
          <View style={styles.blockHeader}>
            <View style={styles.blockTitleRow}>
              <Ionicons name="musical-notes-outline" size={21} color={Colors.darkMode ? "rgba(255, 255, 255, 0.7)" : Colors.subtext} />
              <Text style={styles.blockTitle}>Streaming Quality</Text>
            </View>
          </View>
          <SegmentPicker
            options={QUALITY_OPTIONS}
            value={settings.streamingQuality}
            loadingValue={loadingQuality}
            onChange={onQualityChange}
          />
          {settings.streamingQuality === "lossless" && (
            <Text style={styles.rowSubtitle}>
              {settings.dataSaverEnabled ? "Data Saver is using Low for streaming." : "Streams FLAC when available and uses a compatible format for other tracks."}
            </Text>
          )}
        </View>

        {/* Download Quality */}
        <View style={[styles.groupBlock, styles.blockDivider]}>
          <View style={styles.blockHeader}>
            <View style={styles.blockTitleRow}>
              <Ionicons name="cloud-download-outline" size={21} color={Colors.darkMode ? "rgba(255, 255, 255, 0.7)" : Colors.subtext} />
              <Text style={styles.blockTitle}>Download Quality</Text>
            </View>
          </View>
          <SegmentPicker
            options={DOWNLOAD_QUALITY_OPTIONS}
            value={settings.downloadQuality}
            onChange={(val) => updateSettings({ downloadQuality: val })}
          />
          {settings.downloadQuality === "lossless" && (
            <Text style={styles.rowSubtitle}>Downloads FLAC when the track allows it.</Text>
          )}
        </View>

        {/* Download on Wi-Fi Only */}
        <View style={[styles.row, styles.rowDivider]}>
          <Ionicons name="wifi-outline" size={22} color={Colors.darkMode ? "rgba(255, 255, 255, 0.7)" : Colors.subtext} style={styles.rowIcon} />
          <View style={styles.rowTextCol}>
            <Text style={styles.rowTitle}>Download on Wi-Fi Only</Text>
            <Text style={styles.rowSubtitle}>Avoid consuming mobile cellular data</Text>
          </View>
          <Switch
            value={settings.downloadWifiOnly}
            onValueChange={(v) => updateSettings({ downloadWifiOnly: v })}
            trackColor={{ false: "rgba(255, 255, 255, 0.1)", true: Colors.primary }}
            thumbColor={Colors.text}
          />
        </View>

        {/* Delete All Downloads */}
        <Pressable
          style={({ pressed }) => [styles.row, styles.rowDivider, pressed && styles.rowPressed]}
          onPress={handleConfirmClearDownloads}
          accessibilityRole="button"
          accessibilityLabel="Delete all downloaded songs"
        >
          <Ionicons name="trash-outline" size={22} color={Colors.error} style={styles.rowIcon} />
          <View style={styles.rowTextCol}>
            <Text style={[styles.rowTitle, { color: Colors.error }]}>Delete All Downloads</Text>
            <Text style={styles.rowSubtitle}>
              {storageSummary && storageSummary.totalDownloadedBytes > 0
                ? `${formatBytes(storageSummary.totalDownloadedBytes)} offline storage`
                : "Remove all offline songs from device"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.darkMode ? "rgba(255, 255, 255, 0.3)" : Colors.subtext} />
        </Pressable>

        {/* Data Saver Mode */}
        <View style={styles.row}>
          <Ionicons name="speedometer-outline" size={22} color={Colors.darkMode ? "rgba(255, 255, 255, 0.7)" : Colors.subtext} style={styles.rowIcon} />
          <View style={styles.rowTextCol}>
            <Text style={styles.rowTitle}>Data Saver Mode</Text>
            <Text style={styles.rowSubtitle}>Reduces audio and video bandwidth usage</Text>
          </View>
          <Switch
            value={settings.dataSaverEnabled}
            onValueChange={handleDataSaverToggle}
            trackColor={{ false: "rgba(255, 255, 255, 0.1)", true: Colors.primary }}
            thumbColor={Colors.text}
          />
        </View>
        </View>
      )}

      {section === "playback" && (
        <View style={styles.sectionGroup}>
        <View style={styles.row}>
          <Ionicons name="musical-note-outline" size={22} color={Colors.darkMode ? "rgba(255,255,255,0.7)" : Colors.subtext} style={styles.rowIcon} />
          <View style={styles.rowTextCol}>
            <Text style={styles.rowTitle}>Original sound</Text>
            <Text style={styles.rowSubtitle}>Bypass Mavrixfy EQ and compression. Saved presets are preserved.</Text>
          </View>
          <Switch value={Boolean(settings.originalSoundEnabled)} onValueChange={value => { void updateSettings({ originalSoundEnabled: value }); }}
            accessibilityLabel="Original sound" trackColor={{ false: "rgba(255,255,255,0.1)", true: Colors.primary }} thumbColor={Colors.text} />
        </View>
        {/* Video Background */}
        <View style={styles.groupBlock}>
          <View style={styles.blockHeader}>
            <View style={styles.blockTitleRow}>
              <Ionicons name="videocam-outline" size={21} color={Colors.darkMode ? "rgba(255, 255, 255, 0.7)" : Colors.subtext} />
              <Text style={styles.blockTitle}>Video Background</Text>
            </View>
            <Switch
              value={settings.ambientBackdropEnabled}
              onValueChange={(v) => updateSettings({ ambientBackdropEnabled: v })}
              trackColor={{ false: "rgba(255, 255, 255, 0.1)", true: Colors.primary }}
              thumbColor={Colors.text}
            />
          </View>
          {settings.ambientBackdropEnabled && (
            <View style={styles.subSegmentWrapper}>
              <SegmentPicker
                options={VIDEO_QUALITY_OPTIONS}
                value={settings.videoBackgroundQuality}
                onChange={(val) => updateSettings({ videoBackgroundQuality: val })}
              />
            </View>
          )}
        </View>

        {/* Smart Autoplay */}
        <View style={[styles.groupBlock, styles.blockDivider]}>
          <View style={styles.blockHeader}>
            <View style={styles.blockTitleRow}>
              <Ionicons name="infinite-outline" size={21} color={Colors.darkMode ? "rgba(255, 255, 255, 0.7)" : Colors.subtext} />
              <Text style={styles.blockTitle}>Smart Autoplay</Text>
            </View>
            <Switch
              value={settings.smartAutoplayEnabled}
              onValueChange={(v) => updateSettings({ smartAutoplayEnabled: v })}
              trackColor={{ false: "rgba(255, 255, 255, 0.1)", true: Colors.primary }}
              thumbColor={Colors.text}
            />
          </View>
          {settings.smartAutoplayEnabled && (
            <View style={styles.subSegmentWrapper}>
              <SegmentPicker
                options={SMART_AUTOPLAY_OPTIONS}
                value={settings.smartAutoplayMode}
                onChange={(val) => updateSettings({ smartAutoplayMode: val })}
              />
            </View>
          )}
        </View>

        {/* Music Languages */}
        <View style={[styles.groupBlock, styles.blockDivider]}>
          <MusicLanguagePicker
            selected={settings.preferredLanguages}
            onChange={(preferredLanguages) => void updateSettings({ preferredLanguages })}
          />
        </View>

        </View>
      )}

      {section === "controls" && (
        <View style={styles.sectionGroup}>
        {/* Mini Player Control */}
        <View style={styles.groupBlock}>
          <View style={styles.blockHeader}>
            <View style={styles.blockTitleRow}>
              <Ionicons name="browsers-outline" size={21} color={Colors.darkMode ? "rgba(255, 255, 255, 0.7)" : Colors.subtext} />
              <Text style={styles.blockTitle}>Mini Player Action</Text>
            </View>
          </View>
          <SegmentPicker
            options={MINI_PLAYER_OPTIONS}
            value={settings.miniPlayerSecondaryControl}
            onChange={(val) => updateSettings({ miniPlayerSecondaryControl: val })}
          />
        </View>

        {/* Haptics */}
        <View style={[styles.row, styles.rowDivider]}>
          <Ionicons name="phone-portrait-outline" size={22} color={Colors.darkMode ? "rgba(255, 255, 255, 0.7)" : Colors.subtext} style={styles.rowIcon} />
          <View style={styles.rowTextCol}>
            <Text style={styles.rowTitle}>Haptic Feedback</Text>
            <Text style={styles.rowSubtitle}>Vibration response on controls and gestures</Text>
          </View>
          <Switch
            value={settings.hapticsEnabled}
            onValueChange={(v) => updateSettings({ hapticsEnabled: v })}
            trackColor={{ false: "rgba(255, 255, 255, 0.1)", true: Colors.primary }}
            thumbColor={Colors.text}
          />
        </View>
        </View>
      )}
    </>
  );
}

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  sectionGroup: {
    borderRadius: 16,
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.04)" : Colors.surfaceLight,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.darkMode ? "rgba(255, 255, 255, 0.08)" : Colors.cardBorder,
    overflow: "hidden",
  },
  groupBlock: {
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  blockDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.darkMode ? "rgba(255, 255, 255, 0.07)" : Colors.cardBorder,
  },
  blockHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  blockTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  blockTitle: {
    color: Colors.text,
    fontSize: 15.5,
    fontFamily: "Inter_600SemiBold",
  },
  subSegmentWrapper: {
    marginTop: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 16,
    minHeight: 56,
  },
  rowPressed: {
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.05)" : Colors.surfaceLight,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.darkMode ? "rgba(255, 255, 255, 0.07)" : Colors.cardBorder,
  },
  rowIcon: {
    marginRight: 14,
  },
  rowTextCol: {
    flex: 1,
    marginRight: 8,
  },
  rowTitle: {
    color: Colors.text,
    fontSize: 15.5,
    fontFamily: "Inter_500Medium",
  },
  rowSubtitle: {
    color: Colors.darkMode ? "rgba(255, 255, 255, 0.42)" : Colors.subtext,
    fontSize: 12.5,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
}));

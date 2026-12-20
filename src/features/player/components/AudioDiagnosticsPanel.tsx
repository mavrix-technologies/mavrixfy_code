import { createThemedStyles } from "@/contexts/AppearanceContext";
import { useCallback, useEffect, useState } from "react";
import { FlatList, type ListRenderItemInfo, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { getSettings, subscribeSettings, type AppSettings } from "@/lib/storage";
import type { Song } from "@/lib/musicData";
import type { PlaybackQualityState } from "@/types/playbackTypes";
import { audioCodecLabel, audioQualityNames, type describeActiveAudio } from "@/services/audio/audioDiagnostics";

type DiagnosticRow = [string, string];
const diagnosticKeyExtractor = ([name]: DiagnosticRow) => name;

export function AudioDiagnosticsPanel({ visible, onClose, song, quality, details }: {
  visible: boolean; onClose: () => void; song: Song | null; quality: PlaybackQualityState;
  details: ReturnType<typeof describeActiveAudio>;
}) {
  const styles = useStyles();
  const native = details.native;
  const [settings, setSettings] = useState<AppSettings | null>(null);
  useEffect(() => {
    if (!visible) return;
    let active = true;
    let settingsChanged = false;
    const unsub = subscribeSettings(value => { settingsChanged = true; if (active) setSettings(value); });
    void getSettings().then(value => { if (active && !settingsChanged) setSettings(value); }).catch(() => {});
    return () => { active = false; unsub(); };
  }, [visible]);
  const toggleLabel = (value?: boolean) => value === undefined ? "Unknown" : value ? "On" : "Off";
  const positive = (value?: number, unit = "") => value && value > 0 ? `${value}${unit}` : "Unknown";
  const streamInfo = details.resolved?.flacStreamInfo;
  const verifiedFlac = native?.codec ? audioCodecLabel(native.codec) === "FLAC" : Boolean(streamInfo);
  const sampleRate = native && (native.sampleRate ?? 0) > 0 ? native.sampleRate : streamInfo?.sampleRate;
  const bitDepth = native?.bitDepth || streamInfo?.bitDepth;
  const requested = settings?.streamingQuality ?? quality.requested;
  const applied = details.resolved?.effective;
  const catalog = song?.source === "youtube" ? "YouTube Music" : song?.source === "spotify" ? "Spotify"
    : song?.source === "jiosaavn" ? "JioSaavn" : song?.source === "gaana" ? "Gaana" : song?.source === "local" ? "Local library" : "Unknown";
  const rows: DiagnosticRow[] = [
    ["Playing from", details.host ? `${details.source} (${details.host})` : details.source],
    ["Audio format", verifiedFlac ? "Lossless FLAC" : details.codec || "Unknown"],
    [details.bitrateOrigin === "source" ? "Bitrate (source-reported)" : details.bitrateOrigin === "player" ? "Bitrate (player-reported)" : "Bitrate", details.bitrate === "Unknown" ? "Unavailable" : details.bitrate],
    ...(details.bitrateOrigin === "player" && details.sourceBitrate !== "Unknown" && details.sourceBitrate !== details.playerBitrate
      ? [["Source-reported bitrate", details.sourceBitrate] as DiagnosticRow] : []),
    ["Requested quality", audioQualityNames[requested]],
    ...(applied && applied !== requested ? [["Quality setting applied", audioQualityNames[applied]] as DiagnosticRow] : []),
    ["Catalog listing", catalog],
    ["Source sample rate", positive(sampleRate, " Hz")],
    ...(verifiedFlac ? [["Source bit depth", positive(bitDepth, "-bit")] as DiagnosticRow] : []),
    ["Source channels", positive(native?.channelCount || streamInfo?.channelCount)],
    ...(Platform.OS === "ios"
      ? ([["Output sample rate", positive(native?.outputSampleRate, " Hz")], ["Output channels", positive(native?.outputChannels)]] as DiagnosticRow[])
      : []),
    ["EQ active", toggleLabel(native?.equalizerActive)],
    ["Compression active", toggleLabel(native?.compressionActive)],
    ["Original sound preference", settings ? toggleLabel(Boolean(settings.originalSoundEnabled)) : "Unknown"],
    ["Original sound applied", toggleLabel(native?.originalSoundEnabled)],
  ];
  const renderRow = useCallback(
    ({ item: [name, value] }: ListRenderItemInfo<DiagnosticRow>) => (
      <View style={styles.row}>
        <Text style={styles.key}>{name}</Text>
        <Text style={styles.value}>{value}</Text>
      </View>
    ),
    [styles]
  );
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close audio details" />
      <View style={styles.sheet} accessibilityViewIsModal>
        <Text style={styles.heading}>Audio details</Text>
        <Text style={styles.note}>{song?.title || "No active track"}</Text>
        <FlatList
          data={rows}
          keyExtractor={diagnosticKeyExtractor}
          renderItem={renderRow}
          ListFooterComponent={DiagnosticsFooterNote}
        />
        <Pressable style={styles.close} onPress={onClose} accessibilityRole="button"><Text style={styles.value}>Done</Text></Pressable>
      </View>
    </View>
  </Modal>;
}

function DiagnosticsFooterNote() {
  const styles = useStyles();
  return (
    <Text style={styles.note}>
      Bitrate describes the selected audio stream. The requested quality is your playback preference. Variable-bitrate audio can have a changing or average bitrate.
    </Text>
  );
}
const useStyles = createThemedStyles(Colors => StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: { backgroundColor: Colors.darkMode ? "#10151D" : Colors.surface, padding: 22, paddingBottom: 38, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "85%" },
  heading: { color: Colors.darkMode ? "#FFF" : Colors.text, fontSize: 21, fontWeight: "700", marginBottom: 8 },
  note: { color: Colors.darkMode ? "#AAB4C2" : Colors.subtext, fontSize: 13, lineHeight: 20, marginBottom: 15, marginTop: 6 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 16, paddingVertical: 8 },
  key: { color: Colors.darkMode ? "#AAB4C2" : Colors.subtext, flex: 1, fontSize: 13 },
  value: { color: Colors.darkMode ? "#FFF" : Colors.text, fontSize: 13, flexShrink: 1 },
  close: { alignItems: "center", padding: 14, marginTop: 12, backgroundColor: Colors.darkMode ? "#26323E" : Colors.surfaceLight, borderRadius: 12 },
}));

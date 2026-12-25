import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback, useEffect, useState } from "react";
import { FlatList, type ListRenderItemInfo, Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getSettings, subscribeSettings, type AppSettings } from "@/lib/storage";
import type { Song } from "@/lib/musicData";
import type { PlaybackQualityState } from "@/types/playbackTypes";
import { audioCodecLabel, audioQualityNames, type describeActiveAudio } from "@/services/audio/audioDiagnostics";

type DiagnosticRow = [string, string];
const diagnosticKeyExtractor = ([name]: DiagnosticRow) => name;
const MODAL_ORIENTATIONS: ("portrait" | "landscape" | "landscape-left" | "landscape-right")[] = [
  "portrait",
  "landscape",
  "landscape-left",
  "landscape-right",
];

export function AudioDiagnosticsPanel({ visible, onClose, song, quality, details }: {
  visible: boolean; onClose: () => void; song: Song | null; quality: PlaybackQualityState;
  details: ReturnType<typeof describeActiveAudio>;
}) {
  const Colors = useAppColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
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
    ["Playing from", __DEV__ && details.host ? `${details.source} (${details.host})` : details.source],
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
  ];
  const renderRow = useCallback(
    ({ item: [name, value], index }: ListRenderItemInfo<DiagnosticRow>) => (
      <View style={[styles.row, index === rows.length - 1 && styles.rowLast]}>
        <Text style={styles.key}>{name}</Text>
        <Text style={styles.value} numberOfLines={2}>{value}</Text>
      </View>
    ),
    [rows.length, styles]
  );
  return <Modal visible={visible} transparent animationType="slide" supportedOrientations={MODAL_ORIENTATIONS} onRequestClose={onClose}>
    <View style={[styles.backdrop, isLandscape && styles.backdropLandscape]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close audio details" />
      <View
        accessibilityViewIsModal
        style={[
          styles.sheet,
          isLandscape && styles.sheetLandscape,
          {
            paddingLeft: Math.max(20, insets.left + 12),
            paddingRight: Math.max(20, insets.right + 12),
            paddingBottom: Math.max(isLandscape ? 16 : 24, insets.bottom + 10),
            maxHeight: isLandscape ? "92%" : "82%",
          },
        ]}
      >
        <View style={styles.handle} />
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.heading}>Audio details</Text>
            <Text numberOfLines={1} style={styles.subtitle}>{song?.title || "No active track"}</Text>
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close audio details"
            style={({ pressed }) => [styles.iconClose, pressed && styles.pressed]}
          >
            <Ionicons name="close" size={20} color={Colors.darkMode ? "#FFFFFF" : Colors.text} />
          </Pressable>
        </View>
        <FlatList
          data={rows}
          keyExtractor={diagnosticKeyExtractor}
          renderItem={renderRow}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ListFooterComponent={DiagnosticsFooterNote}
        />
        <Pressable
          style={({ pressed }) => [styles.close, isLandscape && styles.closeLandscape, pressed && styles.pressed]}
          onPress={onClose}
          accessibilityRole="button"
        >
          <Text style={styles.closeText}>Done</Text>
        </Pressable>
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
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.62)" },
  backdropLandscape: { alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  sheet: {
    backgroundColor: Colors.darkMode ? "#12171E" : Colors.surface,
    paddingTop: 10,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.darkMode ? "rgba(255,255,255,0.10)" : Colors.cardBorder,
  },
  sheetLandscape: {
    width: "100%",
    maxWidth: 560,
    borderRadius: 22,
  },
  handle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.darkMode ? "rgba(255,255,255,0.22)" : Colors.cardBorder,
    marginBottom: 10,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 },
  headerText: { flex: 1, minWidth: 0 },
  heading: { color: Colors.darkMode ? "#FFFFFF" : Colors.text, fontSize: 19, fontFamily: "Inter_700Bold" },
  subtitle: { color: Colors.darkMode ? "#AAB4C2" : Colors.subtext, fontSize: 13, lineHeight: 18, marginTop: 2 },
  iconClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.darkMode ? "rgba(255,255,255,0.10)" : Colors.surfaceLight,
  },
  listContent: { paddingVertical: 4 },
  note: { color: Colors.darkMode ? "#8E99A8" : Colors.subtext, fontSize: 12, lineHeight: 18, marginTop: 10, marginBottom: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.darkMode ? "rgba(255,255,255,0.07)" : Colors.cardBorder,
  },
  rowLast: { borderBottomWidth: 0 },
  key: { color: Colors.darkMode ? "#AAB4C2" : Colors.subtext, flex: 1, fontSize: 13, fontFamily: "Inter_400Regular" },
  value: { color: Colors.darkMode ? "#FFFFFF" : Colors.text, fontSize: 13, fontFamily: "Inter_600SemiBold", textAlign: "right", flexShrink: 1 },
  close: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 46,
    marginTop: 10,
    backgroundColor: Colors.darkMode ? "rgba(255,255,255,0.12)" : Colors.surfaceLight,
    borderRadius: 14,
  },
  closeLandscape: { minHeight: 42, marginTop: 8 },
  closeText: { color: Colors.darkMode ? "#FFFFFF" : Colors.text, fontSize: 14, fontFamily: "Inter_600SemiBold" },
  pressed: { opacity: 0.7 },
}));

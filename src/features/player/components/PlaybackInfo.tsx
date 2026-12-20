import { useAppColors } from "@/contexts/AppearanceContext";
import { playbackStatusLabel } from "@/services/audio/playbackStatusLabel";
import { memo, useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { AudioDiagnosticsPanel } from "./AudioDiagnosticsPanel";
import { usePlayerActions } from "@/contexts/PlayerContextDefs";
import { usePlaybackEngineSelector } from "@/services/audio/PlaybackEngine";
import { describeActiveAudio } from "@/services/audio/audioDiagnostics";
import { useActiveAudioRendition } from "../hooks/useActiveAudioRendition";

export const PlaybackInfo = memo(function PlaybackInfo({ color: colorProp, compact }: { color?: string; compact?: boolean }) {
  const Colors = useAppColors();
  const color = colorProp ?? Colors.subtext;
  const [showDetails, setShowDetails] = useState(false);
  const { playbackQuality } = usePlayerActions();
  const currentSong = usePlaybackEngineSelector((state) => state.currentSong);
  const status = usePlaybackEngineSelector(playbackStatusLabel);
  const rendition = useActiveAudioRendition(!compact || showDetails, currentSong?.id, currentSong?.audioUrl, status);
  const details = describeActiveAudio(currentSong?.id, currentSong?.audioUrl, playbackQuality, rendition);
  const rate = details.bitrate === "Unknown" ? (compact ? undefined : "Bitrate unavailable")
    : details.bitrateOrigin === "source" ? `≈${details.bitrate}` : details.bitrate;
  const audioFormat = [details.codec, rate].filter(Boolean).join(" · ");
  const label = status ?? (compact ? audioFormat || "Audio details"
    : details.source === "Unknown" ? "Audio details" : [details.source, audioFormat].join(" · "));

  return (
    <>
    <Pressable style={styles.info} onPress={() => setShowDetails(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel={label === "Audio details" ? "Open audio details" : `${label}. Open audio details`}>
      <Text numberOfLines={compact ? 1 : 2} style={[styles.label, { color }]}>
        {label}
      </Text>
    </Pressable>
    {showDetails && <AudioDiagnosticsPanel key={currentSong?.id || "none"} visible onClose={() => setShowDetails(false)} song={currentSong} quality={playbackQuality} details={details} />}
    </>
  );
});

const styles = StyleSheet.create({
  info: { flexShrink: 1, minWidth: 0 },
  label: { fontSize: 11, lineHeight: 16, fontFamily: "Inter_400Regular" },
});

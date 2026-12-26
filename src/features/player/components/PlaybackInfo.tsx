import { useAppColors } from "@/contexts/AppearanceContext";
import { playbackStatusLabel } from "@/services/audio/playbackStatusLabel";
import { memo } from "react";
import { StyleSheet, Text } from "react-native";
import { usePlayerActions } from "@/contexts/PlayerContextDefs";
import { usePlaybackEngineSelector } from "@/services/audio/PlaybackEngine";
import { describeActiveAudio } from "@/services/audio/audioDiagnostics";
import { useActiveAudioRendition } from "../hooks/useActiveAudioRendition";

export const PlaybackInfo = memo(function PlaybackInfo({
  color: colorProp,
  compact,
  enabled = true,
}: {
  color?: string;
  compact?: boolean;
  enabled?: boolean;
}) {
  const Colors = useAppColors();
  const color = colorProp ?? Colors.subtext;
  const { playbackQuality } = usePlayerActions();
  const currentSong = usePlaybackEngineSelector((state) => state.currentSong);
  const status = usePlaybackEngineSelector(playbackStatusLabel);
  const rendition = useActiveAudioRendition(enabled, currentSong?.id, currentSong?.audioUrl, status);
  const details = describeActiveAudio(currentSong?.id, currentSong?.audioUrl, playbackQuality, rendition);
  const source = details.source !== "Unknown" ? details.source : undefined;
  const rate = details.bitrate === "Unknown" ? undefined
    : details.bitrateOrigin === "source" ? `≈${details.bitrate}` : details.bitrate;
  const label = status ?? ([source, details.codec, rate].filter(Boolean).join(" · ") || null);

  if (!label) return null;

  return (
    <Text
      numberOfLines={1}
      ellipsizeMode="tail"
      style={[styles.label, compact && styles.compactLabel, { color }]}
    >
      {label}
    </Text>
  );
});

const styles = StyleSheet.create({
  label: { flexShrink: 1, minWidth: 0, fontSize: 11.5, lineHeight: 16, fontFamily: "Inter_500Medium" },
  compactLabel: { textAlign: "center" },
});

import { LiquidGlassView } from "@/components/LiquidGlassView";
import { MusicArtwork } from "@/components/MusicArtwork";
import { useAppColors } from "@/contexts/AppearanceContext";
import type { Song } from "@/lib/musicData";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { memo, useCallback } from "react";
import { ActionSheetIOS, Alert, FlatList, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ThinkingShimmerText from "./ThinkingShimmerText";
import VoiceOrb, { type VoiceOrbPhase } from "./VoiceOrb";

export type VoiceAssistantPhase = VoiceOrbPhase;

export interface VoiceAssistantModalProps {
  visible: boolean;
  phase: VoiceAssistantPhase;
  voiceLevel?: number;
  isMuted?: boolean;
  userText: string;
  assistantText: string;
  thinkingText?: string;
  playlistTitle?: string;
  songs?: Song[];
  onPlaySong?: (song: Song) => void;
  onPlayPlaylist?: () => void;
  onShufflePlaylist?: () => void;
  onQueuePlaylist?: () => void;
  onSavePlaylist?: () => void;
  onToggleMute?: () => void;
  onInterruptOrToggleMic: () => void;
  onClose: () => void;
}

const EMPTY_SONGS: Song[] = [];

interface VoiceSongRowProps {
  song: Song;
  borderColor: string;
  textColor: string;
  subtextColor: string;
  onSelect: (song: Song) => void;
}

const VoiceSongRow = memo(function VoiceSongRow({
  song,
  borderColor,
  textColor,
  subtextColor,
  onSelect,
}: VoiceSongRowProps) {
  const handlePress = useCallback(() => {
    void Haptics.selectionAsync().catch(() => {});
    onSelect(song);
  }, [onSelect, song]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Play ${song.title} by ${song.artist}`}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.songRow,
        { borderTopColor: borderColor },
        pressed && styles.pressed,
      ]}
    >
      <MusicArtwork
        recyclingKey={`${song.id}:${song.coverUrl || ""}`}
        uri={song.coverUrl}
        size={40}
        style={styles.songCover}
        contentFit="cover"
        cachePolicy="memory-disk"
      />
      <View style={styles.songInfo}>
        <Text style={[styles.songTitle, { color: textColor }]} numberOfLines={1}>
          {song.title}
        </Text>
        <Text style={[styles.songArtist, { color: subtextColor }]} numberOfLines={1}>
          {song.artist}
        </Text>
      </View>
      <Ionicons name="play-circle-outline" size={20} color={subtextColor} />
    </Pressable>
  );
});

function resolveStatusLine(
  phase: VoiceAssistantPhase,
  assistantText: string,
  thinkingText: string | undefined,
  isMuted: boolean
): string {
  if (phase === "speaking") return assistantText || "Speaking";
  if (phase === "thinking" || phase === "transcribing") {
    return thinkingText?.trim() || "Thinking…";
  }
  if (phase === "listening") return isMuted ? "Listening (muted)…" : "Listening…";
  return assistantText || "Tap mic to speak";
}

function openNativeMixMenu({
  title,
  hasShuffle,
  onPlay,
  onShuffle,
  onQueue,
  onSave,
  onClose,
}: {
  title: string;
  hasShuffle: boolean;
  onPlay?: () => void;
  onShuffle?: () => void;
  onQueue?: () => void;
  onSave?: () => void;
  onClose: () => void;
}) {
  const actions: { label: string; run: () => void }[] = [];
  if (onPlay) actions.push({ label: "Play", run: onPlay });
  if (hasShuffle && onShuffle) actions.push({ label: "Shuffle", run: onShuffle });
  if (onQueue) actions.push({ label: "Add to Up Next", run: onQueue });
  if (onSave) actions.push({ label: "Save Playlist", run: onSave });
  actions.push({ label: "View in Chat", run: onClose });

  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...actions.map((a) => a.label), "Cancel"],
        cancelButtonIndex: actions.length,
      },
      (idx) => {
        if (idx >= 0 && idx < actions.length) actions[idx].run();
      }
    );
    return;
  }

  Alert.alert(title, undefined, [
    ...actions.slice(0, 3).map((a) => ({ text: a.label, onPress: a.run })),
    { text: "Cancel", style: "cancel" as const },
  ]);
}

export default function VoiceAssistantModal({
  visible,
  phase,
  voiceLevel = 0,
  isMuted = false,
  userText,
  assistantText,
  thinkingText,
  playlistTitle,
  songs = EMPTY_SONGS,
  onPlaySong,
  onPlayPlaylist,
  onShufflePlaylist,
  onQueuePlaylist,
  onSavePlaylist,
  onToggleMute,
  onInterruptOrToggleMic,
  onClose,
}: VoiceAssistantModalProps) {
  const Colors = useAppColors();
  const insets = useSafeAreaInsets();

  const handleSelectSong = useCallback(
    (song: Song) => {
      if (onPlaySong) onPlaySong(song);
      else onPlayPlaylist?.();
    },
    [onPlayPlaylist, onPlaySong]
  );

  const keyExtractor = useCallback((song: Song) => song.id, []);

  const renderSongItem = useCallback(
    ({ item }: { item: Song }) => (
      <VoiceSongRow
        song={item}
        borderColor={Colors.cardBorder}
        textColor={Colors.text}
        subtextColor={Colors.subtext}
        onSelect={handleSelectSong}
      />
    ),
    [Colors.cardBorder, Colors.subtext, Colors.text, handleSelectSong]
  );

  const statusLine = resolveStatusLine(phase, assistantText, thinkingText, isMuted);
  const showPlaylistCard = songs.length > 0;
  const cardTitle = playlistTitle?.trim() || "Curated Mix";
  const ambientStops: readonly [string, string, string] = Colors.darkMode
    ? ["rgba(0, 123, 255, 0.16)", "rgba(0, 232, 198, 0.08)", "transparent"]
    : ["rgba(0, 123, 255, 0.10)", "rgba(0, 216, 255, 0.05)", "transparent"];

  const handleOrbPress = () => {
    void Haptics.selectionAsync().catch(() => {});
    if (phase === "speaking" && onToggleMute) {
      onToggleMute();
    } else {
      onInterruptOrToggleMic();
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      presentationStyle="overFullScreen"
      transparent={false}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          {
            backgroundColor: Colors.background,
            paddingTop: insets.top + 24,
            paddingBottom: Math.max(insets.bottom, 24) + 14,
          },
        ]}
      >
        <LinearGradient
          colors={ambientStops}
          locations={[0, 0.42, 0.85]}
          start={{ x: 0.25, y: 0 }}
          end={{ x: 0.75, y: 0.85 }}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />

        <View style={styles.centerStage}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={phase === "speaking" ? "Tap to mute Mav" : "Tap to speak"}
            onPress={handleOrbPress}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <VoiceOrb phase={phase} voiceLevel={voiceLevel} active={visible} size={136} />
          </Pressable>
        </View>

        <View style={styles.bottomSection}>
          <View style={styles.bottomLeftStack}>
            {showPlaylistCard ? (
              <LiquidGlassView borderRadius={18} glassStyle="regular" intensity={55} style={styles.playlistCard}>
                <View style={styles.playlistHeader}>
                  <View style={styles.playlistMeta}>
                    <Text style={[styles.playlistTitle, { color: Colors.text }]} numberOfLines={1}>
                      {cardTitle}
                    </Text>
                    <Text style={[styles.playlistSub, { color: Colors.subtext }]}>
                      {`${songs.length} ${songs.length === 1 ? "song" : "songs"}`}
                    </Text>
                  </View>
                  <View style={styles.playlistActions}>
                    {onPlayPlaylist ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Play ${cardTitle}`}
                        onPress={onPlayPlaylist}
                        style={({ pressed }) => [
                          styles.playlistBtn,
                          { backgroundColor: Colors.primary },
                          pressed && styles.pressed,
                        ]}
                      >
                        <Ionicons name="play" size={14} color={Colors.onPrimaryFill} />
                        <Text style={[styles.playlistBtnText, { color: Colors.onPrimaryFill }]}>Play</Text>
                      </Pressable>
                    ) : null}
                    {songs.length > 1 && onShufflePlaylist ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Shuffle ${cardTitle}`}
                        onPress={onShufflePlaylist}
                        style={({ pressed }) => [styles.playlistIconBtn, pressed && styles.pressed]}
                      >
                        <Ionicons name="shuffle-outline" size={17} color={Colors.text} />
                      </Pressable>
                    ) : null}
                    {onQueuePlaylist ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Add ${cardTitle} to Up Next`}
                        onPress={onQueuePlaylist}
                        style={({ pressed }) => [styles.playlistIconBtn, pressed && styles.pressed]}
                      >
                        <Ionicons name="list-outline" size={17} color={Colors.text} />
                      </Pressable>
                    ) : null}
                    {onSavePlaylist ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Save ${cardTitle}`}
                        onPress={onSavePlaylist}
                        style={({ pressed }) => [styles.playlistIconBtn, pressed && styles.pressed]}
                      >
                        <Ionicons name="bookmark-outline" size={16} color={Colors.text} />
                      </Pressable>
                    ) : null}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`More options for ${cardTitle}`}
                      onPress={() =>
                        openNativeMixMenu({
                          title: cardTitle,
                          hasShuffle: songs.length > 1,
                          onPlay: onPlayPlaylist,
                          onShuffle: onShufflePlaylist,
                          onQueue: onQueuePlaylist,
                          onSave: onSavePlaylist,
                          onClose,
                        })
                      }
                      style={({ pressed }) => [styles.playlistIconBtn, pressed && styles.pressed]}
                    >
                      <Ionicons name="ellipsis-horizontal" size={16} color={Colors.subtext} />
                    </Pressable>
                  </View>
                </View>

                <FlatList
                  data={songs}
                  keyExtractor={keyExtractor}
                  style={styles.songList}
                  contentContainerStyle={styles.songListContent}
                  showsVerticalScrollIndicator={false}
                  nestedScrollEnabled
                  renderItem={renderSongItem}
                />
              </LiquidGlassView>
            ) : null}

            {userText ? (
              <Text style={[styles.userText, { color: Colors.subtext }]} numberOfLines={2}>
                {userText}
              </Text>
            ) : null}

            {phase === "thinking" || phase === "transcribing" ? (
              <ThinkingShimmerText
                text={statusLine}
                fontSize={18}
                lineHeight={25}
                fontWeight="600"
                variant="brand"
              />
            ) : (
              <Text style={[styles.responseText, { color: Colors.text }]} numberOfLines={4}>
                {statusLine}
              </Text>
            )}
          </View>

          <View style={styles.controlsRow}>
            {onToggleMute ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isMuted ? "Unmute voice" : "Mute voice"}
                onPress={onToggleMute}
                style={({ pressed }) => [pressed && styles.pressed]}
              >
                <LiquidGlassView
                  borderRadius={26}
                  glassStyle="regular"
                  intensity={60}
                  style={[
                    styles.controlBtn,
                    isMuted && { backgroundColor: Colors.surfaceLight },
                  ]}
                >
                  <Ionicons
                    name={isMuted ? "volume-mute" : "volume-high-outline"}
                    size={20}
                    color={isMuted ? Colors.error : Colors.text}
                  />
                </LiquidGlassView>
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={phase === "speaking" ? "Interrupt and speak" : "Tap to speak"}
              onPress={onInterruptOrToggleMic}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <LiquidGlassView
                borderRadius={26}
                glassStyle="regular"
                intensity={60}
                style={[
                  styles.controlBtn,
                  phase === "listening" && { backgroundColor: Colors.primary },
                ]}
              >
                <Ionicons
                  name={phase === "listening" ? "mic" : "mic-outline"}
                  size={20}
                  color={phase === "listening" ? Colors.onPrimaryFill : Colors.text}
                />
              </LiquidGlassView>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close voice mode"
              onPress={onClose}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <LiquidGlassView borderRadius={26} glassStyle="regular" intensity={60} style={styles.controlBtn}>
                <Ionicons name="close" size={20} color={Colors.text} />
              </LiquidGlassView>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 24,
  },
  centerStage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  bottomSection: {
    gap: 24,
  },
  bottomLeftStack: {
    alignItems: "flex-start",
    gap: 8,
  },
  playlistCard: {
    width: "100%",
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 8,
    gap: 8,
    marginBottom: 4,
  },
  playlistHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  songList: {
    maxHeight: 192,
  },
  songListContent: {
    gap: 2,
  },
  songRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  songCover: {
    width: 40,
    height: 40,
    borderRadius: 8,
  },
  songInfo: {
    flex: 1,
    gap: 2,
  },
  songTitle: {
    fontSize: 13.5,
    fontWeight: "600",
  },
  songArtist: {
    fontSize: 12,
  },
  playlistMeta: {
    flex: 1,
    gap: 2,
  },
  playlistTitle: {
    fontSize: 14,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
  playlistSub: {
    fontSize: 12,
  },
  playlistActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  playlistBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    marginRight: 2,
  },
  playlistBtnText: {
    fontSize: 12,
    fontWeight: "600",
  },
  playlistIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  userText: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "left",
  },
  responseText: {
    fontSize: 18,
    fontWeight: "600",
    lineHeight: 25,
    letterSpacing: -0.3,
    textAlign: "left",
  },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 28,
  },
  controlBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
});

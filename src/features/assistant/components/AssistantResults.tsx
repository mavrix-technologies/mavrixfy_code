import SongRow from "@/components/SongRow";
import { LiquidGlassView } from "@/components/LiquidGlassView";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { usePlayerActions, usePlayerBrowse } from "@/contexts/PlayerContext";
import type { Song } from "@/lib/musicData";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { type ComponentProps, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

const PREVIEW_COUNT = 5;

interface AssistantResultsProps {
  songs: Song[];
  title?: string;
  isPlaylist?: boolean;
  isLive?: boolean;
  onPlay: () => void;
  onShuffle: () => void;
  onQueue: () => void;
  onSave: () => void;
  onGenerateMore?: () => void;
  isGeneratingMore?: boolean;
}

function formatMixDuration(songs: readonly Song[]): string | null {
  const totalSec = songs.reduce((sum, s) => sum + (Number(s.duration) > 0 ? Number(s.duration) : 0), 0);
  if (totalSec < 60) return null;
  const totalMin = Math.round(totalSec / 60);
  if (totalMin < 60) return `${totalMin} min`;
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
}

export default function AssistantResults({
  songs,
  title,
  isPlaylist,
  isLive,
  onPlay,
  onShuffle,
  onQueue,
  onSave,
  onGenerateMore,
  isGeneratingMore = false,
}: AssistantResultsProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const { currentSong, isPlaying } = usePlayerBrowse();
  const { togglePlay, isShuffled } = usePlayerActions();
  const [expanded, setExpanded] = useState(false);
  const prevSongCountRef = useRef(songs.length);

  useEffect(() => {
    if (songs.length > prevSongCountRef.current) {
      setExpanded(true);
    }
    prevSongCountRef.current = songs.length;
  }, [songs.length]);

  const isMix = songs.length > 1 || isPlaylist;
  const visibleSongs = expanded ? songs : songs.slice(0, PREVIEW_COUNT);
  const showAddMore = Boolean(onGenerateMore) && (songs.length <= PREVIEW_COUNT || expanded);

  const isMixActive = useMemo(
    () => Boolean(currentSong?.id && songs.some((s) => s.id === currentSong.id)),
    [currentSong, songs]
  );
  const isMixPlaying = isMixActive && isPlaying;
  const durationLabel = useMemo(() => formatMixDuration(songs), [songs]);

  const handlePlayPress = () => {
    Haptics.selectionAsync().catch(() => {});
    if (isMixActive) {
      void togglePlay();
    } else {
      onPlay();
    }
  };

  return (
    <LiquidGlassView borderRadius={18} glassStyle="regular" intensity={42} style={styles.card}>
      {isMix || isLive ? (
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
                {isLive ? "Play in Mavrixfy" : title || "Curated Mix"}
              </Text>
              <Text style={styles.meta}>
                {songs.length} {songs.length === 1 ? "song" : "songs"}
                {durationLabel ? ` · ${durationLabel}` : ""}
              </Text>
            </View>
            {isMix ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isMixPlaying ? "Pause mix" : "Play mix"}
                onPress={handlePlayPress}
                hitSlop={6}
                style={({ pressed }) => [styles.play, pressed && styles.pressed]}
              >
                <Ionicons
                  name={isMixPlaying ? "pause" : "play"}
                  size={15}
                  color={Colors.onPrimaryFill}
                  style={!isMixPlaying ? { marginLeft: 1 } : undefined}
                />
                <Text style={styles.playLabel}>
                  {isMixPlaying ? "Pause" : isMixActive ? "Resume" : "Play"}
                </Text>
              </Pressable>
            ) : null}
          </View>
          {isMix ? (
            <View style={styles.actionStrip}>
              {songs.length > 1 ? (
                <ResultAction
                  icon="shuffle-outline"
                  label="Shuffle"
                  accessibilityLabel="Shuffle mix"
                  active={isMixActive && isShuffled}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onShuffle();
                  }}
                />
              ) : null}
              <ResultAction
                icon="list-outline"
                label="Queue"
                accessibilityLabel="Add all to queue"
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onQueue();
                }}
              />
              <ResultAction
                icon="bookmark-outline"
                label="Save"
                accessibilityLabel="Save playlist"
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onSave();
                }}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.songList}>
        {(() => {
          const seenIds = new Map<string, number>();
          return visibleSongs.map((song, index) => {
            const count = (seenIds.get(song.id) ?? 0) + 1;
            seenIds.set(song.id, count);
            const rowKey = count === 1 ? song.id : `${song.id}#${count}`;
            return (
              <SongRow
                key={rowKey}
                song={song}
                queue={songs}
                horizontalPadding={14}
                showDownload={false}
                showDivider={index < visibleSongs.length - 1 || showAddMore}
                accessibilityHint="Plays this song"
              />
            );
          });
        })()}
        {showAddMore && onGenerateMore ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isGeneratingMore ? "Generating 5 more songs" : "Add 5 more songs"}
            accessibilityHint="Adds 5 more similar songs inside this list"
            accessibilityState={{ disabled: isGeneratingMore, busy: isGeneratingMore }}
            disabled={isGeneratingMore}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onGenerateMore();
            }}
            style={({ pressed }) => [styles.addSongRow, pressed && styles.rowPressed, isGeneratingMore && styles.pressed]}
          >
            <View style={styles.addSongCover}>
              {isGeneratingMore ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : (
                <Ionicons name="add" size={24} color={Colors.primary} />
              )}
            </View>
            <View style={styles.addSongInfo}>
              <Text numberOfLines={1} style={styles.addSongTitle}>
                {isGeneratingMore ? "Adding…" : "Add 5 more"}
              </Text>
            </View>
            {!isGeneratingMore ? (
              <Ionicons name="chevron-forward" size={16} color={Colors.subtext} />
            ) : null}
          </Pressable>
        ) : null}
      </View>

      {songs.length > PREVIEW_COUNT ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setExpanded((value) => !value);
          }}
          style={({ pressed }) => [styles.footerBar, styles.footerAction, pressed && styles.rowPressed]}
        >
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={15}
            color={Colors.subtext}
          />
          <Text numberOfLines={1} style={styles.expandLabel}>
            {expanded ? "Show fewer" : `Show all ${songs.length} songs`}
          </Text>
        </Pressable>
      ) : null}
    </LiquidGlassView>
  );
}

function ResultAction({
  icon,
  label,
  accessibilityLabel,
  active = false,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  accessibilityLabel: string;
  active?: boolean;
  onPress: () => void;
}) {
  const Colors = useAppColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.actionChip, active && styles.actionChipActive, pressed && styles.pressed]}
    >
      <Ionicons
        name={icon}
        size={15}
        color={active ? Colors.primary : Colors.text}
      />
      <Text style={[styles.actionChipLabel, active && styles.actionChipLabelActive]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = createThemedStyles((Colors) =>
  StyleSheet.create({
    card: {
      backgroundColor: "transparent",
      borderRadius: 18,
      overflow: "hidden",
    },
    header: {
      paddingHorizontal: 14,
      paddingTop: 14,
      paddingBottom: 10,
      gap: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: Colors.cardBorder,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    headerText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    title: {
      fontFamily: "Inter_700Bold",
      fontSize: 16,
      letterSpacing: -0.2,
      color: Colors.text,
    },
    meta: {
      fontFamily: "Inter_500Medium",
      fontSize: 12,
      color: Colors.subtext,
    },
    play: {
      height: 36,
      borderRadius: 18,
      paddingHorizontal: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: Colors.primaryFill,
    },
    playLabel: {
      fontFamily: "Inter_700Bold",
      fontSize: 13,
      color: Colors.onPrimaryFill,
    },
    actionStrip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    actionChip: {
      flex: 1,
      minHeight: 36,
      borderRadius: 12,
      paddingHorizontal: 10,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.05)",
    },
    actionChipActive: {
      backgroundColor: Colors.primarySoft,
    },
    actionChipLabel: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 12.5,
      color: Colors.text,
    },
    actionChipLabelActive: {
      color: Colors.primary,
    },
    songList: {
      paddingVertical: 2,
    },
    addSongRow: {
      height: 64,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 14,
    },
    addSongCover: {
      width: 48,
      height: 48,
      borderRadius: 6,
      marginRight: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: Colors.primarySoft,
    },
    addSongInfo: {
      flex: 1,
      minWidth: 0,
      marginRight: 12,
    },
    addSongTitle: {
      color: Colors.text,
      fontSize: 15,
      fontFamily: "Inter_500Medium",
    },
    footerBar: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: Colors.cardBorder,
    },
    footerAction: {
      minHeight: 44,
      paddingHorizontal: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    expandLabel: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 13,
      color: Colors.subtext,
    },
    rowPressed: {
      backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.06)" : "rgba(0, 0, 0, 0.04)",
    },
    pressed: {
      opacity: 0.7,
    },
  })
);

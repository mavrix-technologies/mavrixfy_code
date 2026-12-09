import SongRow from "@/components/SongRow";
import { LiquidGlassView } from "@/components/LiquidGlassView";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { usePlayerActions, usePlayerBrowse } from "@/contexts/PlayerContext";
import type { Song } from "@/lib/musicData";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { type ComponentProps, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

const PREVIEW_COUNT = 5;

interface AssistantResultsProps {
  songs: Song[];
  title?: string;
  vibeSummary?: string;
  mood?: string;
  energy?: string;
  tags?: string[];
  isPlaylist?: boolean;
  isLive?: boolean;
  onPlay: () => void;
  onShuffle: () => void;
  onQueue: () => void;
  onSave: () => void;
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
  vibeSummary,
  mood,
  energy,
  tags,
  isPlaylist,
  isLive,
  onPlay,
  onShuffle,
  onQueue,
  onSave,
}: AssistantResultsProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const { currentSong, isPlaying } = usePlayerBrowse();
  const { togglePlay, isShuffled } = usePlayerActions();
  const [expanded, setExpanded] = useState(false);

  const isMix = songs.length > 1 || isPlaylist;
  const visibleSongs = expanded ? songs : songs.slice(0, PREVIEW_COUNT);

  const isMixActive = useMemo(
    () => Boolean(currentSong?.id && songs.some((s) => s.id === currentSong.id)),
    [currentSong, songs]
  );
  const isMixPlaying = isMixActive && isPlaying;
  const durationLabel = useMemo(() => formatMixDuration(songs), [songs]);
  const vibeChips = useMemo(() => {
    const items = [mood, energy, ...(tags ?? [])].filter((v): v is string => Boolean(v && v.trim()));
    const seen = new Set<string>();
    return items.filter((v) => {
      const k = v.trim().toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0, 4);
  }, [energy, mood, tags]);

  const handlePlayPress = () => {
    Haptics.selectionAsync().catch(() => {});
    if (isMixActive) {
      void togglePlay();
    } else {
      onPlay();
    }
  };

  return (
    <LiquidGlassView borderRadius={16} glassStyle="clear" intensity={30} style={styles.card}>
      {isMix || isLive ? (
          <View style={styles.heading}>
            <Text accessibilityRole="header" numberOfLines={2} style={styles.title}>
              {isLive ? "Play in Mavrixfy" : title || "Curated Mix"}
            </Text>
            <Text style={styles.meta}>
              {songs.length} {songs.length === 1 ? "song" : "songs"}
              {durationLabel ? ` · ${durationLabel}` : ""}
            </Text>
            {vibeSummary ? <Text style={styles.vibeSummary}>{vibeSummary}</Text> : null}
            {vibeChips.length > 0 ? (
              <View style={styles.vibeChips}>
                {vibeChips.map((chip) => (
                  <View key={chip} style={styles.vibeChip}>
                    <Text style={styles.vibeChipText}>{chip}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
      ) : null}
      {isMix ? (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isMixPlaying ? "Pause mix" : "Play mix"}
              onPress={handlePlayPress}
              style={({ pressed }) => [styles.play, pressed && styles.pressed]}
            >
              <Ionicons
                name={isMixPlaying ? "pause" : "play"}
                size={15}
                color={Colors.onPrimaryFill}
              />
              <Text style={styles.playLabel}>
                {isMixPlaying ? "Pause" : isMixActive ? "Resume" : "Play"}
              </Text>
            </Pressable>
            <View style={styles.secondaryActions}>
              {songs.length > 1 ? (
                <ResultAction
                  icon="shuffle-outline"
                  label="Shuffle mix"
                  active={isMixActive && isShuffled}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onShuffle();
                  }}
                />
              ) : null}
              <ResultAction
                icon="list-outline"
                label="Add all to queue"
                onPress={onQueue}
              />
              <ResultAction
                icon="bookmark-outline"
                label="Save playlist"
                onPress={onSave}
              />
            </View>
          </View>
      ) : null}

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
              horizontalPadding={12}
              showDownload={false}
              showDivider={index < visibleSongs.length - 1}
              accessibilityHint="Plays this song"
            />
          );
        });
      })()}

      {songs.length > PREVIEW_COUNT ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setExpanded((value) => !value);
          }}
          style={({ pressed }) => [styles.expand, pressed && styles.pressed]}
        >
          <Text style={styles.expandLabel}>
            {expanded ? "Show fewer" : `Show all ${songs.length} songs`}
          </Text>
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={14}
            color={Colors.primary}
          />
        </Pressable>
      ) : null}
    </LiquidGlassView>
  );
}

function ResultAction({
  icon,
  label,
  active = false,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  const Colors = useAppColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
    >
      <Ionicons
        name={icon}
        size={19}
        color={active ? Colors.primary : Colors.subtext}
      />
    </Pressable>
  );
}

const useStyles = createThemedStyles((Colors) =>
  StyleSheet.create({
    card: {
      backgroundColor: "transparent",
      borderRadius: 16,
      overflow: "hidden",
    },
    heading: { paddingHorizontal: 15, paddingTop: 13, gap: 3 },
    title: { fontFamily: "Inter_700Bold", fontSize: 16.5, color: Colors.text },
    meta: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.subtext },
    vibeSummary: { fontFamily: "Inter_400Regular", fontSize: 12.5, lineHeight: 17, color: Colors.subtext, marginTop: 2 },
    vibeChips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
    vibeChip: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      backgroundColor: Colors.primarySoft,
    },
    vibeChipText: {
      fontFamily: "Inter_500Medium",
      fontSize: 11,
      color: Colors.primary,
      textTransform: "capitalize",
    },
    actions: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      columnGap: 8,
      paddingHorizontal: 13,
      paddingVertical: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: Colors.cardBorder,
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
    secondaryActions: { flexDirection: "row", alignItems: "center", gap: 2 },
    iconButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
    },
    expand: {
      minHeight: 42,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: Colors.cardBorder,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    expandLabel: {
      fontFamily: "Inter_600SemiBold",
      fontSize: 13,
      color: Colors.primary,
    },
    pressed: { opacity: 0.66 },
  })
);

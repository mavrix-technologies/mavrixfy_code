import { memo, useCallback, useEffect, useState, useSyncExternalStore, type ComponentProps } from "react";
import { ActionSheetIOS, Alert, BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PlayerSlider } from "@/components/PlayerSlider";
import { useAppIsActive } from "@/lib/appActivity";
import { formatDuration, type Song } from "@/lib/musicData";
import { unescapeHtml } from "@/utils/stringUtils";
import { getPlaybackProgressSnapshot, subscribePlaybackProgress } from "@/services/audio/playbackProgressStore";
import type { StandByStyle } from "../hooks/useStandByMode";
import { StandByArtwork } from "./StandByArtwork";
import { StandByContent, type StandByView } from "./StandByContent";
import { getStandByMetrics } from "./standByMetrics";
import { AudioOutputPicker } from "./AudioOutputPicker";
import { PlaybackInfo } from "./PlaybackInfo";

export interface StandByOverlayProps {
  visible: boolean; rootViewport?: { width: number; height: number }; song: Song | null;
  liked: boolean; queue: Song[]; queueIndex: number; isPlaying: boolean; transportActive: boolean; isShuffled: boolean; repeatMode: "off" | "all" | "one";
  volume?: number; standByStyle: StandByStyle; controlsDimmed: boolean; sleepTimerLabel?: string;
  onTogglePlay: () => void; onSkipNext: () => void; onSkipPrev: () => void; onToggleShuffle: () => void; onToggleRepeat: () => void;
  onChangeVolume?: (volume: number) => void; onSeek: (ratio: number) => void; onSelectStyle: (style: StandByStyle) => void;
  onToggleLike: () => void; onPlayQueueSong: (song: Song) => void; onExitStandBy?: () => void; onTouchActivity: () => void;
}

/** Fresh landscape presentation; the player and its audio session stay mounted underneath. */
export const StandByOverlay = memo(function StandByOverlay(props: StandByOverlayProps) {
  const { visible, onTouchActivity, onExitStandBy } = props;
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { width, height } = props.rootViewport ?? window;
  const metrics = getStandByMetrics(width, height, insets, window.fontScale);
  const [selection, setSelection] = useState<{ visible: boolean; view: StandByView }>({ visible: props.visible, view: "controls" });
  if (selection.visible !== props.visible) setSelection({ visible: props.visible, view: "controls" });
  const view = selection.visible === props.visible ? selection.view : "controls";
  const choose = useCallback((next: StandByView) => {
    onTouchActivity();
    setSelection({ visible, view: next });
  }, [onTouchActivity, visible]);
  const back = useCallback(() => {
    if (view === "controls") onExitStandBy?.();
    else choose("controls");
  }, [choose, onExitStandBy, view]);
  useEffect(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => { back(); return true; });
    return () => subscription.remove();
  }, [visible, back]);
  const run = (action: () => void) => { props.onTouchActivity(); action(); };
  const more = () => {
    props.onTouchActivity();
    const options = ["Cancel", "Playback controls", props.isShuffled ? "Turn shuffle off" : "Turn shuffle on",
      "Repeat: " + props.repeatMode, props.sleepTimerLabel ? "Sleep timer: " + props.sleepTimerLabel : "Sleep timer", props.standByStyle === "night" ? "Standard appearance" : "Dim appearance", "Close StandBy"];
    const actions = [() => {}, () => choose("controls"), props.onToggleShuffle, props.onToggleRepeat,
      () => choose("timer"), () => props.onSelectStyle(props.standByStyle === "night" ? "classic" : "night"), () => props.onExitStandBy?.()];
    if (Platform.OS === "ios") ActionSheetIOS.showActionSheetWithOptions({ options, cancelButtonIndex: 0 }, index => actions[index]?.());
    else Alert.alert("Playback options", undefined, [
      { text: options[2], onPress: props.onToggleShuffle }, { text: options[3], onPress: props.onToggleRepeat },
      { text: "More", onPress: () => Alert.alert("Player", undefined, [
        { text: "Sleep timer", onPress: () => choose("timer") }, { text: options[5], onPress: actions[5] }, { text: "Close StandBy", onPress: props.onExitStandBy },
      ]) },
    ]);
  };
  if (!props.visible) return null;
  const header = <View testID="standby-track-info" style={styles.header}>
    <View style={styles.titles} accessible accessibilityLabel={unescapeHtml((props.song?.title || "No song playing") + ", " + (props.song?.artist || ""))}>
      <Text numberOfLines={1} style={styles.title}>{unescapeHtml(props.song?.title || "No song playing")}</Text>
      <Text numberOfLines={1} style={styles.artist}>{unescapeHtml(props.song?.artist || "")}</Text>
    </View>
    <IconButton icon={props.liked ? "star" : "star-outline"} label={props.liked ? "Remove from liked songs" : "Save to liked songs"}
      selected={props.liked} onPress={() => run(props.onToggleLike)} />
    <IconButton icon="ellipsis-horizontal" label="Player options" onPress={more} />
  </View>;
  const volume = Number.isFinite(props.volume) ? Math.max(0, Math.min(1, props.volume!)) : 1;
  return <View testID="standby-overlay" style={styles.surface} onTouchStart={props.onTouchActivity}
    accessibilityViewIsModal onAccessibilityEscape={back}>
    <StandByArtwork uri={props.song?.coverUrl} width={width} height={height} night={props.standByStyle === "night"} />
    <Pressable accessibilityRole="button" accessibilityLabel={view === "controls" ? "Close StandBy" : "Back to playback controls"}
      onPress={back} style={({ pressed }) => [styles.back, { left: insets.left + 8 }, pressed && styles.pressed]}>
      <Ionicons name={view === "controls" ? "chevron-down" : "chevron-back"} size={24} color="white" />
    </Pressable>
    <View testID="standby-right-pane" style={[styles.pane, { left: metrics.left, right: metrics.right,
      opacity: props.controlsDimmed && props.standByStyle !== "ambient" ? 0.8 : 1 }]}>
      {view === "controls" ? <ScrollView showsVerticalScrollIndicator={false} bounces={false}
        contentInsetAdjustmentBehavior="never" contentContainerStyle={[styles.controlsContent, { gap: metrics.compact ? 4 : 14, paddingVertical: metrics.compact ? 12 : 32 }]}>
        {header}
        <StandByTimeline songDuration={props.song?.duration || 0} onSeek={props.onSeek} onTouch={props.onTouchActivity} />
        <View testID="standby-playback-controls" style={styles.transport}>
          <IconButton icon="play-back" label="Previous track" size={34} onPress={() => run(props.onSkipPrev)} />
          <IconButton icon={props.transportActive ? "pause" : "play"} label={props.transportActive ? "Pause" : "Play"} size={42} onPress={() => run(props.onTogglePlay)} />
          <IconButton icon="play-forward" label="Next track" size={34} onPress={() => run(props.onSkipNext)} />
        </View>
        {props.onChangeVolume ? <View style={styles.volume}>
          <Ionicons name="volume-low" size={17} color={MUTED} />
          <View style={styles.volumeSlider}><PlayerSlider onDarkBackground capsuleOnly minimumValue={0} maximumValue={1} value={volume}
            fillColor="#FFFFFF" trackColor="rgba(255,255,255,0.25)" accessibilityLabel="Volume"
            onSlidingStart={props.onTouchActivity} onValueChange={value => { props.onTouchActivity(); if (Number.isFinite(value)) props.onChangeVolume?.(Math.max(0, Math.min(1, value))); }}
            onSlidingComplete={value => { if (Number.isFinite(value)) props.onChangeVolume?.(Math.max(0, Math.min(1, value))); }} /></View>
          <Ionicons name="volume-high" size={18} color={MUTED} />
        </View> : null}
        <View style={styles.footer}>
          <IconButton icon="chatbox-ellipses-outline" label="Show lyrics" onPress={() => choose("lyrics")} />
          <AudioOutputPicker color={MUTED} compact onTouchActivity={props.onTouchActivity} />
          <IconButton icon="list" label="Show playback queue" onPress={() => choose("queue")} selected={props.isShuffled} />
        </View>
      </ScrollView> : <View style={styles.content}>
        <View style={styles.contentHeader}>{header}</View>
        <View style={styles.contentBody}>{props.song && <StandByContent view={view} song={props.song} queue={props.queue}
          queueIndex={props.queueIndex} isPlaying={props.isPlaying} onSeek={props.onSeek} onPlayQueueSong={props.onPlayQueueSong}
          onTouchActivity={props.onTouchActivity} onBack={() => choose("controls")} />}</View>
      </View>}
    </View>
  </View>;
});

function IconButton({ icon, label, onPress, size = 22, selected }: {
  icon: ComponentProps<typeof Ionicons>["name"]; label: string; onPress: () => void; size?: number; selected?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress}
    style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
    <Ionicons name={icon} size={size} color="rgba(255,255,255,0.94)" />
  </Pressable>;
}
const idle = () => () => {};
const StandByTimeline = memo(function StandByTimeline({ songDuration, onSeek, onTouch }: {
  songDuration: number; onSeek: (ratio: number) => void; onTouch: () => void;
}) {
  const active = useAppIsActive();
  const progress = useSyncExternalStore(active ? subscribePlaybackProgress : idle, getPlaybackProgressSnapshot, getPlaybackProgressSnapshot);
  const total = Number.isFinite(progress.duration) && progress.duration > 0 ? progress.duration / 1000 : Number.isFinite(songDuration) && songDuration > 0 ? songDuration : 0;
  const current = Number.isFinite(progress.positionMillis) ? Math.max(0, Math.min(total, progress.positionMillis / 1000)) : 0;
  return <View testID="standby-progress">
    <PlayerSlider onDarkBackground capsuleOnly value={current} minimumValue={0} maximumValue={total || 1} disabled={!active || total <= 0}
      fillColor="#FFFFFF" trackColor="rgba(255,255,255,0.26)" accessibilityLabel="Playback position" onSlidingStart={onTouch}
      onSlidingComplete={seconds => { if (active && total > 0 && Number.isFinite(seconds)) { onTouch(); onSeek(Math.max(0, Math.min(1, seconds / total))); } }} />
    <View style={styles.timeRow}><Text style={styles.time}>{formatDuration(Math.floor(current))}</Text>
      <PlaybackInfo compact color={MUTED} />
      <Text style={styles.time}>{total > 0 ? "-" + formatDuration(Math.ceil(total - current)) : "--:--"}</Text></View>
  </View>;
});
const MUTED = "rgba(255,255,255,0.64)";
const styles = StyleSheet.create({
  surface: { ...StyleSheet.absoluteFillObject, backgroundColor: "#171717", overflow: "hidden", zIndex: 9999 },
  pane: { position: "absolute", top: 0, bottom: 0 },
  back: { position: "absolute", top: 12, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.12)" },
  controlsContent: { flexGrow: 1, justifyContent: "center" },
  header: { flexDirection: "row", alignItems: "center", minHeight: 48 },
  titles: { flex: 1, minWidth: 0, paddingRight: 8 },
  title: { color: "white", fontSize: 17, lineHeight: 22, fontWeight: "600", letterSpacing: -0.25 },
  artist: { color: MUTED, fontSize: 15, lineHeight: 20 },
  iconButton: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.6 },
  transport: { flexDirection: "row", justifyContent: "space-evenly", alignItems: "center", minHeight: 56 },
  volume: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36 },
  volumeSlider: { flex: 1 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 },
  timeRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: -10, gap: 6 },
  time: { color: MUTED, fontSize: 11, fontVariant: ["tabular-nums"] },
  content: { flex: 1, minHeight: 0 },
  contentHeader: { paddingTop: 20, paddingBottom: 6 },
  contentBody: { flex: 1, minHeight: 0, marginHorizontal: -8 },
});

import { memo, useCallback, useEffect, useEffectEvent, useState, useSyncExternalStore, type ComponentProps } from "react";
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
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

const SUBVIEW_TITLES: Record<Exclude<StandByView, "controls">, string> = {
  lyrics: "Lyrics",
  queue: "Up next",
  timer: "Sleep timer",
};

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
  const onHardwareBack = useEffectEvent(() => {
    back();
  });
  useEffect(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => { onHardwareBack(); return true; });
    return () => subscription.remove();
  }, [visible]);
  const run = (action: () => void) => { props.onTouchActivity(); action(); };
  if (!props.visible) return null;

  const isNight = props.standByStyle === "night";
  const titleText = unescapeHtml(props.song?.title || "No song playing");
  const artistText = unescapeHtml(props.song?.artist || "");
  const header = <View testID="standby-track-info" style={styles.header}>
    <View style={styles.titles} accessible accessibilityLabel={titleText + ", " + artistText}>
      <Text numberOfLines={1} style={styles.title}>{titleText}</Text>
      <Text numberOfLines={1} style={styles.artist}>{artistText}</Text>
    </View>
    <IconButton icon={props.liked ? "heart" : "heart-outline"} label={props.liked ? "Remove from liked songs" : "Save to liked songs"}
      selected={props.liked} onPress={() => run(props.onToggleLike)} />
  </View>;

  const repeatLabel = props.repeatMode === "one" ? "Repeat one" : props.repeatMode === "all" ? "Repeat all" : "Repeat off";
  const timerActive = Boolean(props.sleepTimerLabel);
  const volume = Number.isFinite(props.volume) ? Math.max(0, Math.min(1, props.volume!)) : 1;

  return <View testID="standby-overlay" style={styles.surface} onTouchStart={props.onTouchActivity}
    accessibilityViewIsModal onAccessibilityEscape={back}>
    <StandByArtwork
      uri={props.song?.coverUrl}
      width={width}
      height={height}
      night={isNight}
      cardSize={metrics.cardSize}
      cardLeft={metrics.cardLeft}
      cardTop={metrics.cardTop}
    />
    {view === "controls" ? (
      <View
        testID="standby-top-actions"
        style={[
          styles.topActions,
          { top: metrics.controlTop, right: metrics.right },
        ]}
      >
        <Pressable
          testID="standby-appearance-toggle"
          accessibilityRole="button"
          accessibilityLabel={isNight ? "Standard appearance" : "Dim appearance"}
          accessibilityState={{ selected: isNight }}
          onPress={() => run(() => props.onSelectStyle(isNight ? "classic" : "night"))}
          style={({ pressed }) => [styles.topPill, pressed && styles.pressed]}
        >
          <Ionicons name={isNight ? "sunny-outline" : "moon-outline"} size={20} color="#FFFFFF" />
        </Pressable>
        <Pressable
          testID="standby-close-button"
          accessibilityRole="button"
          accessibilityLabel="Close StandBy"
          onPress={back}
          style={({ pressed }) => [styles.topPill, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-down" size={22} color="#FFFFFF" />
        </Pressable>
      </View>
    ) : null}
    <View testID="standby-right-pane" style={[styles.pane, { left: metrics.left, right: metrics.right,
      opacity: props.controlsDimmed && props.standByStyle !== "ambient" ? 0.8 : 1 }]}>
      {view === "controls" ? <ScrollView showsVerticalScrollIndicator={false} bounces={false}
        contentInsetAdjustmentBehavior="never" contentContainerStyle={[
          styles.controlsContent,
          {
            gap: metrics.compact ? 4 : 12,
            paddingTop: metrics.controlTop + (metrics.compact ? 42 : 48),
            paddingBottom: Math.max(metrics.compact ? 12 : 24, insets.bottom + 8),
          },
        ]}>
        {header}
        <StandByTimeline songDuration={props.song?.duration || 0} onSeek={props.onSeek} onTouch={props.onTouchActivity} />
        <View testID="standby-playback-controls" style={styles.transport}>
          <IconButton
            icon="shuffle"
            label={props.isShuffled ? "Turn shuffle off" : "Turn shuffle on"}
            size={21}
            color={props.isShuffled ? "#FFFFFF" : INACTIVE}
            selected={props.isShuffled}
            showDot={props.isShuffled}
            onPress={() => run(props.onToggleShuffle)}
          />
          <IconButton icon="play-skip-back" label="Previous track" size={28} onPress={() => run(props.onSkipPrev)} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={props.transportActive ? "Pause" : "Play"}
            onPress={() => run(props.onTogglePlay)}
            style={({ pressed }) => [styles.playCircle, pressed && styles.pressed]}
          >
            <Ionicons
              name={props.transportActive ? "pause" : "play"}
              size={30}
              color="#000000"
              style={!props.transportActive ? { marginLeft: 3 } : undefined}
            />
          </Pressable>
          <IconButton icon="play-skip-forward" label="Next track" size={28} onPress={() => run(props.onSkipNext)} />
          <IconButton
            icon="repeat"
            label={repeatLabel}
            size={21}
            color={props.repeatMode !== "off" ? "#FFFFFF" : INACTIVE}
            selected={props.repeatMode !== "off"}
            showDot={props.repeatMode !== "off"}
            badge={props.repeatMode === "one" ? "1" : undefined}
            onPress={() => run(props.onToggleRepeat)}
          />
        </View>
        {props.onChangeVolume ? <View style={styles.volume}>
          <Ionicons name="volume-low" size={17} color={MUTED} />
          <View style={styles.volumeSlider}><PlayerSlider onDarkBackground capsuleOnly minimumValue={0} maximumValue={1} value={volume}
            fillColor="#FFFFFF" trackColor="rgba(255,255,255,0.22)" accessibilityLabel="Volume"
            onSlidingStart={props.onTouchActivity} onValueChange={value => { props.onTouchActivity(); if (Number.isFinite(value)) props.onChangeVolume?.(Math.max(0, Math.min(1, value))); }}
            onSlidingComplete={value => { if (Number.isFinite(value)) props.onChangeVolume?.(Math.max(0, Math.min(1, value))); }} /></View>
          <Ionicons name="volume-high" size={18} color={MUTED} />
        </View> : null}
        <View testID="standby-options-bar" style={styles.footer}>
          <IconButton icon="chatbox-ellipses-outline" label="Show lyrics" onPress={() => choose("lyrics")} />
          <IconButton icon="list" label="Show playback queue" onPress={() => choose("queue")} />
          <IconButton
            icon={timerActive ? "timer" : "timer-outline"}
            label={timerActive ? "Sleep timer: " + props.sleepTimerLabel : "Sleep timer"}
            color={timerActive ? "#FFFFFF" : "rgba(255,255,255,0.88)"}
            selected={timerActive}
            showDot={timerActive}
            onPress={() => choose("timer")}
          />
          <AudioOutputPicker color={MUTED} compact onTouchActivity={props.onTouchActivity} />
        </View>
      </ScrollView> : <View style={styles.content}>
        <View style={[styles.contentHeader, { paddingTop: metrics.controlTop }]}>
          <View style={styles.subViewHeader}>
            <Pressable
              testID="standby-subview-back"
              accessibilityRole="button"
              accessibilityLabel="Back to controls"
              onPress={() => choose("controls")}
              style={({ pressed }) => [styles.subViewBack, pressed && styles.pressed]}
            >
              <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
              <Text style={styles.subViewBackText}>Back</Text>
            </Pressable>
            <Text numberOfLines={1} style={styles.subViewTitle}>{SUBVIEW_TITLES[view]}</Text>
            <View style={styles.subViewTrailing}>
              <Pressable
                testID="standby-appearance-toggle"
                accessibilityRole="button"
                accessibilityLabel={isNight ? "Standard appearance" : "Dim appearance"}
                accessibilityState={{ selected: isNight }}
                onPress={() => run(() => props.onSelectStyle(isNight ? "classic" : "night"))}
                style={({ pressed }) => [styles.subViewAction, pressed && styles.pressed]}
              >
                <Ionicons name={isNight ? "sunny-outline" : "moon-outline"} size={20} color="#FFFFFF" />
              </Pressable>
              {view !== "timer" ? (
                <IconButton
                  icon={props.liked ? "heart" : "heart-outline"}
                  label={props.liked ? "Remove from liked songs" : "Save to liked songs"}
                  selected={props.liked}
                  onPress={() => run(props.onToggleLike)}
                />
              ) : null}
            </View>
          </View>
          {view !== "timer" ? (
            <Text numberOfLines={1} style={styles.subViewMeta}>
              {artistText ? `${titleText} · ${artistText}` : titleText}
            </Text>
          ) : null}
        </View>
        <View style={styles.contentBody}>{props.song && <StandByContent view={view} song={props.song} queue={props.queue}
          queueIndex={props.queueIndex} isPlaying={props.isPlaying} onSeek={props.onSeek} onPlayQueueSong={props.onPlayQueueSong}
          onTouchActivity={props.onTouchActivity} onBack={() => choose("controls")} />}</View>
      </View>}
    </View>
  </View>;
});

function IconButton({ icon, label, onPress, size = 22, color = "rgba(255,255,255,0.94)", selected, showDot, badge }: {
  icon: ComponentProps<typeof Ionicons>["name"]; label: string; onPress: () => void; size?: number; color?: string; selected?: boolean; showDot?: boolean; badge?: string;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress}
    style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
    <Ionicons name={icon} size={size} color={color} />
    {badge ? <Text style={styles.badgeText}>{badge}</Text> : null}
    {showDot ? <View style={styles.activeDot} /> : null}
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
      fillColor="#FFFFFF" trackColor="rgba(255,255,255,0.22)" accessibilityLabel="Playback position" onSlidingStart={onTouch}
      onSlidingComplete={seconds => { if (active && total > 0 && Number.isFinite(seconds)) { onTouch(); onSeek(Math.max(0, Math.min(1, seconds / total))); } }} />
    <View style={styles.timeRow}><Text style={styles.time}>{formatDuration(Math.floor(current))}</Text>
      <PlaybackInfo compact color="rgba(255,255,255,0.82)" />
      <Text style={styles.time}>{total > 0 ? "-" + formatDuration(Math.ceil(total - current)) : "--:--"}</Text></View>
  </View>;
});
const MUTED = "rgba(255,255,255,0.64)";
const INACTIVE = "rgba(255,255,255,0.52)";
const styles = StyleSheet.create({
  surface: { ...StyleSheet.absoluteFillObject, backgroundColor: "#0B0D10", overflow: "hidden", zIndex: 9999 },
  pane: { position: "absolute", top: 0, bottom: 0 },
  topActions: { position: "absolute", flexDirection: "row", alignItems: "center", gap: 10, zIndex: 10 },
  topPill: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.14)" },
  controlsContent: { flexGrow: 1, justifyContent: "center" },
  header: { flexDirection: "row", alignItems: "center", minHeight: 48 },
  titles: { flex: 1, minWidth: 0, paddingRight: 8 },
  title: { color: "#FFFFFF", fontSize: 18, lineHeight: 23, fontWeight: "700", letterSpacing: -0.3 },
  artist: { color: MUTED, fontSize: 15, lineHeight: 20 },
  iconButton: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  activeDot: { position: "absolute", bottom: 6, width: 4, height: 4, borderRadius: 2, backgroundColor: "#FFFFFF" },
  badgeText: { position: "absolute", top: 7, right: 7, color: "#FFFFFF", fontSize: 9, fontWeight: "800" },
  playCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0px 6px 14px rgba(0, 0, 0, 0.35)",
  },
  pressed: { opacity: 0.65 },
  transport: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 68 },
  volume: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36 },
  volumeSlider: { flex: 1 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 },
  timeRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: -2, gap: 8 },
  time: { color: MUTED, fontSize: 11, fontVariant: ["tabular-nums"] },
  content: { flex: 1, minHeight: 0 },
  contentHeader: { paddingTop: 14, paddingBottom: 6, gap: 2 },
  subViewHeader: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: 8 },
  subViewBack: { flexDirection: "row", alignItems: "center", minHeight: 44, paddingRight: 8, marginLeft: -6, gap: 2 },
  subViewBackText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  subViewTitle: { flex: 1, color: "#FFFFFF", fontSize: 17, fontWeight: "700", textAlign: "center" },
  subViewTrailing: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end" },
  subViewAction: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  subViewMeta: { color: MUTED, fontSize: 13, lineHeight: 18, paddingLeft: 2 },
  contentBody: { flex: 1, minHeight: 0, marginHorizontal: -8 },
});

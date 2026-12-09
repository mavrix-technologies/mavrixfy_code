import { useAppColors } from "@/contexts/AppearanceContext";
import Ionicons from "@expo/vector-icons/Ionicons";
import { NativeViewGestureHandler, Pressable } from "react-native-gesture-handler";
import React,{ memo,useCallback,useState } from "react";
import {
Text,
View,
type StyleProp,
type ViewStyle,
} from "react-native";

import { PlayerSlider } from "@/components/PlayerSlider";
import { formatDuration } from "@/lib/musicData";
import { clampUnit } from "@/lib/sliderUtils";
import { useStyles } from "../styles/playerScreenStyles";

export type SmoothControlButtonProps = {
  children: React.ReactNode;
  onPress?: () => void;
  onPressIn?: React.ComponentProps<typeof Pressable>["onPressIn"];
  onPressOut?: React.ComponentProps<typeof Pressable>["onPressOut"];
  style?: StyleProp<ViewStyle>;
  hitSlop?: React.ComponentProps<typeof Pressable>["hitSlop"];
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: React.ComponentProps<typeof Pressable>["accessibilityRole"];
  accessibilityState?: React.ComponentProps<typeof Pressable>["accessibilityState"];
};

export function SmoothControlButton({
  children,
  onPress,
  onPressIn,
  onPressOut,
  style,
  hitSlop,
  disabled,
  accessibilityLabel,
  accessibilityRole,
  accessibilityState,
}: SmoothControlButtonProps) {
  const styles = useStyles();
  return (
    <Pressable
      android_disableSound
      disabled={disabled}
      hitSlop={hitSlop}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      accessibilityState={accessibilityState}
      style={({ pressed }) => [style, pressed && styles.quickButtonPressed]}
    >
      {children}
    </Pressable>
  );
}

export function PlayerPlayButton({
  active,
  buttonSize,
  iconSize,
  onAccentColor,
  onPress,
  style,
  accessibilityLabel,
}: {
  active: boolean;
  buttonSize: number;
  iconSize: number;
  onAccentColor: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const Colors = useAppColors();
  const styles = useStyles();
  return (
    <SmoothControlButton
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (active ? "Pause" : "Play")}
      style={[
        styles.playButton,
        {
          width: buttonSize,
          height: buttonSize,
          borderRadius: buttonSize / 2,
          backgroundColor: Colors.primaryFill,
          borderWidth: 1,
          borderColor: Colors.cardBorderStrong,
        },
        style,
      ]}
    >
      <Ionicons
        name={active ? "pause" : "play"}
        size={iconSize}
        color={onAccentColor}
        style={!active ? { marginLeft: 2 } : undefined}
      />
    </SmoothControlButton>
  );
}

PlayerPlayButton.displayName = "PlayerPlayButton";

export type PlayerSpotifyProgressProps = {
  progressRatio: number;
  totalLengthMs: number;
  bufferedRatio?: number;
  isBuffering?: boolean;
  onDarkBackground?: boolean;
  totalSongSec: number;
  isShortScreen: boolean;
  seekTo: (ratio: number) => void;
  onSeekingChange: (isSeeking: boolean) => void;
};

export const PlayerSpotifyProgress = memo(function PlayerSpotifyProgress({
  progressRatio,
  totalLengthMs,
  bufferedRatio,
  isBuffering,
  onDarkBackground = false,
  totalSongSec,
  isShortScreen,
  seekTo,
  onSeekingChange,
}: PlayerSpotifyProgressProps) {
  const styles = useStyles();
  const [scrubProgress, setScrubProgress] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);

  const currentRatio = isScrubbing ? scrubProgress : progressRatio;
  const safeSongDuration = Number.isFinite(totalSongSec) ? Math.max(0, totalSongSec) : 0;
  const currentPosMs = Math.round(totalLengthMs * currentRatio);
  const currentTimeSec = Math.floor(currentPosMs / 1000);
  const totalDurationSec = Math.floor(totalLengthMs / 1000);
  const effectiveDurationSec = totalDurationSec > 0 ? totalDurationSec : safeSongDuration;
  const canSeek = effectiveDurationSec > 0 || safeSongDuration > 0;
  const displayDuration =
    totalDurationSec > 0 ? formatDuration(totalDurationSec) : formatDuration(safeSongDuration);

  const updateSeeking = useCallback(
    (next: boolean) => onSeekingChange(next),
    [onSeekingChange]
  );

  const currentDisplayTime = formatDuration(
    Math.min(effectiveDurationSec, currentTimeSec)
  );

  const handleSlidingStart = useCallback(() => {
    setIsScrubbing(true);
    updateSeeking(true);
  }, [updateSeeking]);

  const handleValueChange = useCallback((value: number) => {
    const normalized = clampUnit(value);
    setScrubProgress(normalized);
  }, []);

  const handleSlidingComplete = useCallback((value: number) => {
    const normalized = clampUnit(value);
    setIsScrubbing(false);
    updateSeeking(false);
    setScrubProgress(normalized);
    seekTo(normalized);
  }, [seekTo, updateSeeking]);

  const handleSlidingCancel = useCallback(() => {
    setIsScrubbing(false);
    updateSeeking(false);
    setScrubProgress(progressRatio);
  }, [progressRatio, updateSeeking]);

  return (
    <View
      style={[
        styles.spotifyProgressWrap,
        { marginHorizontal: isShortScreen ? 16 : 20 },
      ]}
    >
      <NativeViewGestureHandler disallowInterruption>
      <View collapsable={false}>
      <PlayerSlider
        value={currentRatio}
        minimumValue={0}
        maximumValue={1}
        bufferedValue={bufferedRatio}
        isBuffering={isBuffering}
        onDarkBackground={onDarkBackground}
        onSlidingStart={handleSlidingStart}
        onValueChange={handleValueChange}
        onSlidingComplete={handleSlidingComplete}
        onSlidingCancel={handleSlidingCancel}
        disabled={!canSeek}
        accessible
        accessibilityLabel="Playback position"
        accessibilityRole="adjustable"
        accessibilityValue={{
          text: `${currentDisplayTime} of ${displayDuration}`,
        }}
      />
      </View>
      </NativeViewGestureHandler>
      <View style={styles.spotifyTimeRow} pointerEvents="none">
        <Text style={[styles.spotifyTimeText, onDarkBackground ? { color: "rgba(255, 255, 255, 0.80)" } : null]}>{currentDisplayTime}</Text>
        <Text style={[styles.spotifyTimeText, onDarkBackground ? { color: "rgba(255, 255, 255, 0.80)" } : null]}>{displayDuration}</Text>
      </View>
    </View>
  );
});

PlayerSpotifyProgress.displayName = "PlayerSpotifyProgress";

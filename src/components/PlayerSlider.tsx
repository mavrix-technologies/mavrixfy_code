import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import React,{ memo,useCallback,useEffect,useMemo,useRef } from "react";
import { StyleSheet,View } from "react-native";
import { Gesture,GestureDetector } from "react-native-gesture-handler";
import Reanimated,{
Easing,
cancelAnimation,
useAnimatedStyle,
useSharedValue,
withRepeat,
withTiming,
} from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";

import {
PLAYER_SLIDER_MAXIMUM_TRACK_COLOR,
PLAYER_SLIDER_MINIMUM_TRACK_COLOR,
PLAYER_SLIDER_THUMB_COLOR,
PLAYER_SLIDER_THUMB_SIZE,
PLAYER_SLIDER_TOUCH_HEIGHT,
clampUnit,
progressFromGestureX,
} from "@/lib/sliderUtils";

export type PlayerSliderProps = {
  value: number;
  minimumValue: number;
  maximumValue: number;
  disabled?: boolean;
  bufferedValue?: number;
  isBuffering?: boolean;
  onDarkBackground?: boolean;
  capsuleOnly?: boolean;
  trackColor?: string;
  fillColor?: string;
  onSlidingStart?: () => void;
  onValueChange?: (value: number) => void;
  onSlidingComplete?: (value: number) => void;
  onSlidingCancel?: () => void;
  accessible?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: React.ComponentProps<typeof View>["accessibilityRole"];
  accessibilityValue?: React.ComponentProps<typeof View>["accessibilityValue"];
};

export const PlayerSlider = memo(function PlayerSlider({
  value,
  minimumValue,
  maximumValue,
  disabled = false,
  bufferedValue = 0,
  isBuffering = false,
  onDarkBackground = false,
  capsuleOnly = false,
  trackColor,
  fillColor,
  onSlidingStart,
  onValueChange,
  onSlidingComplete,
  onSlidingCancel,
  accessible,
  accessibilityLabel,
  accessibilityRole,
  accessibilityValue,
}: PlayerSliderProps) {
  const styles = useStyles();
  const Colors = useAppColors();
  const useDarkTrack = onDarkBackground || Colors.darkMode;
  const range = maximumValue - minimumValue;
  const normalizedValue = range > 0 ? clampUnit((value - minimumValue) / range) : 0;
  const normalizedBuffer = range > 0 ? clampUnit((bufferedValue - minimumValue) / range) : 0;
  const trackWidth = useSharedValue(0);
  const visualProgress = useSharedValue(normalizedValue);
  const bufferedProgress = useSharedValue(normalizedBuffer);
  const loadingOpacity = useSharedValue(1);
  const isSlidingShared = useSharedValue(0);
  const didCompleteGesture = useSharedValue(0);
  const isSlidingRef = useRef(false);
  const lastProgressUpdateRef = useRef(0);

  useEffect(() => {
    scheduleOnUI((next: number, buffering: boolean) => {
      "worklet";
      if (isSlidingShared.value === 0) {
        visualProgress.value = buffering ? next : withTiming(next, { duration: 500, easing: Easing.linear });
      }
    }, normalizedValue, isBuffering);
  }, [isBuffering, isSlidingShared, normalizedValue, visualProgress]);

  useEffect(() => {
    bufferedProgress.value = withTiming(normalizedBuffer, { duration: 500, easing: Easing.linear });
  }, [bufferedProgress, normalizedBuffer]);

  useEffect(() => {
    if (isBuffering) {
      loadingOpacity.value = withRepeat(withTiming(0.78, { duration: 900 }), -1, true);
    } else {
      loadingOpacity.value = 1;
    }
    return () => cancelAnimation(loadingOpacity);
  }, [isBuffering, loadingOpacity]);

  useEffect(() => {
    if (!disabled) return;
    isSlidingRef.current = false;
    isSlidingShared.value = 0;
  }, [disabled, isSlidingShared]);

  const emitValue = useCallback(
    (nextProgress: number, shouldComplete: boolean) => {
      const now = Date.now();
      if (!shouldComplete && now - lastProgressUpdateRef.current < 50) return;
      lastProgressUpdateRef.current = now;
      const nextValue = minimumValue + clampUnit(nextProgress) * range;
      onValueChange?.(nextValue);
      if (!shouldComplete) return;

      isSlidingRef.current = false;
      onSlidingComplete?.(nextValue);
    },
    [minimumValue, onSlidingComplete, onValueChange, range]
  );

  const beginSliding = useCallback(() => {
    if (isSlidingRef.current) return;
    isSlidingRef.current = true;
    onSlidingStart?.();
  }, [onSlidingStart]);

  const cancelSliding = useCallback(() => {
    if (!isSlidingRef.current) return;
    isSlidingRef.current = false;
    onSlidingCancel?.();
  }, [onSlidingCancel]);

  const handleAccessibilityAction = useCallback(
    (event: { nativeEvent: { actionName: string } }) => {
      if (disabled || range <= 0) return;
      const step = range / 20;
      const direction = event.nativeEvent.actionName === "increment" ? 1 : -1;
      const nextValue = Math.min(maximumValue, Math.max(minimumValue, value + step * direction));
      onSlidingStart?.();
      onValueChange?.(nextValue);
      onSlidingComplete?.(nextValue);
    },
    [disabled, maximumValue, minimumValue, onSlidingComplete, onSlidingStart, onValueChange, range, value]
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled)
        .minDistance(0)
        .onTouchesDown((event) => {
          const touch = event.allTouches[0] ?? event.changedTouches[0];
          if (!touch) return;

          didCompleteGesture.value = 0;
          isSlidingShared.value = 1;
          const nextProgress = progressFromGestureX(touch.x, trackWidth.value);
          visualProgress.value = nextProgress;
          scheduleOnRN(beginSliding);
          scheduleOnRN(emitValue, nextProgress, false);
        })
        .onBegin((event) => {
          if (isSlidingShared.value > 0) return;

          didCompleteGesture.value = 0;
          isSlidingShared.value = 1;
          const nextProgress = progressFromGestureX(event.x, trackWidth.value);
          visualProgress.value = nextProgress;
          scheduleOnRN(beginSliding);
          scheduleOnRN(emitValue, nextProgress, false);
        })
        .onUpdate((event) => {
          const nextProgress = progressFromGestureX(event.x, trackWidth.value);
          visualProgress.value = nextProgress;
          scheduleOnRN(emitValue, nextProgress, false);
        })
        .onEnd(() => {
          if (didCompleteGesture.value === 1) return;

          didCompleteGesture.value = 1;
          scheduleOnRN(emitValue, visualProgress.value, true);
        })
        .onTouchesUp((event) => {
          if (didCompleteGesture.value === 1) return;

          const touch = event.changedTouches[0] ?? event.allTouches[0];
          if (!touch) return;

          const nextProgress = progressFromGestureX(touch.x, trackWidth.value);
          visualProgress.value = nextProgress;
          didCompleteGesture.value = 1;
          scheduleOnRN(emitValue, nextProgress, true);
        })
        .onFinalize(() => {
          isSlidingShared.value = 0;
          if (didCompleteGesture.value === 0) {
            scheduleOnRN(cancelSliding);
          }
        }),
    [beginSliding, cancelSliding, didCompleteGesture, disabled, emitValue, isSlidingShared, trackWidth, visualProgress]
  );

  const fillAnimatedStyle = useAnimatedStyle(() => ({
    width: Math.max(0, trackWidth.value * visualProgress.value),
  }));
  const bufferAnimatedStyle = useAnimatedStyle(() => ({
    width: Math.max(0, trackWidth.value * bufferedProgress.value),
  }));
  const loadingAnimatedStyle = useAnimatedStyle(() => ({
    opacity: loadingOpacity.value,
  }));

  const thumbAnimatedStyle = useAnimatedStyle(() => ({
    opacity: disabled ? 0.45 : 1,
    transform: [
      {
        translateX: Math.max(0, trackWidth.value * visualProgress.value) - PLAYER_SLIDER_THUMB_SIZE / 2,
      },
      { scale: isSlidingShared.value ? 1.16 : 1 },
    ],
  }));

  return (
    <GestureDetector gesture={panGesture}>
      <View
        accessible={accessible}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        accessibilityLabel={accessibilityLabel}
        accessibilityRole={accessibilityRole}
        accessibilityValue={accessibilityValue}
        onAccessibilityAction={handleAccessibilityAction}
        onLayout={(event) => {
          trackWidth.value = Math.max(1, event.nativeEvent.layout.width);
        }}
        style={[styles.playerSlider, disabled && styles.playerSliderDisabled]}
      >
        <Reanimated.View style={[styles.playerSliderTrack, capsuleOnly && styles.capsuleTrack, useDarkTrack && styles.darkTrack, trackColor ? { backgroundColor: trackColor } : null, loadingAnimatedStyle]}>
          <Reanimated.View style={[styles.playerSliderFill, styles.playerSliderBuffer, useDarkTrack && styles.darkBuffer, bufferAnimatedStyle]} />
          <Reanimated.View style={[styles.playerSliderFill, useDarkTrack && styles.darkFill, fillColor ? { backgroundColor: fillColor } : null, fillAnimatedStyle]} />
        </Reanimated.View>
        {!capsuleOnly && <Reanimated.View pointerEvents="none" style={[styles.playerSliderThumb, useDarkTrack && styles.darkThumb, fillColor ? { backgroundColor: fillColor } : null, thumbAnimatedStyle]} />}
      </View>
    </GestureDetector>
  );
});

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  playerSlider: {
    width: "100%",
    height: PLAYER_SLIDER_TOUCH_HEIGHT,
    marginVertical: 0,
    justifyContent: "center",
    position: "relative",
  },
  playerSliderDisabled: {
    opacity: 0.7,
  },
  playerSliderTrack: {
    width: "100%",
    height: 4,
    borderRadius: 999,
    backgroundColor: Colors.inactive,
    overflow: "hidden",
  },
  capsuleTrack: {
    height: 7,
    borderRadius: 3.5,
  },
  playerSliderFill: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: 999,
    backgroundColor: Colors.text,
  },
  playerSliderThumb: {
    position: "absolute",
    left: 0,
    top: (PLAYER_SLIDER_TOUCH_HEIGHT - PLAYER_SLIDER_THUMB_SIZE) / 2,
    width: PLAYER_SLIDER_THUMB_SIZE,
    height: PLAYER_SLIDER_THUMB_SIZE,
    borderRadius: PLAYER_SLIDER_THUMB_SIZE / 2,
    backgroundColor: Colors.text,
  },
  playerSliderBuffer: {
    backgroundColor: Colors.darkMode ? "rgba(247,250,255,0.16)" : Colors.subtext,
  },
  darkTrack: { backgroundColor: PLAYER_SLIDER_MAXIMUM_TRACK_COLOR },
  darkFill: { backgroundColor: PLAYER_SLIDER_MINIMUM_TRACK_COLOR },
  darkThumb: { backgroundColor: PLAYER_SLIDER_THUMB_COLOR },
  darkBuffer: { backgroundColor: "rgba(247,250,255,0.16)" },
}));

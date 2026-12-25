import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, type LayoutChangeEvent } from "react-native";
import Animated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useAnimatedReaction, useAnimatedStyle,
  useReducedMotion, useSharedValue, withTiming, type SharedValue,
} from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import bars from "../../../assets/branding/mavrixfy-bars.json";
import motion from "../../../assets/branding/launch-motion.json";
import { getLaunchBarFrame, getLaunchGlowFrame, LAUNCH_REVEAL_MS } from "./launchMotion";
import { hideNativeSplash } from "./nativeSplash";

const imageWidth = 224;
const glowSize = 320;
const unit = imageWidth / 1024;

const LaunchGlow = memo(function LaunchGlow({ clock, isDark }: { clock: SharedValue<number>; isDark: boolean }) {
  const animatedStyle = useAnimatedStyle(() => {
    const frame = getLaunchGlowFrame(clock.get(), isDark);
    return { opacity: frame.opacity, transform: [{ scale: frame.scale }] };
  });
  return (
    <Animated.View
      testID="launch-glow"
      pointerEvents="none"
      accessible={false}
      style={[stylesStatic.glow, animatedStyle]}
    >
      <Svg width={glowSize} height={glowSize} viewBox={`0 0 ${glowSize} ${glowSize}`} accessible={false}>
        <Defs>
          <RadialGradient id="launch-ambient-halo" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0%" stopColor="#00E1BC" stopOpacity={isDark ? 0.95 : 0.72} />
            <Stop offset="42%" stopColor="#00B8F4" stopOpacity={isDark ? 0.42 : 0.28} />
            <Stop offset="100%" stopColor="#0080FB" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={glowSize / 2} cy={glowSize / 2} r={glowSize / 2} fill="url(#launch-ambient-halo)" />
      </Svg>
    </Animated.View>
  );
});

const LaunchBar = memo(function LaunchBar({ index, clock }: { index: number; clock: SharedValue<number> }) {
  const bar = bars[index];
  const animatedStyle = useAnimatedStyle(() => {
    const frame = getLaunchBarFrame(clock.get(), index);
    return { opacity: frame.opacity, transform: [{ translateY: frame.translateY }, { scaleY: frame.scaleY }] };
  });
  return (
    <Animated.View testID={`launch-bar-${index}`} renderToHardwareTextureAndroid shouldRasterizeIOS
      style={[{
        position: "absolute", left: bar.x * unit, top: bar.y * unit,
        width: bar.width * unit, height: bar.height * unit,
      }, animatedStyle]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${bar.width} ${bar.height}`} accessible={false}>
        <Defs>
          <LinearGradient id={`launch-fill-${index}`} x1="0%" y1="0%" x2="0%" y2="100%">
            {bar.stops.map((stop, stopIndex) => <Stop key={stopIndex} offset={stop.offset} stopColor={stop.color} />)}
          </LinearGradient>
        </Defs>
        <Rect width={bar.width} height={bar.height} rx={bar.rx} fill={`url(#launch-fill-${index})`} />
      </Svg>
    </Animated.View>
  );
});

/** Center-out reveal with ambient halo and scale-through fade into Home. */
export function LaunchSplash({ ready, onComplete }: { ready: boolean; onComplete: () => void }) {
  const Colors = useAppColors();
  const styles = useStyles();
  const isDark = Boolean(Colors.darkMode);
  const [laidOut, setLaidOut] = useState(false);
  const [logoReady, setLogoReady] = useState(false);
  const clock = useSharedValue(0);
  const opacity = useSharedValue(1);
  const exitScale = useSharedValue(1);
  const canExit = useSharedValue(false);
  const started = useSharedValue(false);
  const exiting = useSharedValue(false);
  const active = useSharedValue(true);
  const reduceMotion = useReducedMotion();
  const complete = useRef(false);
  const mounted = useRef(true);
  const markLaidOut = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    if (layout.width > 0 && layout.height > 0) setLaidOut(true);
  }, []);
  const markLogoReady = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    if (layout.width > 0 && layout.height > 0) setLogoReady(true);
  }, []);
  const finish = useCallback(() => {
    if (!mounted.current || complete.current) return;
    complete.current = true;
    onComplete();
  }, [onComplete]);

  useEffect(() => { canExit.set(ready); }, [ready, canExit]);

  useEffect(() => {
    mounted.current = true;
    active.set(true);
    return () => {
      mounted.current = false;
      active.set(false);
      cancelAnimation(clock);
      cancelAnimation(opacity);
      cancelAnimation(exitScale);
    };
  }, [active, clock, opacity, exitScale]);

  useEffect(() => {
    if (!laidOut || !logoReady) return;
    // Dispatch native dismissal without waiting for its JS acknowledgement.
    void hideNativeSplash("logoReady");
    started.set(true);
    clock.set(reduceMotion ? LAUNCH_REVEAL_MS : withTiming(LAUNCH_REVEAL_MS, {
      duration: LAUNCH_REVEAL_MS, easing: Easing.linear,
    }));
  }, [laidOut, logoReady, clock, started, reduceMotion]);

  useEffect(() => {
    if (!ready || !laidOut || !logoReady) return;
    // Recover a cancelled animation or lost completion callback without waiting forever.
    const deadline = (reduceMotion ? 0 : LAUNCH_REVEAL_MS) + (reduceMotion ? motion.reducedFadeMs : motion.fadeMs) + 400;
    const timer = setTimeout(finish, deadline);
    return () => clearTimeout(timer);
  }, [ready, laidOut, logoReady, reduceMotion, finish]);

  useAnimatedReaction(
    () => active.get() && started.get() && canExit.get() && clock.get() >= LAUNCH_REVEAL_MS,
    shouldExit => {
      if (!shouldExit || exiting.get()) return;
      exiting.set(true);
      const exitDuration = reduceMotion ? motion.reducedFadeMs : motion.fadeMs;
      if (!reduceMotion) {
        exitScale.set(withTiming(motion.exitScale, {
          duration: exitDuration,
          easing: Easing.out(Easing.cubic),
        }));
      }
      // This handoff stays on the UI thread, even if JS is busy mounting Home.
      opacity.set(withTiming(0, {
        duration: exitDuration,
        easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.Never,
      }, finished => {
        if (finished && active.get()) scheduleOnRN(finish);
      }));
    },
  );

  const overlayStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const logoStyle = useAnimatedStyle(() => ({ transform: [{ scale: exitScale.get() }] }));
  const overlayProps = useAnimatedProps(() => ({ pointerEvents: opacity.get() <= 0.05 ? "none" as const : "auto" as const }));
  return (
    <Animated.View testID="launch-splash" onLayout={markLaidOut} animatedProps={overlayProps}
      accessible accessibilityRole="progressbar" accessibilityLabel="Mavrixfy is starting"
      style={[styles.overlay, overlayStyle]}>
      <Animated.View style={[styles.logo, logoStyle]} onLayout={markLogoReady} testID="launch-logo" accessible={false}>
        {!reduceMotion && <LaunchGlow clock={clock} isDark={isDark} />}
        {bars.map((bar, index) => (
          <LaunchBar
            key={`${bar.x}-${bar.y}-${bar.width}-${bar.height}`}
            index={index}
            clock={clock}
          />
        ))}
      </Animated.View>
    </Animated.View>
  );
}

const stylesStatic = StyleSheet.create({
  glow: {
    position: "absolute",
    left: (imageWidth - glowSize) / 2,
    top: (imageWidth - glowSize) / 2,
    width: glowSize,
    height: glowSize,
  },
});

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject, zIndex: 1001, backgroundColor: Colors.darkMode ? "#10141A" : Colors.background,
    alignItems: "center", justifyContent: "center",
  },
  logo: { width: imageWidth, height: imageWidth, alignItems: "center", justifyContent: "center" },
}));

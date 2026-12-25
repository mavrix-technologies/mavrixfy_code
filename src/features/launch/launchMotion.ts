import bars from "../../../assets/branding/mavrixfy-bars.json";
import motion from "../../../assets/branding/launch-motion.json";

const CENTER_INDEX = (bars.length - 1) / 2;
const MAX_WAVE_STEP = Math.floor(bars.length / 2) - 1;

export function getLaunchWaveStep(index: number): number {
  "worklet";
  return Math.max(0, Math.round(Math.abs(index - CENTER_INDEX) - 0.5));
}

export const LAUNCH_REVEAL_MS = MAX_WAVE_STEP * motion.staggerMs + motion.barDurationMs;

/** Center-out "audio ignition" frame math shared by every bar on one UI-thread clock. */
export function getLaunchBarFrame(elapsedMs: number, index: number) {
  "worklet";
  const delay = getLaunchWaveStep(index) * motion.staggerMs;
  const time = Math.max(0, Math.min(1, (elapsedMs - delay) / motion.barDurationMs));
  // Smooth quartic ease-out for a silky spring-like settle without harsh stops.
  const progress = 1 - (1 - time) ** 4;
  const scaleY = progress < motion.overshootAt
    ? motion.initialScaleY + (motion.overshootScaleY - motion.initialScaleY) * (progress / motion.overshootAt)
    : motion.overshootScaleY + (1 - motion.overshootScaleY) * ((progress - motion.overshootAt) / (1 - motion.overshootAt));
  return { opacity: Math.min(1, progress / motion.opacityAt), translateY: motion.rise * (1 - progress), scaleY };
}

/** Subtle radial aura synced to the same shared UI-thread clock. */
export function getLaunchGlowFrame(elapsedMs: number, isDark: boolean) {
  "worklet";
  const norm = Math.max(0, Math.min(1, elapsedMs / LAUNCH_REVEAL_MS));
  const peak = isDark ? 0.24 : 0.14;
  const rest = isDark ? 0.1 : 0.06;
  // Bell-curve rise into a calm ambient rest halo as bars lock in.
  const opacity = norm < 0.45
    ? peak * (1 - (1 - norm / 0.45) ** 2)
    : peak + (rest - peak) * ((norm - 0.45) / 0.55);
  const scale = 0.84 + 0.2 * (1 - (1 - norm) ** 3);
  return { opacity, scale };
}

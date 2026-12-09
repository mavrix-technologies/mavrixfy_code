import { createContext, useEffect } from "react";
import { cancelAnimation, Easing, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";

export const HomeRefreshProgress = createContext<{
  progress: SharedValue<number>;
  suggestedIds?: ReadonlySet<string>;
} | null>(null);

export function useHomeRefreshActivity(refreshing: boolean) {
  const progress = useSharedValue(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!refreshing || reduceMotion) return;
    progress.value = 0;
    progress.value = withRepeat(withTiming(1, { duration: 1250, easing: Easing.linear }), -1);
    return () => cancelAnimation(progress);
  }, [progress, reduceMotion, refreshing]);

  return progress;
}

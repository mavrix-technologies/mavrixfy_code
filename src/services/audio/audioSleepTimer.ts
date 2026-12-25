import type { SleepTimerSelection,SleepTimerState } from "@/types/playbackTypes";
import { showGlobalToast } from "@/utils/globalToast";
import { useCallback,useEffect,useRef,useState } from "react";
import { AppState } from "react-native";
import { formatSleepTimerDuration, isValidSleepTimerDuration } from "./sleepTimerDuration";

interface UseAudioSleepTimerOptions {
  onTimerExpire: () => void;
  onEndOfQueueChange?: (enabled: boolean) => void;
}

export function useAudioSleepTimer({ onTimerExpire, onEndOfQueueChange }: UseAudioSleepTimerOptions) {
  const [sleepTimer, setSleepTimerState] = useState<SleepTimerState | null>(null);
  const sleepTimerRef = useRef<SleepTimerState | null>(null);
  const sleepTimerTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onEndOfQueueChangeRef = useRef(onEndOfQueueChange);
  const onTimerExpireRef = useRef(onTimerExpire);

  useEffect(() => {
    onEndOfQueueChangeRef.current = onEndOfQueueChange;
  }, [onEndOfQueueChange]);

  useEffect(() => {
    onTimerExpireRef.current = onTimerExpire;
  }, [onTimerExpire]);

  useEffect(() => {
    sleepTimerRef.current = sleepTimer;
  }, [sleepTimer]);

  const clearSleepTimerTimeout = useCallback(() => {
    if (sleepTimerTimeoutRef.current) {
      clearTimeout(sleepTimerTimeoutRef.current);
      sleepTimerTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    clearSleepTimerTimeout();
    onEndOfQueueChangeRef.current?.(false);
  }, [clearSleepTimerTimeout]);

  const clearSleepTimer = useCallback(() => {
    clearSleepTimerTimeout();
    onEndOfQueueChangeRef.current?.(false);
    sleepTimerRef.current = null;
    setSleepTimerState(null);
  }, [clearSleepTimerTimeout]);

  const fireExpiredTimer = useCallback(() => {
    onTimerExpireRef.current();
    clearSleepTimer();
    showGlobalToast("Sleep timer ended playback");
  }, [clearSleepTimer]);

  const scheduleRemaining = useCallback((endsAt: number) => {
    clearSleepTimerTimeout();
    const remainingMs = endsAt - Date.now();
    if (remainingMs <= 0) {
      fireExpiredTimer();
      return;
    }
    sleepTimerTimeoutRef.current = setTimeout(() => {
      fireExpiredTimer();
    }, remainingMs);
  }, [clearSleepTimerTimeout, fireExpiredTimer]);

  // Android Doze / iOS background suspension can drift JS setTimeout. Reconcile
  // against the wall-clock endsAt deadline whenever the app returns active.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") return;
      const active = sleepTimerRef.current;
      if (active?.mode === "duration" && typeof active.endsAt === "number") {
        scheduleRemaining(active.endsAt);
      }
    });
    return () => subscription.remove();
  }, [scheduleRemaining]);

  const setSleepTimer = useCallback(
    (selection: SleepTimerSelection) => {
      if (selection !== "end-of-stack" && !isValidSleepTimerDuration(selection)) return;
      clearSleepTimerTimeout();

      if (selection === "end-of-stack") {
        onEndOfQueueChangeRef.current?.(true);
        const nextTimer: SleepTimerState = {
          mode: "end-of-stack",
          label: "End of queue",
          endsAt: null,
        };
        sleepTimerRef.current = nextTimer;
        setSleepTimerState(nextTimer);
        showGlobalToast("Sleep timer set for end of queue");
        return;
      }

      const minutes = selection;
      onEndOfQueueChangeRef.current?.(false);
      const endsAt = Date.now() + minutes * 60 * 1000;
      const nextTimer: SleepTimerState = {
        mode: "duration",
        label: formatSleepTimerDuration(minutes),
        endsAt,
      };
      sleepTimerRef.current = nextTimer;
      setSleepTimerState(nextTimer);
      showGlobalToast(`Sleep timer set for ${nextTimer.label}`);

      scheduleRemaining(endsAt);
    },
    [clearSleepTimerTimeout, scheduleRemaining]
  );

  return {
    sleepTimer,
    sleepTimerRef,
    setSleepTimer,
    clearSleepTimer,
  };
}

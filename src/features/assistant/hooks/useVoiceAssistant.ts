import { showGlobalToast } from "@/utils/globalToast";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  type RecordingOptions,
} from "expo-audio";
import { File } from "expo-file-system";
import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useRef, useState } from "react";

export interface UseVoiceAssistantOptions {
  onAudioCaptured: (audioBase64: string, mimeType: string) => Promise<void> | void;
  onNoSpeech?: () => void;
  onBeforeListen?: () => void;
}

const MAX_RECORDING_MS = 20_000;
const METER_POLL_MS = 120;

const VOICE_RECORDING_PRESET: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  isMeteringEnabled: true,
};

async function readAudioAsBase64(uri: string): Promise<string> {
  try {
    const file = new File(uri);
    if (file.exists) {
      return await file.base64();
    }
  } catch {
    // Fall back to legacy FileSystem API
  }
  const FileSystem = await import("expo-file-system/legacy");
  return await FileSystem.readAsStringAsync(uri, { encoding: "base64" });
}

export function useVoiceAssistant({
  onAudioCaptured,
  onNoSpeech,
  onBeforeListen,
}: UseVoiceAssistantOptions) {
  const recorder = useAudioRecorder(VOICE_RECORDING_PRESET);
  const [isListening, setIsListening] = useState(false);
  const [voiceLevel, setVoiceLevel] = useState(0);

  const mountedRef = useRef(true);
  const listeningRef = useRef(false);
  const busyRef = useRef(false);
  const meterTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const maxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const callbacksRef = useRef({ onAudioCaptured, onNoSpeech, onBeforeListen });
  useEffect(() => {
    callbacksRef.current = { onAudioCaptured, onNoSpeech, onBeforeListen };
  }, [onAudioCaptured, onBeforeListen, onNoSpeech]);

  const clearTimers = useCallback(() => {
    if (meterTimerRef.current !== null) {
      clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    if (maxTimerRef.current !== null) {
      clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
  }, []);

  const restoreAudioMode = useCallback(async () => {
    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
        interruptionMode: "doNotMix",
      });
    } catch {
      // Non-fatal
    }
  }, []);

  const stopListening = useCallback(async () => {
    clearTimers();
    if (!listeningRef.current) {
      if (mountedRef.current) {
        setIsListening(false);
        setVoiceLevel(0);
      }
      return;
    }
    listeningRef.current = false;
    if (mountedRef.current) {
      setIsListening(false);
      setVoiceLevel(0);
    }
    await recorder.stop().catch(() => {});
    await restoreAudioMode();
  }, [clearTimers, recorder, restoreAudioMode]);

  const stopAndSend = useCallback(async () => {
    if (!listeningRef.current || busyRef.current) return;
    busyRef.current = true;
    clearTimers();
    listeningRef.current = false;
    if (mountedRef.current) {
      setIsListening(false);
      setVoiceLevel(0);
    }

    let capturedAudio: string | null = null;
    try {
      const preStopUri = recorder.uri;
      await recorder.stop().catch(() => {});
      await restoreAudioMode();

      const uri = recorder.uri || preStopUri || recorder.getStatus().url;
      if (!uri) {
        if (mountedRef.current) callbacksRef.current.onNoSpeech?.();
        return;
      }

      const audioBase64 = await readAudioAsBase64(uri);
      if (!audioBase64) {
        if (mountedRef.current) callbacksRef.current.onNoSpeech?.();
        return;
      }
      capturedAudio = audioBase64;
    } catch (err) {
      if (__DEV__) console.warn("[MavVoice] stopAndSend failed:", err);
      if (mountedRef.current) showGlobalToast("Could not process voice input");
    } finally {
      busyRef.current = false;
    }

    if (capturedAudio && mountedRef.current) {
      void Haptics.selectionAsync().catch(() => {});
      await callbacksRef.current.onAudioCaptured(capturedAudio, "audio/mp4");
    }
  }, [clearTimers, recorder, restoreAudioMode]);

  const startListening = useCallback(async () => {
    if (listeningRef.current || busyRef.current) return;
    busyRef.current = true;
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!mountedRef.current) return;
      if (!permission.granted) {
        showGlobalToast("Allow microphone access to use Mav Voice");
        return;
      }

      callbacksRef.current.onBeforeListen?.();
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync(VOICE_RECORDING_PRESET);
      if (!mountedRef.current) {
        await recorder.stop().catch(() => {});
        await restoreAudioMode();
        return;
      }

      recorder.record();
      listeningRef.current = true;
      setIsListening(true);
      setVoiceLevel(0);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

      clearTimers();
      meterTimerRef.current = setInterval(() => {
        if (!listeningRef.current || !mountedRef.current) return;
        const db = recorder.getStatus().metering;
        if (typeof db === "number") {
          setVoiceLevel(Math.max(0, Math.min(1, (db + 55) / 45)));
        }
      }, METER_POLL_MS);

      maxTimerRef.current = setTimeout(() => {
        void stopAndSend();
      }, MAX_RECORDING_MS);
    } catch (err) {
      if (__DEV__) console.warn("[MavVoice] startListening failed:", err);
      clearTimers();
      listeningRef.current = false;
      if (mountedRef.current) {
        setIsListening(false);
        setVoiceLevel(0);
        showGlobalToast("Could not access microphone right now");
      }
      await restoreAudioMode();
    } finally {
      busyRef.current = false;
    }
  }, [clearTimers, recorder, restoreAudioMode, stopAndSend]);

  const toggleListening = useCallback(() => {
    if (listeningRef.current) {
      void stopAndSend();
    } else {
      void startListening();
    }
  }, [startListening, stopAndSend]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();
      if (listeningRef.current) {
        listeningRef.current = false;
        void recorder.stop().catch(() => {});
        void restoreAudioMode();
      }
    };
  }, [clearTimers, recorder, restoreAudioMode]);

  return {
    isListening,
    voiceLevel,
    startListening,
    stopListening,
    toggleListening,
  };
}

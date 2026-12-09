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

const MAX_RECORDING_MS = 9_000;
const VAD_POLL_MS = 100;
const CALIBRATION_MS = 280;
const MIN_LISTEN_MS = 450;
const SILENCE_AFTER_SPEECH_MS = 850;
const NO_SPEECH_TIMEOUT_MS = 5_000;

const VOICE_RECORDING_PRESET: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 32000,
  isMeteringEnabled: true,
  android: {
    ...RecordingPresets.HIGH_QUALITY.android,
    sampleRate: 16000,
    audioSource: "voice_communication",
  },
  ios: {
    ...RecordingPresets.HIGH_QUALITY.ios,
    sampleRate: 16000,
  },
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
  const stoppingRef = useRef(false);
  const autoStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const callbacksRef = useRef({ onAudioCaptured, onNoSpeech, onBeforeListen });
  useEffect(() => {
    callbacksRef.current = { onAudioCaptured, onNoSpeech, onBeforeListen };
  }, [onAudioCaptured, onBeforeListen, onNoSpeech]);

  const clearTimers = useCallback(() => {
    if (autoStopTimerRef.current !== null) {
      clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    if (vadTimerRef.current !== null) {
      clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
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

  const stopAndCapture = useCallback(
    async (hadSpeech = true) => {
      if (!listeningRef.current || stoppingRef.current) return;
      stoppingRef.current = true;
      clearTimers();
      listeningRef.current = false;
      if (mountedRef.current) {
        setIsListening(false);
        setVoiceLevel(0);
      }

      let capturedAudio: string | null = null;
      try {
        await recorder.stop().catch(() => {});
        await restoreAudioMode();

        if (!hadSpeech) {
          if (mountedRef.current) callbacksRef.current.onNoSpeech?.();
          return;
        }

        const uri = recorder.uri;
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
      } catch (error) {
        if (mountedRef.current) {
          const message = error instanceof Error && error.message
            ? error.message
            : "Could not process voice input.";
          showGlobalToast(message);
        }
      } finally {
        stoppingRef.current = false;
      }

      if (capturedAudio && mountedRef.current) {
        void Haptics.selectionAsync().catch(() => {});
        await callbacksRef.current.onAudioCaptured(capturedAudio, "audio/mp4");
      }
    },
    [clearTimers, recorder, restoreAudioMode]
  );

  const startListening = useCallback(async () => {
    if (listeningRef.current || stoppingRef.current) return;
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        showGlobalToast("Allow microphone access to use Voice AI");
        return;
      }

      callbacksRef.current.onBeforeListen?.();
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync(VOICE_RECORDING_PRESET);
      recorder.record();

      if (!mountedRef.current) {
        await recorder.stop().catch(() => {});
        await restoreAudioMode();
        return;
      }

      listeningRef.current = true;
      setIsListening(true);
      setVoiceLevel(0);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

      clearTimers();
      const startedAt = Date.now();
      let noiseFloorDb = -52;
      let floorSamples = 0;
      let floorSum = 0;
      let peakDb = -60;
      let meteringSeen = false;
      let speechDetected = false;
      let silenceStartedAt: number | null = null;

      vadTimerRef.current = setInterval(() => {
        if (!listeningRef.current || stoppingRef.current) return;
        const now = Date.now();
        const elapsed = now - startedAt;
        const status = recorder.getStatus();
        const db = typeof status.metering === "number" ? status.metering : undefined;

        if (db === undefined) return;
        meteringSeen = true;

        if (elapsed <= CALIBRATION_MS) {
          floorSamples += 1;
          floorSum += db;
          noiseFloorDb = Math.max(-60, Math.min(-26, floorSum / floorSamples));
          return;
        }

        const speechThreshold = Math.min(-18, noiseFloorDb + 7.5);
        const silenceThreshold = Math.min(-21, Math.max(noiseFloorDb + 4, peakDb - 8));

        if (mountedRef.current) {
          setVoiceLevel(Math.max(0, Math.min(1, (db - noiseFloorDb) / 24)));
        }

        if (db > speechThreshold) {
          speechDetected = true;
          if (db > peakDb) peakDb = db;
          silenceStartedAt = null;
        } else if (speechDetected && elapsed >= MIN_LISTEN_MS && db <= silenceThreshold) {
          if (silenceStartedAt === null) {
            silenceStartedAt = now;
          } else if (now - silenceStartedAt >= SILENCE_AFTER_SPEECH_MS) {
            void stopAndCapture(true);
          }
        } else if (!speechDetected && elapsed >= NO_SPEECH_TIMEOUT_MS) {
          void stopAndCapture(false);
        }
      }, VAD_POLL_MS);

      autoStopTimerRef.current = setTimeout(() => {
        void stopAndCapture(meteringSeen ? speechDetected : true);
      }, MAX_RECORDING_MS);
    } catch {
      clearTimers();
      listeningRef.current = false;
      setIsListening(false);
      setVoiceLevel(0);
      await restoreAudioMode();
      showGlobalToast("Could not access microphone right now");
    }
  }, [clearTimers, recorder, restoreAudioMode, stopAndCapture]);

  const toggleListening = useCallback(() => {
    if (listeningRef.current) {
      void stopAndCapture(true);
    } else {
      void startListening();
    }
  }, [startListening, stopAndCapture]);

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

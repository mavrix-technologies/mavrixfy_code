import { showGlobalToast } from "@/utils/globalToast";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { File, Paths } from "expo-file-system";
import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useRef, useState } from "react";

export interface UseVoiceReplyOptions {
  synthesizeSpeech: (text: string, signal: AbortSignal) => Promise<{ audioBase64: string; mimeType: string }>;
  onBeforeSpeak?: () => void;
  onAfterSpeak?: (messageId: string) => void;
}

export interface SpeakMessageOptions {
  compact?: boolean;
  cacheKey?: string;
}

function stripMarkdownForSpeech(raw: string, maxChars: number): string {
  const cleaned = raw
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length <= maxChars) return cleaned;
  const slice = cleaned.slice(0, maxChars);
  const lastPeriod = Math.max(slice.lastIndexOf("."), slice.lastIndexOf("!"), slice.lastIndexOf("?"));
  const minBoundary = Math.floor(maxChars * 0.35);
  return (lastPeriod > minBoundary ? slice.slice(0, lastPeriod + 1) : slice).trim();
}

function getPersistentCacheFile(cacheKey: string): File {
  const safeKey = cacheKey.replace(/[^A-Za-z0-9_-]/g, "_");
  return new File(Paths.cache, `mavrixfy_voice_cache_${safeKey}.wav`);
}

async function writeWavBytes(file: File, base64: string): Promise<string> {
  try {
    file.create({ overwrite: true });
    file.write(base64, { encoding: "base64" });
    return file.uri;
  } catch {
    const FileSystem = await import("expo-file-system/legacy");
    await FileSystem.writeAsStringAsync(file.uri, base64, { encoding: "base64" });
    return file.uri;
  }
}

async function writeTempWavFile(base64: string, cacheKey?: string): Promise<{ uri: string; isPersistent: boolean }> {
  if (cacheKey) {
    const persistent = getPersistentCacheFile(cacheKey);
    const uri = await writeWavBytes(persistent, base64);
    return { uri, isPersistent: true };
  }
  const file = new File(Paths.cache, `mavrixfy_ai_voice_${Date.now()}.wav`);
  const uri = await writeWavBytes(file, base64);
  return { uri, isPersistent: false };
}

function removeTempFile(uri: string | null, isPersistent: boolean) {
  if (!uri || isPersistent) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Non-fatal cleanup
  }
}

export function useVoiceReply({ synthesizeSpeech, onBeforeSpeak, onAfterSpeak }: UseVoiceReplyOptions) {
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isPreparingSpeech, setIsPreparingSpeech] = useState(false);

  const mountedRef = useRef(true);
  const stopDeviceVoice = useRef<(() => void) | null>(null);
  const playerRef = useRef<AudioPlayer | null>(null);
  const subscriptionRef = useRef<{ remove: () => void } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const tempUriRef = useRef<{ uri: string; isPersistent: boolean } | null>(null);
  const activeIdRef = useRef<string | null>(null);

  const callbacksRef = useRef({ synthesizeSpeech, onBeforeSpeak, onAfterSpeak });
  useEffect(() => {
    callbacksRef.current = { synthesizeSpeech, onBeforeSpeak, onAfterSpeak };
  }, [onAfterSpeak, onBeforeSpeak, synthesizeSpeech]);

  const cleanupPlayback = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    stopDeviceVoice.current?.();
    stopDeviceVoice.current = null;
    subscriptionRef.current?.remove();
    subscriptionRef.current = null;
    if (playerRef.current) {
      try {
        playerRef.current.pause();
        playerRef.current.remove();
      } catch {
        // Non-fatal
      }
      playerRef.current = null;
    }
    if (tempUriRef.current) {
      removeTempFile(tempUriRef.current.uri, tempUriRef.current.isPersistent);
      tempUriRef.current = null;
    }
    activeIdRef.current = null;
  }, []);

  const stopSpeaking = useCallback(() => {
    cleanupPlayback();
    if (mountedRef.current) {
      setSpeakingMessageId(null);
      setIsPreparingSpeech(false);
    }
  }, [cleanupPlayback]);

  const hasCachedSpeech = useCallback((cacheKey: string): boolean => {
    try {
      return getPersistentCacheFile(cacheKey).exists;
    } catch {
      return false;
    }
  }, []);

  const warmSpeechCache = useCallback(async (cacheKey: string, text: string) => {
    try {
      const file = getPersistentCacheFile(cacheKey);
      if (file.exists) return;
      const controller = new AbortController();
      const { audioBase64 } = await callbacksRef.current.synthesizeSpeech(text, controller.signal);
      if (!mountedRef.current || !audioBase64) return;
      file.create({ overwrite: true });
      file.write(audioBase64, { encoding: "base64" });
    } catch {
      // Best-effort background warm-up
    }
  }, []);

  const speakMessage = useCallback(
    async (messageId: string, rawText: string, options?: SpeakMessageOptions) => {
      const maxChars = options?.compact ? 95 : 760;
      const spokenText = stripMarkdownForSpeech(rawText, maxChars);
      if (!spokenText) return;

      if (activeIdRef.current === messageId) {
        stopSpeaking();
        return;
      }

      cleanupPlayback();
      const controller = new AbortController();
      abortRef.current = controller;
      activeIdRef.current = messageId;

      let cachedUri: string | null = null;
      if (options?.cacheKey) {
        try {
          const cachedFile = getPersistentCacheFile(options.cacheKey);
          if (cachedFile.exists) cachedUri = cachedFile.uri;
        } catch {
          cachedUri = null;
        }
      }

      if (mountedRef.current) {
        setSpeakingMessageId(messageId);
        setIsPreparingSpeech(!cachedUri);
      }
      callbacksRef.current.onBeforeSpeak?.();
      void Haptics.selectionAsync().catch(() => {});

      const deviceReply = async () => {
        const speech = await import("expo-speech");
        if (controller.signal.aborted || !mountedRef.current) return;
        setIsPreparingSpeech(false);
        const done = (failed = false) => {
          if (controller.signal.aborted || !mountedRef.current) return;
          stopDeviceVoice.current = null;
          cleanupPlayback();
          setSpeakingMessageId(null);
          if (failed) showGlobalToast("Voice unavailable. You can still use the mic.");
          callbacksRef.current.onAfterSpeak?.(messageId);
        };
        stopDeviceVoice.current = () => { void speech.stop().catch(() => {}); };
        speech.speak(spokenText, {
          language: /[\u0900-\u097F]/.test(spokenText) ? "hi-IN" : "en-IN",
          onDone: () => done(),
          onError: () => done(true),
          onStopped: () => done(),
        });
      };

      try {
        let playbackTarget: { uri: string; isPersistent: boolean };
        if (cachedUri) {
          playbackTarget = { uri: cachedUri, isPersistent: true };
        } else {
          // A greeting should not wait on a network round trip or consume a model request.
          if (options?.cacheKey === "mav_greeting_v1") {
            try { await deviceReply(); return; } catch { /* Older native builds can still use cloud speech. */ }
          }
          const cloud = new AbortController();
          const cancel = () => cloud.abort();
          const timeout = setTimeout(cancel, 8000);
          controller.signal.addEventListener("abort", cancel, { once: true });
          let audioBase64: string;
          try {
            ({ audioBase64 } = await callbacksRef.current.synthesizeSpeech(spokenText, cloud.signal));
          } catch {
            if (!controller.signal.aborted) await deviceReply();
            return;
          } finally {
            clearTimeout(timeout);
            controller.signal.removeEventListener("abort", cancel);
          }
          if (controller.signal.aborted || !mountedRef.current || activeIdRef.current !== messageId) return;
          playbackTarget = await writeTempWavFile(audioBase64, options?.cacheKey);
        }

        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
          interruptionMode: "doNotMix",
        }).catch(() => {});

        if (controller.signal.aborted || !mountedRef.current || activeIdRef.current !== messageId) {
          removeTempFile(playbackTarget.uri, playbackTarget.isPersistent);
          return;
        }
        tempUriRef.current = playbackTarget;

        const player = createAudioPlayer(playbackTarget.uri);
        player.volume = 1;
        playerRef.current = player;
        let startedPlayback = false;
        subscriptionRef.current = player.addListener("playbackStatusUpdate", (status) => {
          if (controller.signal.aborted) return;
          if (status.isLoaded && !startedPlayback && !status.playing && !status.didJustFinish) {
            startedPlayback = true;
            try {
              player.play();
            } catch {
              // Non-fatal
            }
          }
          if (status.didJustFinish) {
            const finishedId = activeIdRef.current;
            cleanupPlayback();
            if (mountedRef.current) {
              setSpeakingMessageId(null);
              setIsPreparingSpeech(false);
              if (finishedId) callbacksRef.current.onAfterSpeak?.(finishedId);
            }
          }
        });
        if (mountedRef.current) {
          setIsPreparingSpeech(false);
        }
        try {
          player.play();
          startedPlayback = true;
        } catch {
          // Will start in playbackStatusUpdate once loaded
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        cleanupPlayback();
        if (mountedRef.current) {
          setSpeakingMessageId(null);
          setIsPreparingSpeech(false);
          const msg = err instanceof Error && err.message ? err.message : "Could not play AI voice right now.";
          showGlobalToast(msg);
          callbacksRef.current.onAfterSpeak?.(messageId);
        }
      }
    },
    [cleanupPlayback, stopSpeaking]
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupPlayback();
    };
  }, [cleanupPlayback]);

  return {
    speakingMessageId,
    isPreparingSpeech,
    speakMessage,
    stopSpeaking,
    warmSpeechCache,
    hasCachedSpeech,
  };
}

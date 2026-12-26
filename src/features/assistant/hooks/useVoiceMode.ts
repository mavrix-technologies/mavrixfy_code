import { logMavAiQuery } from "@/lib/analytics";
import {
  AiChatRequestError,
  askMavrixfyVoiceAudio,
  speakAssistantReply,
  type AiChatTurn,
  type AiMusicPlan,
  type AiUserTasteProfile,
} from "@/services/ai/musicAssistantClient";
import type { Song } from "@/lib/musicData";
import { showGlobalToast } from "@/utils/globalToast";
import { useCallback, useEffect, useRef, useState } from "react";
import type { VoiceAssistantPhase } from "../components/VoiceAssistantModal";
import { useVoiceAssistant } from "./useVoiceAssistant";
import { useVoiceReply } from "./useVoiceReply";

export interface UseVoiceModeOptions {
  isFocused: boolean;
  isPlaying: boolean;
  isGenerating: boolean;
  preferredLanguages: readonly string[];
  currentSongTitle?: string;
  personalize: boolean;
  localChartUrlFor: (prompt: string) => string | undefined;
  buildHistory: () => AiChatTurn[];
  buildTasteProfile: () => AiUserTasteProfile;
  readSavedGeminiKey: () => Promise<string | null>;
  getIdToken?: () => Promise<string>;
  togglePlay: () => void;
  playSong: (song: Song, queue: Song[]) => void;
  addToQueue: (song: Song) => void;
  onStopTextRequest: () => void;
  onVoiceTurnStart: (userMsgId: string, assistantId: string, transcript: string, plan: AiMusicPlan) => void;
  onVoiceTurnComplete: (assistantId: string, plan: AiMusicPlan, songs: Song[]) => void;
  onVoiceTurnError: (assistantId: string, errorMessage: string, errorCode?: string) => void;
  formatError: (raw: string, code?: string) => string;
}

export function useVoiceMode({
  isFocused,
  isPlaying,
  isGenerating,
  preferredLanguages,
  currentSongTitle,
  personalize,
  localChartUrlFor,
  buildHistory,
  buildTasteProfile,
  readSavedGeminiKey,
  getIdToken,
  togglePlay,
  playSong,
  addToQueue,
  onStopTextRequest,
  onVoiceTurnStart,
  onVoiceTurnComplete,
  onVoiceTurnError,
  formatError,
}: UseVoiceModeOptions) {
  const [modalOpen, setModalOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [userText, setUserText] = useState("");
  const [assistantText, setAssistantText] = useState("");
  const [thinkingStage, setThinkingStage] = useState("Understanding your voice…");
  const [playlistTitle, setPlaylistTitle] = useState<string | undefined>(undefined);
  const [voiceSongs, setVoiceSongs] = useState<Song[]>([]);

  const modalOpenRef = useRef(false);
  const mutedRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const pendingListenRef = useRef(false);
  const stageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startListeningRef = useRef<() => Promise<void>>(async () => {});

  const clearStageTimer = useCallback(() => {
    if (stageTimerRef.current !== null) {
      clearTimeout(stageTimerRef.current);
      stageTimerRef.current = null;
    }
  }, []);

  const synthesizeSpeech = useCallback(
    (text: string, signal: AbortSignal) =>
      speakAssistantReply({
        text,
        signal,
        getGeminiKey: readSavedGeminiKey,
        getIdToken,
      }),
    [getIdToken, readSavedGeminiKey]
  );

  const { speakingMessageId, isPreparingSpeech, speakMessage, stopSpeaking } = useVoiceReply({
    synthesizeSpeech,
    onBeforeSpeak: () => {
      if (isPlaying) togglePlay();
    },
    onAfterSpeak: () => {
      if (!modalOpenRef.current || mutedRef.current) return;
      if (abortRef.current) {
        pendingListenRef.current = true;
      } else {
        void startListeningRef.current();
      }
    },
  });

  const handleAudioCaptured = useCallback(
    async (audioBase64: string, mimeType: string) => {
      if (!modalOpenRef.current || abortRef.current) return;
      stopSpeaking();
      clearStageTimer();
      pendingListenRef.current = false;
      setIsProcessing(true);
      setThinkingStage("Understanding your voice…");
      setPlaylistTitle(undefined);
      setVoiceSongs([]);
      const controller = new AbortController();
      abortRef.current = controller;
      stageTimerRef.current = setTimeout(() => {
        stageTimerRef.current = null;
        if (!controller.signal.aborted && abortRef.current === controller) {
          setThinkingStage("Thinking…");
        }
      }, 2400);

      const userMsgId = `user_${Date.now()}`;
      const assistantId = `ai_${Date.now()}`;
      let addedToChat = false;
      let spokenEarly = false;

      try {
        const { transcript, plan, songs } = await askMavrixfyVoiceAudio({
          audioBase64,
          mimeType,
          languages: preferredLanguages,
          currentSongTitle,
          localChartUrlFor,
          history: buildHistory(),
          tasteProfile: personalize ? buildTasteProfile() : undefined,
          signal: controller.signal,
          getGeminiKey: readSavedGeminiKey,
          getIdToken,
          onPlanReady: (spokenText, earlyPlan) => {
            if (controller.signal.aborted || abortRef.current !== controller) return;
            clearStageTimer();
            addedToChat = true;
            setUserText(spokenText);
            onVoiceTurnStart(userMsgId, assistantId, spokenText, earlyPlan);
            if (earlyPlan.queries.length > 0) {
              setThinkingStage("Matching playable tracks…");
            } else if (!mutedRef.current && earlyPlan.reply.trim()) {
              setThinkingStage("Preparing voice…");
            }
            if (earlyPlan.action !== "play_song" && earlyPlan.reply.trim()) {
              spokenEarly = true;
              setAssistantText(earlyPlan.reply);
              if (!mutedRef.current) {
                const spoken = earlyPlan.liveProvider ? "Here are the verified charts. Tap a song to play." : earlyPlan.reply;
                void speakMessage(assistantId, spoken, { compact: true });
              }
            }
          },
        });

        if (controller.signal.aborted || abortRef.current !== controller) return;
        if (!transcript) {
          setAssistantText("Didn't catch that. Tap mic to speak.");
          return;
        }

        if (addedToChat) {
          onVoiceTurnComplete(assistantId, plan, songs);
        }
        logMavAiQuery("voice", songs.length);
        setPlaylistTitle(plan.playlistTitle);
        setVoiceSongs(songs);

        if (songs.length > 0 && (plan.action === "play_song" || plan.action === "queue_song")) {
          if (plan.action === "play_song") {
            stopSpeaking();
            modalOpenRef.current = false;
            setModalOpen(false);
            playSong(songs[0], songs);
            showGlobalToast(`Playing ${songs[0].title}`);
          } else {
            songs.forEach((song) => addToQueue(song));
            showGlobalToast("Added to Up Next");
          }
        }

        if (!spokenEarly && plan.action !== "play_song" && plan.reply.trim()) {
          setAssistantText(plan.reply);
          if (!mutedRef.current) {
            void speakMessage(assistantId, plan.reply, { compact: true });
          }
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const raw = err instanceof Error && err.message ? err.message : "";
        const code = err instanceof AiChatRequestError ? err.code : undefined;
        if (__DEV__) console.warn("[MavVoice] voice-chat error:", code, raw);
        const friendly = formatError(raw, code);
        setAssistantText(friendly);
        if (addedToChat) {
          onVoiceTurnError(assistantId, friendly, code);
        }
      } finally {
        clearStageTimer();
        setIsProcessing(false);
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        if (!controller.signal.aborted && pendingListenRef.current) {
          pendingListenRef.current = false;
          if (modalOpenRef.current && !controller.signal.aborted) {
            void startListeningRef.current();
          }
        }
      }
    },
    [
      addToQueue,
      localChartUrlFor,
      buildHistory,
      buildTasteProfile,
      clearStageTimer,
      currentSongTitle,
      formatError,
      getIdToken,
      onVoiceTurnComplete,
      onVoiceTurnError,
      onVoiceTurnStart,
      personalize,
      playSong,
      preferredLanguages,
      readSavedGeminiKey,
      speakMessage,
      stopSpeaking,
    ]
  );

  const { isListening, voiceLevel, startListening, stopListening, toggleListening } = useVoiceAssistant({
    onAudioCaptured: handleAudioCaptured,
    onNoSpeech: () => {
      setAssistantText("Tap mic to speak.");
    },
    onBeforeListen: () => {
      stopSpeaking();
      if (isPlaying) togglePlay();
    },
  });

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  useEffect(() => {
    if (!isFocused) {
      modalOpenRef.current = false;
      clearStageTimer();
      abortRef.current?.abort();
      abortRef.current = null;
      void stopListening();
      stopSpeaking();
    }
    return () => {
      clearStageTimer();
    };
  }, [clearStageTimer, isFocused, stopListening, stopSpeaking]);

  const openVoiceMode = useCallback(() => {
    const greeting = "Listening… What would you like to hear?";
    pendingListenRef.current = false;
    modalOpenRef.current = true;
    setIsProcessing(false);
    setModalOpen(true);
    setUserText("");
    setAssistantText(greeting);
    setPlaylistTitle(undefined);
    setVoiceSongs([]);
    stopSpeaking();
    void startListening();
  }, [startListening, stopSpeaking]);

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setIsMuted(next);
    if (next) {
      stopSpeaking();
      showGlobalToast("Voice muted");
    } else {
      showGlobalToast("Voice unmuted");
    }
  }, [stopSpeaking]);

  const interruptOrToggleMic = useCallback(() => {
    if (speakingMessageId) {
      pendingListenRef.current = false;
      stopSpeaking();
      void startListening();
      return;
    }
    if (isProcessing || isGenerating) {
      abortRef.current?.abort();
      abortRef.current = null;
      setIsProcessing(false);
      onStopTextRequest();
      void startListening();
      return;
    }
    toggleListening();
  }, [isGenerating, isProcessing, onStopTextRequest, speakingMessageId, startListening, stopSpeaking, toggleListening]);

  const closeVoiceMode = useCallback(() => {
    modalOpenRef.current = false;
    pendingListenRef.current = false;
    clearStageTimer();
    setModalOpen(false);
    abortRef.current?.abort();
    abortRef.current = null;
    setIsProcessing(false);
    stopSpeaking();
    void stopListening();
    if (isGenerating) onStopTextRequest();
  }, [clearStageTimer, isGenerating, onStopTextRequest, stopListening, stopSpeaking]);

  const phase: VoiceAssistantPhase = speakingMessageId
    ? isPreparingSpeech
      ? "thinking"
      : "speaking"
    : isProcessing || isGenerating
      ? "thinking"
      : isListening
        ? "listening"
        : "idle";

  const voiceThinkingText =
    isPreparingSpeech && !isProcessing ? "Preparing voice…" : thinkingStage;

  return {
    voiceModalOpen: isFocused && modalOpen,
    voicePhase: phase,
    voiceLevel,
    isVoiceMuted: isMuted,
    voiceUserText: userText,
    voiceAssistantText: assistantText,
    voiceThinkingText,
    voicePlaylistTitle: playlistTitle,
    voiceSongs,
    speakingMessageId,
    isPreparingSpeech,
    speakMessage,
    stopSpeaking,
    openVoiceMode,
    toggleMute,
    interruptOrToggleMic,
    closeVoiceMode,
  };
}

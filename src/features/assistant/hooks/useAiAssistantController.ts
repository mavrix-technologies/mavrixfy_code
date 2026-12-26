import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Keyboard, Platform, ScrollView, TextInput } from "react-native";
import Constants from "expo-constants";
import * as Haptics from "expo-haptics";
import { useIsFocused } from "expo-router";
import { logMavAiQuery, logPlaylistCreate } from "@/lib/analytics";
import { useAuth } from "@/contexts/AuthContext";
import { useLikedSongs, usePlayerBrowse, usePlayerRowActions } from "@/contexts/PlayerContext";
import { auth } from "@/lib/firebase";
import { addSongToFirestorePlaylist, createFirestorePlaylist } from "@/lib/firestore";
import { getFollowedArtists } from "@/lib/followedArtists";
import type { Song } from "@/lib/musicData";
import { clearAiChatHistory, getAiChatHistory, getRecentlyPlayed, getSettings, saveAiChatHistory } from "@/lib/storage";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { maybeShowInterstitialAd } from "@/services/ads/interstitialAdService";
import { preloadRewardedAd, runRewardedAd } from "@/services/ads/rewardedAdService";
import { AiChatRequestError, askMavrixfyMusic, type AiChatTurn, type AiMusicPlan, type AiUserTasteProfile } from "@/services/ai/musicAssistantClient";
import { openGeminiKeyStore } from "@/services/ai/geminiKeyStore";
import { usePlaybackPlayState } from "@/services/audio/PlaybackEngine";
import { showGlobalToast } from "@/utils/globalToast";
import { directIndiaChartCount } from "../../../../scripts/vercel-ai/lib/indiaIntent.mjs";
import { useMusicTaste } from "./useMusicTaste";
import { useVoiceMode } from "./useVoiceMode";
import { withTaste } from "../musicTaste";
import type { AssistantMessage } from "../components/AssistantMessageItem";

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function localChartUrlFor(prompt: string): string | undefined {
  if (!__DEV__) return;
  const count = directIndiaChartCount(prompt, 20);
  const host = Constants.expoConfig?.hostUri;
  if (count && host && /^(?:localhost|(?:127|10|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.[\d.]+):\d+$/.test(host)) {
    return "http://" + host + "/__music_browser/india/" + count;
  }
}

export const MAX_CONTAINER_SONGS = 30;
export const GENERATE_MORE_BATCH = 5;
const AI_MESSAGES_PER_REWARDED_AD = 3;
const AI_AD_COUNTER_KEY = "@mavrixfy_ai_messages_since_ad";

export function formatFriendlyError(raw: string, code?: string): string {
  switch (code) {
    case "KEY_STORE_UNAVAILABLE":
    case "VOICE_SERVICE_ERROR":
    case "LOCAL_CHART_OFFLINE":
      return raw;
    case "AI_SIGN_IN_REQUIRED":
      return "Sign in for free Mav AI messages, or add your own Gemini API key in settings.";
    case "AI_FREE_LIMIT_REACHED":
      return "Today's free Mav AI messages are used up. Add your own Gemini API key in settings to keep chatting.";
    case "AI_PERSONAL_QUOTA":
      return "Your Gemini API key reached its quota limit. Check Google AI Studio or try again later.";
    case "AI_SHARED_QUOTA":
      return "Mavrixfy's shared AI quota is busy right now. Try again shortly or add your own Gemini key.";
    case "AI_PERSONAL_KEY_INVALID":
      return "Gemini rejected your saved API key. Update or remove it in Mav AI settings.";
    case "AI_PERSONAL_KEY_UNSUPPORTED":
      return raw || "Personal Gemini keys require a secure Mav AI server.";
  }
  const lower = raw.toLowerCase();
  if (lower.includes("too long (max")) {
    return raw;
  }
  if (lower.includes("429") || lower.includes("rate limit")) {
    return "Too many requests. Try again in a moment.";
  }
  if (lower.includes("network") || lower.includes("failed to fetch")) {
    return "Check your internet connection.";
  }
  if (lower.includes("timed out") || lower.includes("too long")) {
    return "Mav AI took too long to respond.";
  }
  if (
    lower.includes("canceled") ||
    lower.includes("cancelled") ||
    lower.includes("aborted")
  ) {
    return "Request interrupted.";
  }
  if (lower.includes("incomplete") || lower.includes("unreadable")) {
    return "Mav AI returned an incomplete reply.";
  }
  if (lower.includes("could not read")) {
    return "Mav AI could not read the reply.";
  }
  if (lower.includes("oversized")) {
    return raw;
  }
  if (lower.includes("temporarily busy")) {
    return "Gemini is temporarily busy. Please try again in a moment.";
  }
  if (lower.includes("server is not configured")) {
    return "Mav AI is unavailable in this build.";
  }
  return "Mav AI is unavailable right now.";
}

export function useAiAssistantController() {
  const { user, firebaseUser, isGuest } = useAuth();
  const taste = useMusicTaste(isGuest ? undefined : firebaseUser?.uid);
  const profile = taste.profile;
  const { currentSong, shufflePlay } = usePlayerBrowse();
  const { playSong, addToQueue } = usePlayerRowActions();
  const { likedSongs } = useLikedSongs();

  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [generatingMoreId, setGeneratingMoreId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const isGenerating = useMemo(() => messages.some((m) => m.isLoading), [messages]);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [personalize, setPersonalize] = useState(false);
  const usePreferences = personalize || profile?.enabled === true;
  const [savedGeminiKeyHint, setSavedGeminiKeyHint] = useState<string | null>(null);
  const [preferredLanguages, setPreferredLanguages] = useState<string[]>([
    "hindi",
    "punjabi",
    "gujarati",
  ]);
  const [followedArtistNames, setFollowedArtistNames] = useState<string[]>([]);
  const recentArtistsAndLangsRef = useRef<{ artists: string[]; langs: string[] }>({
    artists: [],
    langs: [],
  });

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [savingPlaylist, setSavingPlaylist] = useState(false);
  const [saveTitle, setSaveTitle] = useState("");
  const [saveDescription, setSaveDescription] = useState("");
  const [saveSongs, setSaveSongs] = useState<Song[]>([]);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const abortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<AssistantMessage[]>(messages);
  const historyHydratedRef = useRef(false);
  const messagesSinceAdRef = useRef(0);
  const checkingAdGateRef = useRef(false);

  useEffect(() => {
    void preloadRewardedAd();
    void AsyncStorage.getItem(AI_AD_COUNTER_KEY)
      .then((val) => {
        const parsed = parseInt(val || "0", 10);
        if (Number.isFinite(parsed) && parsed > 0) {
          messagesSinceAdRef.current = parsed;
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    messagesRef.current = messages;
    if (!historyHydratedRef.current) return;
    const persistable = messages
      .filter(item => !item.isLoading && !item.error)
      .slice(-40);
    void saveAiChatHistory(persistable);
  }, [messages]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const store = await openGeminiKeyStore(user?.id);
        const saved = (await store?.read())?.trim();
        if (active) {
          setSavedGeminiKeyHint(saved ? `••••${saved.slice(-4)}` : null);
        }
      } catch {
        if (active) setSavedGeminiKeyHint(null);
      }
    })();
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const onShow = Keyboard.addListener(showEvent, () => {
      setKeyboardVisible(true);
      if (messagesRef.current.length > 0) {
        requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
      }
    });
    const onHide = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [settings, recent, savedChat, followed] = await Promise.all([
          getSettings(),
          getRecentlyPlayed(),
          getAiChatHistory<AssistantMessage>(),
          getFollowedArtists(),
        ]);
        if (!active) return;

        const langs = settings.preferredLanguages?.length
          ? settings.preferredLanguages
          : user?.preferredLanguages?.length
            ? user.preferredLanguages
            : ["hindi", "punjabi", "gujarati"];
        setPreferredLanguages(langs);
        setPersonalize(settings.aiPersonalizationEnabled === true);

        setFollowedArtistNames(followed.map((a) => a.name).filter(Boolean));
        recentArtistsAndLangsRef.current = {
          artists: recent
            .map((item) => String(item.data?.artist || "").trim())
            .filter(Boolean),
          langs: recent
            .map((item) => String(item.data?.language || "").trim().toLowerCase())
            .filter(Boolean),
        };

        const restored = savedChat.filter((item) => !item.isLoading);
        if (restored.length > 0 && messagesRef.current.length === 0) {
          setMessages(restored);
        }
      } catch {
        // Keep defaults
      } finally {
        historyHydratedRef.current = true;
      }
    })();

    return () => {
      active = false;
    };
  }, [user?.preferredLanguages]);

  const buildTasteProfile = useCallback((): AiUserTasteProfile => {
    if (!personalize) return withTaste(profile, {});
    const artistCounts = new Map<string, number>();
    const addArtist = (name: string, weight: number) => {
      const clean = name.split(",")[0]?.trim();
      if (!clean) return;
      artistCounts.set(clean, (artistCounts.get(clean) ?? 0) + weight);
    };

    followedArtistNames.forEach((a) => addArtist(a, 3));
    likedSongs.slice(0, 20).forEach((s) => {
      if (s.artist) addArtist(s.artist, 2);
    });
    recentArtistsAndLangsRef.current.artists.forEach((a) => addArtist(a, 1));

    const topArtists = Array.from(artistCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name]) => name);

    const langSet = new Set<string>();
    preferredLanguages.forEach((l) => langSet.add(l.toLowerCase()));
    recentArtistsAndLangsRef.current.langs.forEach((l) => langSet.add(l));

    return withTaste(profile, {
      dominantLanguages: Array.from(langSet).slice(0, 5),
      topArtists,
    });
  }, [followedArtistNames, likedSongs, preferredLanguages, profile, personalize]);

  const musicLanguages = useMemo(() => profile?.enabled && profile.languages.length
    ? profile.languages.map(language => language.toLowerCase()) : preferredLanguages, [profile, preferredLanguages]);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
  }, []);

  const buildHistory = useCallback((list: AssistantMessage[]): AiChatTurn[] => {
    return list
      .filter(m => !m.isLoading && !m.error && m.text.trim().length > 0)
      .slice(-12)
      .map((m) => {
        if (m.role === "assistant") {
          const title = m.plan?.playlistTitle ? ` | Mix: ${m.plan.playlistTitle}` : "";
          const picks = m.songs?.length
            ? ` | Tracks: ${m.songs
              .slice(0, 8)
              .map((s) => `${s.title}${s.artist ? ` - ${s.artist}` : ""}`)
              .join(", ")}`
            : "";
          return {
            role: m.role,
            content: `${m.text}${title}${picks}`,
          };
        }
        return { role: m.role, content: m.text };
      });
  }, []);

  const isFocused = useIsFocused();

  // Refresh settings & followed artists whenever Mav AI regains focus so Profile changes apply immediately.
  useEffect(() => {
    if (!isFocused || !historyHydratedRef.current) return;
    let active = true;
    void Promise.all([getSettings(), getFollowedArtists()])
      .then(([settings, followed]) => {
        if (!active) return;
        const langs = settings.preferredLanguages?.length
          ? settings.preferredLanguages
          : user?.preferredLanguages?.length
            ? user.preferredLanguages
            : ["hindi", "punjabi", "gujarati"];
        setPreferredLanguages(langs);
        setPersonalize(settings.aiPersonalizationEnabled === true);
        setFollowedArtistNames(followed.map((a) => a.name).filter(Boolean));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [isFocused, user?.preferredLanguages]);

  const readSavedGeminiKey = useCallback(async () => {
    try {
      const store = await openGeminiKeyStore(user?.id);
      const key = (await store?.read())?.trim();
      if (!key && savedGeminiKeyHint) throw new Error("Key missing");
      return key || null;
    } catch {
      if (savedGeminiKeyHint) throw new AiChatRequestError("Unlock your device or re-save the key in Mav AI settings.", "KEY_STORE_UNAVAILABLE");
      return null;
    }
  }, [user, savedGeminiKeyHint]);

  const { isPlaying } = usePlaybackPlayState();
  const { togglePlay } = usePlayerBrowse();
  const stopSpeakingRef = useRef<() => void>(() => { });

  const sendPrompt = useCallback(
    async (rawPrompt: string, options?: { skipUserBubble?: boolean; replaceId?: string }) => {
      const prompt = rawPrompt.trim();
      if (!prompt || abortRef.current || checkingAdGateRef.current) return;

      // Show a full-screen rewarded video ad after every N successful Mav AI messages.
      if (!options?.replaceId && messagesSinceAdRef.current >= AI_MESSAGES_PER_REWARDED_AD) {
        checkingAdGateRef.current = true;
        let reward: Awaited<ReturnType<typeof runRewardedAd>> = "unavailable";
        try {
          reward = await runRewardedAd();
        } finally {
          checkingAdGateRef.current = false;
        }
        if (reward === "cancelled") {
          showGlobalToast("Watch the ad to keep chatting with Mav AI");
          return;
        }
        messagesSinceAdRef.current = 0;
        void AsyncStorage.setItem(AI_AD_COUNTER_KEY, "0").catch(() => {});
      }

      stopSpeakingRef.current();
      Haptics.selectionAsync().catch(() => { });
      const controller = new AbortController();
      abortRef.current = controller;

      const assistantId = options?.replaceId ?? makeId("ai");
      const history = buildHistory(messagesRef.current);

      setInput("");

      setMessages((prev) => {
        const base = options?.replaceId
          ? prev.filter((item) => item.id !== options.replaceId)
          : prev;
        const next: AssistantMessage[] = [...base];
        if (!options?.skipUserBubble) {
          next.push({ id: makeId("user"), role: "user", text: prompt });
        }
        next.push({
          id: assistantId,
          role: "assistant",
          text: "",
          isLoading: true,
          promptForRetry: prompt,
        });
        return next;
      });
      scrollToBottom();

      try {
        const referencesCurrentSong = /\b(?:this (?:song|track)|current (?:song|track)|(?:now|currently) playing|what(?:'s| is) playing|like this|similar vibe|same vibe|this singer|this artist|is gaane|iske jaisa)\b/i.test(prompt);
        const currentSongTitle = currentSong && referencesCurrentSong
          ? currentSong.artist
            ? `${currentSong.title} - ${currentSong.artist}`
            : currentSong.title
          : undefined;

        const localChartUrl = localChartUrlFor(prompt);
        const { plan, songs: resolvedSongs } = await askMavrixfyMusic({
          prompt,
          localChartUrl,
          languages: musicLanguages,
          currentSongTitle,
          history,
          tasteProfile: usePreferences ? buildTasteProfile() : undefined,
          signal: controller.signal,
          getIdToken: auth.currentUser ? () => auth.currentUser!.getIdToken() : undefined,
          onProgress: (stage) => {
            if (controller.signal.aborted || abortRef.current !== controller) return;
        logMavAiQuery("text", resolvedSongs.length);
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantId && msg.isLoading ? { ...msg, stage } : msg
              )
            );
          },
        });

        if (controller.signal.aborted || abortRef.current !== controller) return;
        logMavAiQuery("text", resolvedSongs.length);

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantId
              ? {
                ...msg,
                text: plan.reply,
                plan,
                songs: resolvedSongs,
                isLoading: false,
                error: undefined,
              }
              : msg
          )
        );
        scrollToBottom();

        const nextAdCount = messagesSinceAdRef.current + 1;
        messagesSinceAdRef.current = nextAdCount;
        void AsyncStorage.setItem(AI_AD_COUNTER_KEY, String(nextAdCount)).catch(() => {});
        if (nextAdCount >= AI_MESSAGES_PER_REWARDED_AD - 1) {
          void preloadRewardedAd();
        }

        if (
          resolvedSongs.length > 0 &&
          (plan.action === "play_song" || plan.action === "queue_song")
        ) {
          if (plan.action === "play_song") {
            stopSpeakingRef.current();
            playSong(resolvedSongs[0], resolvedSongs);
            showGlobalToast(`Playing ${resolvedSongs[0].title}`);
          } else {
            resolvedSongs.forEach((song) => addToQueue(song));
            showGlobalToast("Added to Up Next");
          }
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const rawMessage = err instanceof Error && err.message ? err.message : "";
        const errorCode = err instanceof AiChatRequestError ? err.code : undefined;
        if (__DEV__) console.warn("[MavAI] chat error:", errorCode, rawMessage);
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantId
              ? {
                ...msg,
                text: "",
                isLoading: false,
                error: formatFriendlyError(rawMessage, errorCode),
                errorCode,
                promptForRetry: prompt,
              }
              : msg
          )
        );
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [
      addToQueue,
      buildHistory,
      buildTasteProfile,
      currentSong,
      playSong,
      musicLanguages,
      usePreferences,
      scrollToBottom,
    ]
  );

  const handleGenerateMore = useCallback(async (msg: AssistantMessage) => {
    const existing = msg.songs ?? [];
    const remaining = MAX_CONTAINER_SONGS - existing.length;
    if (!existing.length || remaining <= 0 || abortRef.current || generatingMoreId) return;
    const batchCount = Math.min(GENERATE_MORE_BATCH, remaining);

    const controller = new AbortController();
    abortRef.current = controller;
    setGeneratingMoreId(msg.id);

    try {
      const reward = await runRewardedAd();
      if (controller.signal.aborted || abortRef.current !== controller) return;
      if (reward === "cancelled") {
        showGlobalToast("Watch the ad to unlock 5 more songs");
        return;
      }
      // Reset the chat ad gate so users don't hit two rewarded ads back-to-back.
      messagesSinceAdRef.current = 0;
      void AsyncStorage.setItem(AI_AD_COUNTER_KEY, "0").catch(() => {});

      const topic = msg.plan?.playlistTitle?.trim();
      const excludeTitles = existing.slice(-15).map((s) => s.title).join(", ");
      const prompt = topic
        ? `Suggest ${batchCount} more different songs like ${topic}. Avoid repeating: ${excludeTitles}.`
        : `Suggest ${batchCount} more different songs like ${existing[0].title} by ${existing[0].artist}. Avoid repeating: ${excludeTitles}.`;

      const { songs: moreSongs } = await askMavrixfyMusic({
        prompt,
        languages: musicLanguages,
        history: buildHistory(messagesRef.current),
        tasteProfile: usePreferences ? buildTasteProfile() : undefined,
        signal: controller.signal,
        getIdToken: auth.currentUser ? () => auth.currentUser!.getIdToken() : undefined,
      });

      if (controller.signal.aborted || abortRef.current !== controller) return;

      const existingIds = new Set(existing.map((s) => s.id));
      const existingKeys = new Set(
        existing.map((s) => `${s.title.trim().toLowerCase()}::${s.artist.trim().toLowerCase()}`)
      );
      const uniqueNew = moreSongs.filter((song) => {
        if (!song?.id || existingIds.has(song.id)) return false;
        const key = `${song.title.trim().toLowerCase()}::${song.artist.trim().toLowerCase()}`;
        if (existingKeys.has(key)) return false;
        existingIds.add(song.id);
        existingKeys.add(key);
        return true;
      }).slice(0, batchCount);

      if (!uniqueNew.length) {
        showGlobalToast("No new songs found");
        return;
      }

      setMessages((prev) =>
        prev.map((item) =>
          item.id === msg.id
            ? { ...item, songs: [...(item.songs ?? []), ...uniqueNew] }
            : item
        )
      );
    } catch (err) {
      if (controller.signal.aborted) return;
      const rawMessage = err instanceof Error && err.message ? err.message : "";
      const errorCode = err instanceof AiChatRequestError ? err.code : undefined;
      showGlobalToast(formatFriendlyError(rawMessage, errorCode));
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setGeneratingMoreId((current) => (current === msg.id ? null : current));
    }
  }, [buildHistory, buildTasteProfile, generatingMoreId, musicLanguages, usePreferences]);

  const handleStopRequest = useCallback(() => {
    stopSpeakingRef.current();
    abortRef.current?.abort();
    abortRef.current = null;
    setGeneratingMoreId(null);
    setMessages((prev) =>
      prev.map((msg) =>
        msg.isLoading
          ? {
            ...msg,
            isLoading: false,
            error: "Request cancelled.",
          }
          : msg
      )
    );
  }, []);

  const clearChatConfirmed = useCallback(() => {
    stopSpeakingRef.current();
    Haptics.selectionAsync().catch(() => { });
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([]);
    void clearAiChatHistory();
  }, []);

  const handleClearChat = useCallback(() => {
    if (messagesRef.current.length === 0) {
      inputRef.current?.focus();
      return;
    }
    Alert.alert(
      "Start a new chat?",
      "This will clear your current Mav AI conversation.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "New chat", style: "destructive", onPress: clearChatConfirmed },
      ]
    );
  }, [clearChatConfirmed]);

  const openSaveModal = useCallback((msg: AssistantMessage) => {
    if (!msg.songs?.length) return;
    Haptics.selectionAsync().catch(() => { });
    setSaveTitle(msg.plan?.playlistTitle?.trim() || "AI Mix");
    setSaveDescription(msg.plan?.playlistDescription?.trim() || "");
    setSaveSongs(msg.songs);
    setSaveModalOpen(true);
  }, []);

  const confirmSavePlaylist = useCallback(async () => {
    if (!user?.id) {
      showGlobalToast("Sign in to save playlists");
      return;
    }
    const cleanTitle = saveTitle.trim();
    if (!cleanTitle || !saveSongs.length) return;

    setSavingPlaylist(true);
    try {
      const created = await createFirestorePlaylist(
        user.id,
        user.name || "Mavrixfy User",
        cleanTitle,
        saveDescription.trim() || undefined
      );
      if (!created?.id) {
        throw new Error("Could not create playlist");
      }
      await Promise.all(
        saveSongs.map((song) => addSongToFirestorePlaylist(created.id, song))
      );
      setSaveModalOpen(false);
      logPlaylistCreate(cleanTitle, saveSongs.length);
      showGlobalToast(`Saved "${cleanTitle}"`);
      void maybeShowInterstitialAd();
    } catch {
      showGlobalToast("Could not save playlist");
    } finally {
      setSavingPlaylist(false);
    }
  }, [saveDescription, saveSongs, saveTitle, user]);

  const handleQueueAll = useCallback(
    (songs: Song[]) => {
      if (!songs.length) return;
      Haptics.selectionAsync().catch(() => { });
      songs.forEach((song) => addToQueue(song));
      showGlobalToast(`Added ${songs.length} songs to queue`);
    },
    [addToQueue]
  );

  const getVoiceHistory = useCallback(
    () => buildHistory(messagesRef.current),
    [buildHistory]
  );
  const currentSongLabel = currentSong
    ? currentSong.artist
      ? `${currentSong.title} - ${currentSong.artist}`
      : currentSong.title
    : undefined;
  const getIdToken = useMemo(
    () => (auth.currentUser ? () => auth.currentUser!.getIdToken() : undefined),
    []
  );
  const onVoiceTurnStart = useCallback(
    (userMsgId: string, assistantId: string, transcript: string, earlyPlan: AiMusicPlan) => {
      setMessages((prev) => [
        ...prev,
        { id: userMsgId, role: "user", text: transcript },
        {
          id: assistantId,
          role: "assistant",
          text: earlyPlan.reply,
          plan: earlyPlan,
          isLoading: earlyPlan.action !== "chat" && earlyPlan.queries.length > 0,
          promptForRetry: transcript,
        },
      ]);
      scrollToBottom();
    },
    [scrollToBottom]
  );
  const onVoiceTurnComplete = useCallback(
    (assistantId: string, plan: AiMusicPlan, songs: Song[]) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantId
            ? { ...msg, text: plan.reply, plan, songs, isLoading: false, error: undefined }
            : msg
        )
      );
      scrollToBottom();
    },
    [scrollToBottom]
  );
  const onVoiceTurnError = useCallback(
    (assistantId: string, errorMessage: string, errorCode?: string) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantId
            ? { ...msg, text: "", isLoading: false, error: errorMessage, errorCode }
            : msg
        )
      );
    },
    []
  );

  const voiceMode = useVoiceMode({
    isFocused,
    isPlaying,
    isGenerating,
    preferredLanguages: musicLanguages,
    currentSongTitle: currentSongLabel,
    personalize: usePreferences,
    localChartUrlFor,
    buildHistory: getVoiceHistory,
    buildTasteProfile,
    readSavedGeminiKey,
    getIdToken,
    togglePlay,
    playSong,
    addToQueue,
    onStopTextRequest: handleStopRequest,
    onVoiceTurnStart,
    onVoiceTurnComplete,
    onVoiceTurnError,
    formatError: formatFriendlyError,
  });

  useEffect(() => {
    stopSpeakingRef.current = voiceMode.stopSpeaking;
  }, [voiceMode.stopSpeaking]);

  return {
    user,
    playSong,
    shufflePlay,
    isFocused,
    taste,
    messages,
    generatingMoreId,
    input,
    setInput,
    isGenerating,
    keyboardVisible,
    privacyOpen,
    setPrivacyOpen,
    personalize,
    setPersonalize,
    savedGeminiKeyHint,
    setSavedGeminiKeyHint,
    saveModalOpen,
    setSaveModalOpen,
    savingPlaylist,
    saveTitle,
    setSaveTitle,
    saveDescription,
    setSaveDescription,
    scrollRef,
    inputRef,
    sendPrompt,
    handleGenerateMore,
    handleStopRequest,
    handleClearChat,
    openSaveModal,
    confirmSavePlaylist,
    handleQueueAll,
    ...voiceMode,
  };
}

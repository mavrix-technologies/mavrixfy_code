import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { LinearGradient } from "expo-linear-gradient";
import { router, Stack, useIsFocused } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import AdMobNativeVideo from "@/components/AdMobNativeVideo";
import { AppTopHeaderIconButton } from "@/components/AppTopHeader";
import { LiquidGlassView } from "@/components/LiquidGlassView";
import { maybeShowInterstitialAd } from "@/services/ads/interstitialAdService";
import { runRewardedAd } from "@/services/ads/rewardedAdService";
import { useAppAppearance, useAppColors, createThemedStyles } from "@/contexts/AppearanceContext";
import { useAuth } from "@/contexts/AuthContext";
import {
  useLikedSongs,
  useOptionalPlayerActions,
  usePlayerBrowse,
  usePlayerRowActions,
} from "@/contexts/PlayerContext";
import { MusicArtwork } from "@/components/MusicArtwork";
import { HomeAmbientBackdrop } from "@/features/home/components/HomeAmbientBackdrop";
import { MiniPlayerSecondaryControlButton, IOSMiniPlayerProgressBar } from "@/features/navigation/miniPlayerComponents";
import { auth } from "@/lib/firebase";
import { expandPlayer } from "@/lib/playerUIState";
import { globalQueueSheetRef } from "@/lib/queueRef";
import { isPlaybackRequested, usePlaybackNowPlaying, usePlaybackPlayState } from "@/services/audio/PlaybackEngine";
import { useVoiceMode } from "../hooks/useVoiceMode";
import { addSongToFirestorePlaylist, createFirestorePlaylist } from "@/lib/firestore";
import { getFollowedArtists } from "@/lib/followedArtists";
import type { Song } from "@/lib/musicData";
import {
  clearAiChatHistory,
  getAiChatHistory,
  getRecentlyPlayed,
  getSettings,
  saveAiChatHistory,
  saveSettings,
  useMiniPlayerSecondaryControl,
} from "@/lib/storage";
import {
  AiChatRequestError,
  askMavrixfyMusic,
  type AiChatStage,
  type AiChatTurn,
  type AiMusicPlan,
  type AiUserTasteProfile,
} from "@/services/ai/musicAssistantClient";
import { openGeminiKeyStore } from "@/services/ai/geminiKeyStore";
import { showGlobalToast } from "@/utils/globalToast";
import Constants from "expo-constants";
import { directIndiaChartCount } from "../../../../scripts/vercel-ai/lib/indiaIntent.mjs";
import MusicTasteSetup from "../components/MusicTasteSetup";
import { useMusicTaste } from "../hooks/useMusicTaste";
import { tastePrompts, withTaste } from "../musicTaste";
import AssistantResults from "../components/AssistantResults";
import VoiceOrb from "../components/VoiceOrb";
import SuggestionChip from "../components/SuggestionChip";
import ThinkingShimmerText from "../components/ThinkingShimmerText";
import VoiceAssistantModal from "../components/VoiceAssistantModal";

interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  plan?: AiMusicPlan;
  songs?: Song[];
  isLoading?: boolean;
  stage?: AiChatStage;
  error?: string;
  errorCode?: string;
  promptForRetry?: string;
}

const AI_BEAM_DARK = [
  "rgba(168, 85, 247, 0.08)",
  "rgba(168, 85, 247, 0.35)",
  "#C084FC",
  "#F472B6",
  "#FFFFFF",
  "#38BDF8",
  "#34D399",
  "rgba(52, 211, 153, 0.08)",
] as const;
const AI_BEAM_LIGHT = [
  "rgba(109, 40, 217, 0.06)",
  "rgba(139, 92, 246, 0.28)",
  "#8B5CF6",
  "#EC4899",
  "#0EA5E9",
  "#10B981",
  "rgba(16, 185, 129, 0.06)",
] as const;
const AI_INNER_DARK = ["#24183D", "#132436"] as const;
const AI_INNER_LIGHT = ["#F2EAFF", "#E4F3FE"] as const;
const THINKING_PHASES = [
  "AI is thinking…",
  "Checking your taste & languages…",
  "Searching Mavrixfy catalog…",
  "Curating your mix…",
];

const SUGGESTION_PROMPTS = [
  { text: "Trending songs in India today", icon: "trending-up-outline" },
  { text: "Late night drive mix", icon: "moon-outline" },
  { text: "High energy gym workout", icon: "barbell-outline" },
  { text: "Chill Hindi lo-fi & acoustic", icon: "cafe-outline" },
  { text: "90s Bollywood evergreen hits", icon: "disc-outline" },
  { text: "Focus & study instrumental", icon: "headset-outline" },
] as const;

function AiSparkleAvatar({ size = 28, spinning = false }: { size?: number; spinning?: boolean }) {
  const { scheme } = useAppAppearance();
  const isDark = scheme === "dark";
  const orbitDeg = useSharedValue(0);

  useEffect(() => {
    if (!spinning) {
      orbitDeg.value = 0;
      return;
    }
    orbitDeg.value = withRepeat(
      withTiming(360, { duration: 3600, easing: Easing.linear }),
      -1,
      false
    );
  }, [orbitDeg, spinning]);

  const orbitStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${orbitDeg.value}deg` }],
  }));

  const innerSize = size - 3;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        padding: 1.5,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: isDark ? "rgba(255,255,255,0.10)" : "rgba(109,40,217,0.14)",
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            width: size * 2,
            height: size * 2,
          },
          orbitStyle,
        ]}
      >
        <LinearGradient
          colors={isDark ? AI_BEAM_DARK : AI_BEAM_LIGHT}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ width: size * 2, height: size * 2 }}
        />
      </Animated.View>
      <LinearGradient
        colors={isDark ? AI_INNER_DARK : AI_INNER_LIGHT}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          width: innerSize,
          height: innerSize,
          borderRadius: innerSize / 2,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <VoiceOrb
          phase={spinning ? "thinking" : "idle"}
          active={spinning}
          size={Math.round(size * 0.68)}
        />
      </LinearGradient>
    </View>
  );
}

const STAGE_LABELS: Record<AiChatStage, string> = {
  "checking-catalog": "Checking Mavrixfy catalog…",
  thinking: "AI is thinking…",
  "searching-google": "Searching Google for fresh picks…",
  "checking-chart": "Checking live charts…",
  "matching-tracks": "Matching playable tracks…",
};

function AiThinkingBubble({ stage, onStop }: { stage?: AiChatStage; onStop: () => void }) {
  const styles = useStyles();
  const [phaseIdx, setPhaseIdx] = useState(0);

  useEffect(() => {
    if (stage && stage !== "thinking") return;
    const interval = setInterval(() => {
      setPhaseIdx((prev) => (prev + 1) % THINKING_PHASES.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [stage]);

  const label = stage && stage !== "thinking"
    ? STAGE_LABELS[stage]
    : THINKING_PHASES[phaseIdx];

  return (
    <View style={styles.thinkingRow} accessibilityLiveRegion="polite">
      <VoiceOrb phase="thinking" active size={20} />
      <View style={styles.thinkingContent}>
        <ThinkingShimmerText
          text={label}
          fontSize={14}
          lineHeight={20}
          fontWeight="500"
          variant="violet"
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Stop generating"
        onPress={onStop}
        style={({ pressed }) => [styles.stopPill, pressed && styles.pressedSurface]}
        hitSlop={6}
      >
        <LiquidGlassView pointerEvents="none" borderRadius={999} glassStyle="clear" intensity={28} style={StyleSheet.absoluteFill} />
        <Text style={styles.stopPillText}>Stop</Text>
      </Pressable>
    </View>
  );
}

function renderInlineMarkdown(line: string, boldStyle: object, codeStyle: object): React.ReactNode[] {
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  const seen = new Map<string, number>();
  return tokens.map((part) => {
    const count = (seen.get(part) ?? 0) + 1;
    seen.set(part, count);
    const tokenKey = `${part}#${count}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <Text key={tokenKey} style={boldStyle}>{part.slice(2, -2)}</Text>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <Text key={tokenKey} style={codeStyle}>{part.slice(1, -1)}</Text>;
    }
    return part;
  });
}

function MarkdownText({ text, style, boldStyle, headingStyle, codeStyle }: {
  text: string;
  style: object;
  boldStyle: object;
  headingStyle: object;
  codeStyle: object;
}) {
  const lines = text.split(/\r?\n/);
  const seenLines = new Map<string, number>();
  return (
    <View style={{ flex: 1, gap: 4 }}>
      {lines.map((rawLine) => {
        const line = rawLine.trim();
        const count = (seenLines.get(line) ?? 0) + 1;
        seenLines.set(line, count);
        const lineKey = `${line}#${count}`;
        if (!line) return <View key={lineKey} style={{ height: 4 }} />;
        const headingMatch = /^#{1,3}\s+(.+)$/.exec(line);
        if (headingMatch) {
          return (
            <Text key={lineKey} selectable style={[style, headingStyle]}>
              {renderInlineMarkdown(headingMatch[1], boldStyle, codeStyle)}
            </Text>
          );
        }
        const bulletMatch = /^[-*•]\s+(.+)$/.exec(line);
        if (bulletMatch) {
          return (
            <Text key={lineKey} selectable style={style}>
              {"•  "}{renderInlineMarkdown(bulletMatch[1], boldStyle, codeStyle)}
            </Text>
          );
        }
        return (
          <Text key={lineKey} selectable style={style}>
            {renderInlineMarkdown(line, boldStyle, codeStyle)}
          </Text>
        );
      })}
    </View>
  );
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function localChartUrlFor(prompt: string): string | undefined {
  if (!__DEV__) return;
  const count = directIndiaChartCount(prompt, 20);
  const host = Constants.expoConfig?.hostUri;
  if (count && host && /^(?:localhost|(?:127|10|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.[\d.]+):\d+$/.test(host)) {
    return "http://" + host + "/__music_browser/india/" + count;
  }
}

const MAX_CONTAINER_SONGS = 30;
const GENERATE_MORE_BATCH = 5;

function formatFriendlyError(raw: string, code?: string): string {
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

function AssistantDialog({ title, open, onClose, children }: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const styles = useStyles();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
        <LiquidGlassView borderRadius={18} glassStyle="regular" intensity={75} style={styles.modalCard} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={styles.modalTitle}>{title}</Text>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 12 }}>{children}</ScrollView>
        </LiquidGlassView>
      </View>
    </Modal>
  );
}

function AssistantPrivacyModal({
  open,
  onClose,
  userId,
  personalize,
  taste,
  onEditTaste,
  onPersonalizeChange,
  savedGeminiKeyHint,
  onSavedGeminiKeyHintChange,
  styles,
}: {
  open: boolean;
  onClose: () => void;
  userId?: string;
  personalize: boolean;
  taste: ReturnType<typeof useMusicTaste>;
  onEditTaste: () => void;
  onPersonalizeChange: (value: boolean) => void;
  savedGeminiKeyHint: string | null;
  onSavedGeminiKeyHintChange: (value: string | null) => void;
  styles: ReturnType<typeof useStyles>;
}) {
  const Colors = useAppColors();
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [geminiKeyError, setGeminiKeyError] = useState<string | null>(null);
  const [savingGeminiKey, setSavingGeminiKey] = useState(false);
  const [savingPrivacy, setSavingPrivacy] = useState(false);

  return (
    <AssistantDialog title="Mav AI settings" open={open} onClose={onClose}>
      <Pressable accessibilityRole="button" style={styles.privacyRow} onPress={onEditTaste}>
        <Text style={[styles.settingTitle, styles.flex]}>Edit music preferences</Text>
        <Ionicons name="chevron-forward" size={18} color={Colors.primary} />
      </Pressable>
      {taste.profile && <View style={styles.privacyRow}>
        <View style={styles.flex}>
          <Text style={styles.settingTitle}>Use my answers</Text>
          <Text style={styles.secondaryText}>Personalize text and voice suggestions. Turning this off keeps your answers saved.</Text>
        </View>
        <Switch value={taste.profile.enabled} accessibilityLabel="Use my answers" trackColor={{ true: Colors.primaryFill }}
          onValueChange={enabled => { if (taste.profile) void taste.save({ ...taste.profile, enabled }); }} />
      </View>}
      <Text style={styles.secondaryText}>
        {savedGeminiKeyHint
          ? `Gemini key ${savedGeminiKeyHint} is saved for AI replies, audio and fallback web searches. Catalog lookups do not need it.`
          : userId
            ? "Signed-in accounts include 20 free Mav AI messages per day."
            : "Sign in for 20 free Mav AI messages per day, or add your own Gemini API key below."}
      </Text>
      <View style={styles.keySection}>
        <Text style={styles.settingTitle}>Personal Gemini API key</Text>
        <View style={styles.keyRow}>
          <TextInput
            accessibilityLabel="Personal Gemini API key"
            value={geminiKeyInput}
            onChangeText={(text) => {
              setGeminiKeyInput(text);
              if (geminiKeyError) setGeminiKeyError(null);
            }}
            placeholder={savedGeminiKeyHint ? `Saved (${savedGeminiKeyHint}) — paste to replace` : "Paste Gemini API key (AIza... or AQ...)"}
            placeholderTextColor={Colors.subtext}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.modalInput, styles.flex]}
            maxLength={240}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save Gemini key"
            disabled={savingGeminiKey || geminiKeyInput.trim().length < 20}
            onPress={async () => {
              const cleaned = geminiKeyInput
                .replace(/^(?:GEMINI_API_KEY|X-Gemini-API-Key)\s*[:=]\s*/i, "")
                .replace(/[\s\u200B-\u200D\uFEFF"'`]+/g, "");
              if (!/^[A-Za-z0-9_.-]{20,240}$/.test(cleaned)) {
                setGeminiKeyError("Enter a valid Gemini API key.");
                showGlobalToast("Enter a valid Gemini API key");
                return;
              }
              setGeminiKeyError(null);
              setSavingGeminiKey(true);
              try {
                const store = await openGeminiKeyStore(userId);
                if (!store) {
                  setGeminiKeyError("Secure key storage is unavailable on this device.");
                  showGlobalToast("Secure key storage is unavailable on this device");
                  return;
                }
                await store.save(cleaned);
                onSavedGeminiKeyHintChange(`••••${cleaned.slice(-4)}`);
                setGeminiKeyInput("");
                showGlobalToast("Gemini API key saved");
              } catch {
                setGeminiKeyError("Could not save Gemini key.");
                showGlobalToast("Could not save Gemini key");
              } finally {
                setSavingGeminiKey(false);
              }
            }}
            style={[styles.keySaveBtn, (savingGeminiKey || geminiKeyInput.trim().length < 20) && styles.faded]}
          >
            <Text style={styles.keySaveLabel}>Save</Text>
          </Pressable>
        </View>
        {geminiKeyError ? (
          <Text style={styles.keyRemoveText}>{geminiKeyError}</Text>
        ) : null}
        {savedGeminiKeyHint ? (
          <Pressable
            accessibilityRole="button"
            disabled={savingGeminiKey}
            onPress={async () => {
              setSavingGeminiKey(true);
              try {
                const store = await openGeminiKeyStore(userId);
                await store?.remove();
                onSavedGeminiKeyHintChange(null);
                showGlobalToast("Personal Gemini key removed");
              } catch {
                showGlobalToast("Could not remove Gemini key");
              } finally {
                setSavingGeminiKey(false);
              }
            }}
            style={styles.keyRemoveBtn}
          >
            <Text style={styles.keyRemoveText}>Remove saved key</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.privacyRow}>
        <View style={styles.flex}>
          <Text style={styles.settingTitle}>Use listening history</Text>
          <Text style={styles.secondaryText}>Share your top artists and listening languages.</Text>
        </View>
        <Switch
          accessibilityLabel="Use listening history"
          disabled={savingPrivacy}
          value={personalize}
          trackColor={{ true: Colors.primaryFill }}
          onValueChange={async value => {
            setSavingPrivacy(true);
            if (!value) onPersonalizeChange(false);
            try {
              await saveSettings({ aiPersonalizationEnabled: value });
              onPersonalizeChange(value);
            } catch {
              showGlobalToast("Could not save your AI preference. Try again.");
            } finally {
              setSavingPrivacy(false);
            }
          }}
        />
      </View>
      <View style={styles.modalActions}>
        <Pressable accessibilityRole="button" style={styles.textAction} onPress={onClose}>
          <Text style={styles.linkText}>Done</Text>
        </Pressable>
      </View>
    </AssistantDialog>
  );
}

function AssistantSavePlaylistModal({
  open,
  onClose,
  title,
  onChangeTitle,
  description,
  onChangeDescription,
  saving,
  onConfirm,
  styles,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  onChangeTitle: (value: string) => void;
  description: string;
  onChangeDescription: (value: string) => void;
  saving: boolean;
  onConfirm: () => void;
  styles: ReturnType<typeof useStyles>;
}) {
  const Colors = useAppColors();
  return (
    <AssistantDialog title="Save playlist" open={open} onClose={onClose}>
      <TextInput
        accessibilityLabel="Playlist name"
        value={title}
        onChangeText={onChangeTitle}
        placeholder="Playlist name"
        placeholderTextColor={Colors.subtext}
        style={styles.modalInput}
        maxLength={60}
      />
      <TextInput
        accessibilityLabel="Playlist description"
        value={description}
        onChangeText={onChangeDescription}
        placeholder="Description (optional)"
        placeholderTextColor={Colors.subtext}
        style={[styles.modalInput, styles.modalDescription]}
        multiline
        maxLength={140}
      />
      <View style={styles.modalActions}>
        <Pressable accessibilityRole="button" disabled={saving} onPress={onClose} style={styles.textAction}>
          <Text style={styles.secondaryButtonLabel}>Cancel</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save playlist"
          disabled={saving || !title.trim()}
          onPress={onConfirm}
          style={[styles.saveButton, !title.trim() && styles.faded]}
        >
          {saving ? <ActivityIndicator size="small" color={Colors.onPrimaryFill} /> : <Text style={styles.saveLabel}>Save</Text>}
        </Pressable>
      </View>
    </AssistantDialog>
  );
}

function useAiAssistantController() {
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
      if (!prompt || abortRef.current) return;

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
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantId && msg.isLoading ? { ...msg, stage } : msg
              )
            );
          },
        });

        if (controller.signal.aborted || abortRef.current !== controller) return;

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

function AssistantMessageItem({
  msg,
  aiAccent,
  savedGeminiKeyHint,
  speakingMessageId,
  isPreparingSpeech,
  onToggleSpeak,
  onOpenPrivacy,
  onStopRequest,
  onSendPrompt,
  onPlaySongs,
  onShuffleSongs,
  onQueueSongs,
  onOpenSaveModal,
  onGenerateMore,
  generatingMoreId,
  styles,
}: {
  msg: AssistantMessage;
  aiAccent: string;
  savedGeminiKeyHint: string | null;
  speakingMessageId: string | null;
  isPreparingSpeech: boolean;
  onToggleSpeak: (messageId: string, text: string) => void;
  onOpenPrivacy: () => void;
  onStopRequest: () => void;
  onSendPrompt: (prompt: string, options?: { skipUserBubble?: boolean; replaceId?: string }) => void;
  onPlaySongs: (songs: Song[]) => void;
  onShuffleSongs: (songs: Song[]) => void;
  onQueueSongs: (songs: Song[]) => void;
  onOpenSaveModal: (msg: AssistantMessage) => void;
  onGenerateMore: (msg: AssistantMessage) => void;
  generatingMoreId: string | null;
  styles: ReturnType<typeof useStyles>;
}) {
  const Colors = useAppColors();
  const isSpeakingThis = speakingMessageId === msg.id;

  if (msg.role === "user") {
    return (
      <View style={styles.userBubble}>
        <Text selectable style={styles.userText}>{msg.text}</Text>
      </View>
    );
  }

  if (msg.isLoading) {
    return <AiThinkingBubble stage={msg.stage} onStop={onStopRequest} />;
  }

  if (msg.error) {
    const showSignInCta = msg.errorCode === "AI_SIGN_IN_REQUIRED";
    const showKeyCta =
      msg.errorCode === "AI_SIGN_IN_REQUIRED" ||
      msg.errorCode === "AI_FREE_LIMIT_REACHED" ||
      msg.errorCode === "AI_SHARED_QUOTA" ||
      msg.errorCode === "AI_PERSONAL_KEY_INVALID" ||
      msg.errorCode === "AI_PERSONAL_QUOTA";
    return (
      <View style={styles.errorBlock} accessibilityLiveRegion="polite">
        <View style={styles.statusRow}>
          <Ionicons name="alert-circle-outline" size={18} color={Colors.error} />
          <Text style={[styles.secondaryText, styles.flex]}>{msg.error}</Text>
        </View>
        <View style={styles.errorActions}>
          {showSignInCta ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/login")}
              style={({ pressed }) => [styles.textAction, pressed && styles.faded]}
            >
              <Text style={styles.linkText}>Sign in</Text>
            </Pressable>
          ) : null}
          {showKeyCta ? (
            <Pressable
              accessibilityRole="button"
              onPress={onOpenPrivacy}
              style={({ pressed }) => [styles.textAction, pressed && styles.faded]}
            >
              <Text style={styles.linkText}>
                {savedGeminiKeyHint ? "Update Gemini Key" : "Add Gemini Key"}
              </Text>
            </Pressable>
          ) : null}
          {msg.promptForRetry ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => onSendPrompt(msg.promptForRetry!, { skipUserBubble: true, replaceId: msg.id })}
              style={({ pressed }) => [styles.textAction, pressed && styles.faded]}
            >
              <Text style={styles.linkText}>Retry</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  }

  const songs = msg.songs ?? [];
  const song = songs.length === 1 ? songs[0] : undefined;
  const repeatsSong = song && msg.text === ("I found " + song.title + " by " + song.artist + ".");
  const followUps = (msg.plan?.followUpSuggestions ?? []).slice(0, 3);

  return (
    <View style={styles.answer}>
      {msg.text && !repeatsSong ? (
        <View style={styles.answerBody}>
          <View style={styles.answerSparkle}>
            <VoiceOrb phase="idle" active={false} size={20} />
          </View>
          <MarkdownText
            text={msg.text}
            style={styles.answerText}
            boldStyle={styles.answerBold}
            headingStyle={styles.answerHeading}
            codeStyle={styles.answerCode}
          />
        </View>
      ) : null}
      {songs.length > 0 ? (
        <AssistantResults
          songs={songs}
          title={msg.plan?.playlistTitle}
          isPlaylist={msg.plan?.action === "create_playlist"}
          isLive={Boolean(msg.plan?.liveProvider)}
          onPlay={() => onPlaySongs(songs)}
          onShuffle={() => onShuffleSongs(songs)}
          onQueue={() => onQueueSongs(songs)}
          onSave={() => onOpenSaveModal(msg)}
          isGeneratingMore={generatingMoreId === msg.id}
          onGenerateMore={songs.length < MAX_CONTAINER_SONGS ? () => { void onGenerateMore(msg); } : undefined}
        />
      ) : msg.plan?.liveProvider ? <Text style={styles.secondaryText}>No playable matches in Mavrixfy.</Text> : null}
      <View style={styles.answerMetaActions}>
        {msg.text && savedGeminiKeyHint ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isSpeakingThis ? "Stop speaking" : "Listen to reply"}
            onPress={() => onToggleSpeak(msg.id, msg.text)}
            style={({ pressed }) => [styles.metaActionBtn, pressed && styles.pressedSurface]}
          >
            {isSpeakingThis && isPreparingSpeech ? (
              <ActivityIndicator size={12} color={aiAccent} />
            ) : (
              <Ionicons
                name={isSpeakingThis ? "stop-circle-outline" : "volume-high-outline"}
                size={15}
                color={isSpeakingThis ? aiAccent : Colors.subtext}
              />
            )}
            <Text style={[styles.metaActionText, isSpeakingThis && { color: aiAccent }]}>
              {isSpeakingThis ? (isPreparingSpeech ? "Speaking…" : "Stop") : "Listen"}
            </Text>
          </Pressable>
        ) : null}
        {msg.text ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Copy reply"
            onPress={() => {
              void Clipboard.setStringAsync(msg.text);
              showGlobalToast("Copied");
            }}
            style={({ pressed }) => [styles.metaActionBtn, pressed && styles.pressedSurface]}
          >
            <Ionicons name="copy-outline" size={14} color={Colors.subtext} />
            <Text style={styles.metaActionText}>Copy</Text>
          </Pressable>
        ) : null}
        {msg.promptForRetry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Regenerate response"
            onPress={() => onSendPrompt(msg.promptForRetry!, { skipUserBubble: true, replaceId: msg.id })}
            style={({ pressed }) => [styles.metaActionBtn, pressed && styles.pressedSurface]}
          >
            <Ionicons name="refresh-outline" size={14} color={Colors.subtext} />
            <Text style={styles.metaActionText}>Regenerate</Text>
          </Pressable>
        ) : null}
      </View>
      {followUps.length > 0 ? (
        <View style={styles.followUps}>
          {followUps.map(chip => (
            <SuggestionChip
              key={chip}
              label={chip}
              trailingIcon="arrow-forward-outline"
              onPress={() => onSendPrompt(chip)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function buildAssistantHeaderOptions({
  Colors,
  hasMessages,
  goBack,
  handleClearChat,
  onOpenPrivacy,
  styles,
}: {
  Colors: ReturnType<typeof useAppColors>;
  hasMessages: boolean;
  goBack: () => void;
  handleClearChat: () => void;
  onOpenPrivacy: () => void;
  styles: ReturnType<typeof useStyles>;
}) {
  return {
    title: "Mav AI",
    headerShown: true,
    headerTransparent: true,
    headerTitleAlign: "center" as const,
    headerBackButtonDisplayMode: "minimal" as const,
    ...(Platform.OS === "ios" ? {
      unstable_headerRightItems: () => [
        {
          type: "button" as const,
          label: "New chat",
          icon: { type: "sfSymbol" as const, name: "square.and.pencil" as const },
          hidesSharedBackground: true,
          onPress: handleClearChat,
          accessibilityLabel: "New chat",
        },
        {
          type: "menu" as const,
          label: "More",
          icon: { type: "sfSymbol" as const, name: "ellipsis" as const },
          hidesSharedBackground: true,
          accessibilityLabel: "More options",
          menu: {
            items: [
              {
                type: "action" as const,
                label: "Mav AI settings",
                icon: { type: "sfSymbol" as const, name: "slider.horizontal.3" as const },
                onPress: onOpenPrivacy,
              },
              ...(hasMessages ? [{
                type: "action" as const,
                label: "Clear chat",
                icon: { type: "sfSymbol" as const, name: "trash" as const },
                destructive: true,
                onPress: handleClearChat,
              }] : []),
            ],
          },
        },
      ],
    } : {
      headerBackVisible: false,
      headerLeft: () => <AppTopHeaderIconButton onPress={goBack} accessibilityLabel="Back" />,
      headerRight: () => (
        <View style={styles.headerGroup}>
          <AppTopHeaderIconButton
            iconName="create-outline"
            iconSize={19}
            iconColor={hasMessages ? Colors.text : Colors.subtext}
            onPress={handleClearChat}
            accessibilityLabel="New chat"
          />
          <AppTopHeaderIconButton
            iconName="ellipsis-horizontal"
            iconSize={19}
            onPress={onOpenPrivacy}
            accessibilityLabel="More options"
          />
        </View>
      ),
    }),
    headerShadowVisible: false,
    headerStyle: { backgroundColor: "transparent" },
    headerBackground: () => null,
    ...(Platform.OS === "ios" ? { scrollEdgeEffects: { top: "hidden" as const, bottom: "hidden" as const } } : {}),
    headerTintColor: Colors.text,
    headerTitle: () => (
      <View style={styles.headerTitleRow}>
        <Text style={styles.headerTitle} numberOfLines={1}>Mav AI</Text>
        <View style={styles.betaBadge}>
          <Text style={styles.betaBadgeText}>BETA</Text>
        </View>
      </View>
    ),
    headerTitleStyle: styles.headerTitle,
  };
}

export default function AiAssistantScreen() {
  const Colors = useAppColors();
  const { scheme } = useAppAppearance();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const {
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
    speakingMessageId,
    isPreparingSpeech,
    speakMessage,
    voiceModalOpen,
    voicePhase,
    voiceLevel,
    isVoiceMuted,
    voiceUserText,
    voiceAssistantText,
    voiceThinkingText,
    voicePlaylistTitle,
    voiceSongs,
    openVoiceMode,
    toggleMute,
    interruptOrToggleMic,
    closeVoiceMode,
  } = useAiAssistantController();

  const aiAccent = Colors.darkMode ? "#C4B5FD" : "#6D28D9";
  const { currentSong: nowPlayingSong, queue: playbackQueue, queueIndex: playbackQueueIndex } = usePlaybackNowPlaying();
  const playbackState = usePlaybackPlayState();
  const transportActive = isPlaybackRequested(playbackState);
  const { togglePlay: toggleMiniPlay } = usePlayerBrowse();
  const playerActions = useOptionalPlayerActions();
  const miniPlayerSecondaryControl = useMiniPlayerSecondaryControl();
  const activeMiniSong = nowPlayingSong ?? playbackQueue[playbackQueueIndex] ?? playbackQueue[0] ?? null;
  const showMergedMiniPlayer = Boolean(activeMiniSong && !keyboardVisible && !taste.open && !voiceModalOpen);
  const canSend = input.trim().length > 0 && !isGenerating;
  const hasMessages = messages.length > 0;
  const picks = tastePrompts(taste.profile, new Date().getHours()).map(text => ({ text, icon: "musical-notes-outline" as const }));
  const suggestions = picks.length ? [{ text: "Make a mix for me", icon: "sparkles-outline" as const }, ...picks, SUGGESTION_PROMPTS[0]] : SUGGESTION_PROMPTS;
  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  }, []);
  const headerOptions = useMemo(() => buildAssistantHeaderOptions({
    Colors,
    hasMessages,
    goBack,
    handleClearChat,
    onOpenPrivacy: () => setPrivacyOpen(true),
    styles,
  }), [Colors, goBack, handleClearChat, hasMessages, setPrivacyOpen, styles]);

  return (
    <View style={styles.root}>
      <Stack.Screen options={headerOptions} />
      <HomeAmbientBackdrop />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        {["pending", "failed", "offline"].includes(taste.status) && (
          <Pressable accessibilityRole="button" onPress={taste.status === "failed" ? taste.retry : taste.edit}
            style={{ paddingHorizontal: 20, paddingVertical: 9, marginTop: Math.max(headerHeight, insets.top + 56) }}>
            <Text style={styles.secondaryText}>{taste.status === "failed" ? "Preferences saved on this device. Tap to retry sync."
              : taste.status === "pending" ? "Music preferences saved here. Syncing…"
              : "Music preferences offline. Tap to review."}</Text>
          </Pressable>
        )}
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={[
            styles.column,
            styles.scrollContent,
            messages.length === 0 && styles.scrollContentEmpty,
            {
              paddingTop: ["pending", "failed", "offline"].includes(taste.status)
                ? 12
                : Math.max(headerHeight, insets.top + 56) + 12,
              paddingBottom: 16,
            },
          ]}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
        >
          {messages.length === 0 ? (
            <View style={styles.emptyState}>
              <AiSparkleAvatar size={44} />
              <Text accessibilityRole="header" style={styles.emptyTitle}>What would you like to hear?</Text>
              <View style={styles.suggestions}>
                {suggestions.map(({ icon, text }) => (
                  <SuggestionChip
                    key={text}
                    label={text}
                    leadingIcon={icon}
                    iconColor={aiAccent}
                    onPress={() => sendPrompt(text)}
                  />
                ))}
              </View>
            </View>
          ) : (() => {
            let assistantReplyCount = 0;
            return messages.map((msg) => {
              const isCompletedAssistant = msg.role === "assistant" && !msg.isLoading && !msg.error;
              if (isCompletedAssistant) assistantReplyCount += 1;
              const showInlineAd =
                isCompletedAssistant &&
                assistantReplyCount > 0 &&
                assistantReplyCount % 3 === 0;
              return (
                <React.Fragment key={msg.id}>
                  <AssistantMessageItem
                    msg={msg}
                    aiAccent={aiAccent}
                    savedGeminiKeyHint={savedGeminiKeyHint}
                    speakingMessageId={speakingMessageId}
                    isPreparingSpeech={isPreparingSpeech}
                    onToggleSpeak={(id, text) => { void speakMessage(id, text); }}
                    onOpenPrivacy={() => setPrivacyOpen(true)}
                    onStopRequest={handleStopRequest}
                    onSendPrompt={sendPrompt}
                    onPlaySongs={(songs) => playSong(songs[0], songs)}
                    onShuffleSongs={shufflePlay}
                    onQueueSongs={handleQueueAll}
                    onOpenSaveModal={openSaveModal}
                    onGenerateMore={handleGenerateMore}
                    generatingMoreId={generatingMoreId}
                    styles={styles}
                  />
                  {showInlineAd ? (
                    <AdMobNativeVideo horizontalMargin={0} showDevPreview />
                  ) : null}
                </React.Fragment>
              );
            });
          })()}
        </ScrollView>

        <View
          pointerEvents="box-none"
          style={[
            styles.composerDock,
            { paddingBottom: keyboardVisible ? 6 : Math.max(insets.bottom, 6) },
          ]}
        >
          <LiquidGlassView
            borderRadius={showMergedMiniPlayer ? 22 : 26}
            glassStyle="regular"
            intensity={68}
            style={styles.unifiedDock}
          >
            {showMergedMiniPlayer && activeMiniSong ? (
              <View style={styles.mergedMiniSection}>
                <View style={styles.mergedMiniRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Open player, ${activeMiniSong.title}`}
                    accessibilityHint="Opens the full music player"
                    onPress={expandPlayer}
                    style={styles.mergedMiniMain}
                  >
                    {activeMiniSong.coverUrl ? (
                      <MusicArtwork
                        uri={activeMiniSong.coverUrl}
                        size={32}
                        style={styles.mergedMiniCover}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                        transition={100}
                      />
                    ) : (
                      <View style={[styles.mergedMiniCover, styles.mergedMiniCoverFallback]}>
                        <Ionicons name="musical-notes" size={14} color={Colors.subtext} />
                      </View>
                    )}
                    <View style={styles.mergedMiniTextWrap}>
                      <Text style={styles.mergedMiniTitle} numberOfLines={1}>{activeMiniSong.title}</Text>
                    </View>
                  </Pressable>
                  <View style={styles.mergedMiniControls}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={transportActive ? "Pause" : "Play"}
                      accessibilityHint={transportActive ? "Pauses playback" : "Resumes playback"}
                      onPress={() => { void toggleMiniPlay(); }}
                      hitSlop={10}
                      style={({ pressed }) => [styles.mergedMiniBtn, pressed && styles.faded]}
                    >
                      <Ionicons
                        name={transportActive ? "pause" : "play"}
                        size={22}
                        color={Colors.text}
                        style={!transportActive ? { marginLeft: 1.5 } : undefined}
                      />
                    </Pressable>
                    <MiniPlayerSecondaryControlButton
                      control={miniPlayerSecondaryControl}
                      size={44}
                      radius={22}
                      backgroundColor="transparent"
                      borderColor="transparent"
                      iconColor={Colors.text}
                      shellStyle={styles.mergedMiniBtn}
                      onQueue={() => globalQueueSheetRef.current?.expand()}
                      onNext={() => { void playerActions?.nextSong(); }}
                      onPrev={() => { void playerActions?.prevSong(); }}
                      onMore={expandPlayer}
                    />
                  </View>
                </View>
                <IOSMiniPlayerProgressBar fillColor={Colors.primary} />
              </View>
            ) : null}
            <Pressable
              accessible={false}
              onPress={() => {
                inputRef.current?.focus();
              }}
              style={styles.composerInner}
            >
              <TextInput
                ref={inputRef}
                value={input}
                onChangeText={setInput}
                onFocus={() => {
                  if (messages.length > 0) {
                    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
                  }
                }}
                accessibilityLabel="Mav AI message"
                accessibilityHint="Type a song, mood, or playlist request"
                placeholder="Ask Mav AI"
                placeholderTextColor={Colors.subtext}
                selectionColor={Colors.primary}
                cursorColor={Colors.primary}
                underlineColorAndroid="transparent"
                textAlignVertical="center"
                keyboardAppearance={scheme}
                inputMode="text"
                autoCapitalize="sentences"
                autoCorrect
                enablesReturnKeyAutomatically
                clearButtonMode="never"
                style={styles.input}
                multiline
                maxLength={600}
                returnKeyType="send"
                submitBehavior="submit"
                onSubmitEditing={() => { if (canSend) void sendPrompt(input); }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open Mav Voice assistant"
                accessibilityHint={savedGeminiKeyHint ? "Opens voice mode to speak to Mav AI" : "Requires a Gemini API key in Mav AI settings"}
                accessibilityState={{ disabled: isGenerating }}
                disabled={isGenerating}
                onPress={() => {
                  if (!savedGeminiKeyHint) {
                    showGlobalToast("Add a Gemini API key in Mav AI settings for Voice Assistant");
                    setPrivacyOpen(true);
                    return;
                  }
                  openVoiceMode();
                }}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.sendButton,
                  (isGenerating || !savedGeminiKeyHint) && styles.faded,
                  pressed && styles.faded,
                ]}
              >
                <Ionicons name="mic" size={19} color={Colors.text} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isGenerating ? "Stop generating" : "Send"}
                accessibilityHint={isGenerating ? "Stops the current reply" : "Sends your message to Mav AI"}
                accessibilityState={{ disabled: !isGenerating && !canSend }}
                disabled={!isGenerating && !canSend}
                onPress={() => isGenerating ? handleStopRequest() : void sendPrompt(input)}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.sendButton,
                  canSend && styles.sendReady,
                  pressed && styles.faded,
                ]}
              >
                <Ionicons
                  name={isGenerating ? "stop" : "arrow-up"}
                  size={isGenerating ? 14 : 18}
                  color={canSend ? Colors.onPrimaryFill : isGenerating ? Colors.text : Colors.inactive}
                />
              </Pressable>
            </Pressable>
          </LiquidGlassView>
          {input.length >= 480 ? (
            <Text style={styles.charCount}>{input.length}/600</Text>
          ) : null}
        </View>
      </KeyboardAvoidingView>

      {isFocused && taste.open && !privacyOpen && !voiceModalOpen && !saveModalOpen && !isGenerating && (
        <MusicTasteSetup initial={taste.profile} signedIn={taste.status !== "guest"} onSave={taste.save}
          onClose={taste.close} renderMavAvatar={size => <AiSparkleAvatar size={size} />} />
      )}
      <AssistantPrivacyModal
        open={privacyOpen}
        taste={taste}
        onEditTaste={() => { setPrivacyOpen(false); taste.edit(); }}
        onClose={() => setPrivacyOpen(false)}
        userId={user?.id}
        personalize={personalize}
        onPersonalizeChange={setPersonalize}
        savedGeminiKeyHint={savedGeminiKeyHint}
        onSavedGeminiKeyHintChange={setSavedGeminiKeyHint}
        styles={styles}
      />

      <AssistantSavePlaylistModal
        open={saveModalOpen}
        onClose={() => { if (!savingPlaylist) setSaveModalOpen(false); }}
        title={saveTitle}
        onChangeTitle={setSaveTitle}
        description={saveDescription}
        onChangeDescription={setSaveDescription}
        saving={savingPlaylist}
        onConfirm={confirmSavePlaylist}
        styles={styles}
      />

      <VoiceAssistantModal
        visible={voiceModalOpen}
        phase={voicePhase}
        voiceLevel={voiceLevel}
        isMuted={isVoiceMuted}
        userText={voiceUserText}
        assistantText={voiceAssistantText}
        thinkingText={voiceThinkingText}
        playlistTitle={voicePlaylistTitle}
        songs={voiceSongs}
        onPlaySong={(song) => {
          closeVoiceMode();
          playSong(song, voiceSongs);
        }}
        onPlayPlaylist={() => {
          if (!voiceSongs.length) return;
          closeVoiceMode();
          playSong(voiceSongs[0], voiceSongs);
        }}
        onShufflePlaylist={() => {
          if (!voiceSongs.length) return;
          closeVoiceMode();
          shufflePlay(voiceSongs);
        }}
        onQueuePlaylist={() => {
          if (!voiceSongs.length) return;
          handleQueueAll(voiceSongs);
        }}
        onSavePlaylist={() => {
          if (!voiceSongs.length) return;
          closeVoiceMode();
          openSaveModal({
            id: "voice_playlist",
            role: "assistant",
            text: voiceAssistantText,
            plan: {
              action: "create_playlist",
              reply: voiceAssistantText,
              playlistTitle: voicePlaylistTitle,
              queries: [],
            },
            songs: voiceSongs,
          });
        }}
        onToggleMute={toggleMute}
        onInterruptOrToggleMic={interruptOrToggleMic}
        onClose={closeVoiceMode}
      />
    </View>
  );
}

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  column: { width: "100%", maxWidth: 660, alignSelf: "center" },
  headerGroup: { flexDirection: "row", alignItems: "center", gap: 2 },
  headerTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  headerTitle: { fontFamily: "Inter_700Bold", fontSize: 17, color: Colors.text },
  betaBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: Colors.darkMode ? "rgba(167, 139, 250, 0.16)" : "rgba(109, 40, 217, 0.10)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.darkMode ? "rgba(196, 181, 253, 0.45)" : "rgba(109, 40, 217, 0.30)",
  },
  betaBadgeText: {
    fontFamily: "Inter_700Bold",
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 0.5,
    color: Colors.darkMode ? "#DDD6FE" : "#6D28D9",
  },
  scrollContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 22, gap: 20 },
  scrollContentEmpty: { flexGrow: 1, justifyContent: "center", paddingBottom: 46 },
  emptyState: { width: "100%", maxWidth: 380, alignSelf: "center", alignItems: "center", paddingHorizontal: 8 },
  thinkingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 4,
  },
  thinkingContent: {
    flex: 1,
    gap: 5,
  },
  thinkingDotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  thinkingPhaseText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    letterSpacing: -0.1,
  },
  emptyTitle: {
    marginTop: 12,
    marginBottom: 16,
    color: Colors.text,
    fontFamily: "Inter_700Bold",
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: -0.3,
    textAlign: "center",
  },
  userBubble: {
    alignSelf: "flex-end",
    maxWidth: "86%",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 17,
    borderBottomRightRadius: 5,
    backgroundColor: Colors.primarySoft,
  },
  userText: { fontFamily: "Inter_500Medium", fontSize: 14, lineHeight: 20, color: Colors.text },
  answer: { gap: 11 },
  answerBody: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  answerSparkle: { marginTop: 3 },
  answerMark: {
    alignItems: "center",
    justifyContent: "center",
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primarySoft,
    marginTop: 1,
  },
  answerText: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 15, lineHeight: 23, color: Colors.text },
  answerBold: { fontFamily: "Inter_700Bold", color: Colors.text },
  answerHeading: { fontFamily: "Inter_700Bold", fontSize: 15.5, lineHeight: 22, color: Colors.text, marginTop: 2 },
  answerCode: { fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 13.5, backgroundColor: Colors.surfaceLight },
  loadingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 27 },
  stopPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: "transparent",
  },
  stopPillText: { fontFamily: "Inter_500Medium", fontSize: 12, color: Colors.subtext },
  answerMetaActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  metaActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  metaActionText: { fontFamily: "Inter_500Medium", fontSize: 12, color: Colors.subtext },
  errorBlock: { alignItems: "flex-start", gap: 2 },
  errorActions: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 4 },
  charCount: {
    alignSelf: "flex-end",
    marginTop: 4,
    marginRight: 46,
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.subtext,
  },
  keySection: {
    gap: 6,
    paddingTop: 10,
    borderTopColor: Colors.cardBorder,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  keyRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  keySaveBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primaryFill,
  },
  keySaveLabel: { fontFamily: "Inter_700Bold", fontSize: 13, color: Colors.onPrimaryFill },
  keyRemoveBtn: { alignSelf: "flex-start", paddingVertical: 4 },
  keyRemoveText: { fontFamily: "Inter_600SemiBold", fontSize: 12.5, color: Colors.error },
  secondaryText: { fontFamily: "Inter_400Regular", fontSize: 13, lineHeight: 19, color: Colors.subtext },
  suggestions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  followUps: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  composerDock: {
    width: "100%",
    paddingTop: 6,
    paddingHorizontal: 14,
    backgroundColor: "transparent",
  },
  unifiedDock: {
    width: "100%",
    maxWidth: 660,
    alignSelf: "center",
    overflow: "hidden",
  },
  mergedMiniSection: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.cardBorder,
  },
  mergedMiniRow: {
    flexDirection: "row",
    alignItems: "center",
    height: 44,
    paddingLeft: 10,
    paddingRight: 8,
    gap: 8,
  },
  mergedMiniMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  mergedMiniCover: {
    width: 32,
    height: 32,
    borderRadius: 7,
  },
  mergedMiniCoverFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.surfaceLight,
  },
  mergedMiniTextWrap: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
  },
  mergedMiniTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13.5,
    color: Colors.text,
  },
  mergedMiniControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  mergedMiniBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  composerInner: {
    width: "100%",
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
  },
  input: {
    flex: 1,
    minHeight: 38,
    maxHeight: 104,
    paddingVertical: Platform.OS === "ios" ? 8 : 6,
    backgroundColor: "transparent",
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    lineHeight: 20,
    color: Colors.text,
  },
  sendButton: {
    width: 36,
    height: 36,
    marginBottom: 1,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  sendReady: { backgroundColor: Colors.primaryFill },
  modalBackdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.52)",
    paddingHorizontal: 24,
  },
  modalCard: {
    maxHeight: "90%",
    width: "100%",
    maxWidth: 420,
    borderRadius: 18,
    backgroundColor: "transparent",
    padding: 18,
    gap: 12,
  },
  modalTitle: { fontFamily: "Inter_700Bold", fontSize: 19, color: Colors.text },
  privacyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 12,
    borderTopColor: Colors.cardBorder,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  settingTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text, marginBottom: 4 },
  modalActions: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 8 },
  modalInput: {
    minHeight: 44,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.text,
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.06)" : "rgba(0, 0, 0, 0.04)",
    borderRadius: 11,
    borderColor: Colors.cardBorderStrong,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  modalDescription: { minHeight: 66, textAlignVertical: "top" },
  textAction: { minHeight: 44, justifyContent: "center", paddingHorizontal: 12 },
  linkText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.primary },
  secondaryButtonLabel: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.text },
  saveButton: {
    minHeight: 44,
    minWidth: 72,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: Colors.primaryFill,
  },
  saveLabel: { fontFamily: "Inter_700Bold", fontSize: 13, color: Colors.onPrimaryFill },
  faded: { opacity: 0.59 },
  pressedSurface: { backgroundColor: Colors.surfaceLight },
}));

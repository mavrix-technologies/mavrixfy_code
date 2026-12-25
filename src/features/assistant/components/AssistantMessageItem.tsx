import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { useAppColors } from "@/contexts/AppearanceContext";
import type { Song } from "@/lib/musicData";
import type { AiChatStage, AiMusicPlan } from "@/services/ai/musicAssistantClient";
import { showGlobalToast } from "@/utils/globalToast";
import { MAX_CONTAINER_SONGS } from "../hooks/useAiAssistantController";
import AssistantResults from "./AssistantResults";
import { AiThinkingBubble, MarkdownText } from "./AssistantRichText";
import SuggestionChip from "./SuggestionChip";
import VoiceOrb from "./VoiceOrb";
import type { AssistantStyles } from "../styles/aiAssistantStyles";

export interface AssistantMessage {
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

export function AssistantMessageItem({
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
  styles: AssistantStyles;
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

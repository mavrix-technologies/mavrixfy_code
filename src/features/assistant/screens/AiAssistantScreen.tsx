import React, { useCallback, useMemo } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AdMobNativeVideo from "@/components/AdMobNativeVideo";
import { AppTopHeaderIconButton } from "@/components/AppTopHeader";
import { useAppColors } from "@/contexts/AppearanceContext";
import { useOptionalPlayerActions, usePlayerBrowse } from "@/contexts/PlayerContext";
import { HomeAmbientBackdrop } from "@/features/home/components/HomeAmbientBackdrop";
import { useMiniPlayerSecondaryControl } from "@/lib/storage";
import { isPlaybackRequested, usePlaybackNowPlaying, usePlaybackPlayState } from "@/services/audio/PlaybackEngine";
import { AssistantComposerDock } from "../components/AssistantComposerDock";
import { AssistantMessageItem } from "../components/AssistantMessageItem";
import { AssistantPrivacyModal, AssistantSavePlaylistModal } from "../components/AssistantModals";
import { AiSparkleAvatar } from "../components/AssistantRichText";
import { SUGGESTION_PROMPTS } from "../components/assistantRichTextConstants";
import SuggestionChip from "../components/SuggestionChip";
import VoiceAssistantModal from "../components/VoiceAssistantModal";
import { useAiAssistantController } from "../hooks/useAiAssistantController";
import { tastePrompts } from "../musicTaste";
import { useAiAssistantStyles as useStyles, type AssistantStyles } from "../styles/aiAssistantStyles";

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
  styles: AssistantStyles;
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
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const {
    user,
    playSong,
    shufflePlay,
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
        {taste.status === "failed" && (
          <Pressable accessibilityRole="button" onPress={taste.retry}
            style={{ paddingHorizontal: 20, paddingVertical: 9, marginTop: Math.max(headerHeight, insets.top + 56) }}>
            <Text style={styles.secondaryText}>Preferences saved on this device. Tap to retry sync.</Text>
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
              paddingTop: taste.status === "failed"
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

        <AssistantComposerDock
          bottomPadding={keyboardVisible ? 6 : Math.max(insets.bottom, 6)}
          showMergedMiniPlayer={showMergedMiniPlayer}
          activeMiniSong={activeMiniSong}
          transportActive={transportActive}
          miniPlayerSecondaryControl={miniPlayerSecondaryControl}
          onToggleMiniPlay={() => { void toggleMiniPlay(); }}
          onNextSong={() => { void playerActions?.nextSong(); }}
          onPrevSong={() => { void playerActions?.prevSong(); }}
          inputRef={inputRef}
          scrollRef={scrollRef}
          input={input}
          setInput={setInput}
          hasMessages={hasMessages}
          canSend={canSend}
          isGenerating={isGenerating}
          savedGeminiKeyHint={savedGeminiKeyHint}
          onOpenPrivacy={() => setPrivacyOpen(true)}
          onOpenVoiceMode={openVoiceMode}
          onStopRequest={handleStopRequest}
          onSendPrompt={(prompt) => { void sendPrompt(prompt); }}
          styles={styles}
        />
      </KeyboardAvoidingView>

      <AssistantPrivacyModal
        open={privacyOpen}
        taste={taste}
        onEditTaste={() => {
          setPrivacyOpen(false);
          router.push("/onboarding");
        }}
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

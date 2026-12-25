import React from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LiquidGlassView } from "@/components/LiquidGlassView";
import { MusicArtwork } from "@/components/MusicArtwork";
import { useAppAppearance, useAppColors } from "@/contexts/AppearanceContext";
import { IOSMiniPlayerProgressBar, MiniPlayerSecondaryControlButton } from "@/features/navigation/miniPlayerComponents";
import type { Song } from "@/lib/musicData";
import { expandPlayer } from "@/lib/playerUIState";
import { globalQueueSheetRef } from "@/lib/queueRef";
import type { MiniPlayerSecondaryControl } from "@/lib/storage";
import { showGlobalToast } from "@/utils/globalToast";
import type { AssistantStyles } from "../styles/aiAssistantStyles";

interface AssistantComposerDockProps {
  bottomPadding: number;
  showMergedMiniPlayer: boolean;
  activeMiniSong: Song | null;
  transportActive: boolean;
  miniPlayerSecondaryControl: MiniPlayerSecondaryControl;
  onToggleMiniPlay: () => void;
  onNextSong?: () => void;
  onPrevSong?: () => void;
  inputRef: React.RefObject<React.ComponentRef<typeof TextInput> | null>;
  scrollRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  input: string;
  setInput: (value: string) => void;
  hasMessages: boolean;
  canSend: boolean;
  isGenerating: boolean;
  savedGeminiKeyHint: string | null;
  onOpenPrivacy: () => void;
  onOpenVoiceMode: () => void;
  onStopRequest: () => void;
  onSendPrompt: (prompt: string) => void;
  styles: AssistantStyles;
}

export function AssistantComposerDock({
  bottomPadding,
  showMergedMiniPlayer,
  activeMiniSong,
  transportActive,
  miniPlayerSecondaryControl,
  onToggleMiniPlay,
  onNextSong,
  onPrevSong,
  inputRef,
  scrollRef,
  input,
  setInput,
  hasMessages,
  canSend,
  isGenerating,
  savedGeminiKeyHint,
  onOpenPrivacy,
  onOpenVoiceMode,
  onStopRequest,
  onSendPrompt,
  styles,
}: AssistantComposerDockProps) {
  const Colors = useAppColors();
  const { scheme } = useAppAppearance();

  return (
    <View pointerEvents="box-none" style={[styles.composerDock, { paddingBottom: bottomPadding }]}>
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
                  onPress={onToggleMiniPlay}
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
                  onNext={() => onNextSong?.()}
                  onPrev={() => onPrevSong?.()}
                  onMore={expandPlayer}
                />
              </View>
            </View>
            <IOSMiniPlayerProgressBar fillColor={Colors.primary} />
          </View>
        ) : null}
        <Pressable
          accessible={false}
          onPress={() => { inputRef.current?.focus(); }}
          style={styles.composerInner}
        >
          <TextInput
            ref={inputRef}
            value={input}
            onChangeText={setInput}
            onFocus={() => {
              if (hasMessages) {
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
            onSubmitEditing={() => { if (canSend) onSendPrompt(input); }}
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
                onOpenPrivacy();
                return;
              }
              onOpenVoiceMode();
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
            onPress={() => (isGenerating ? onStopRequest() : onSendPrompt(input))}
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
  );
}

import React, { useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LiquidGlassView } from "@/components/LiquidGlassView";
import { useAppColors } from "@/contexts/AppearanceContext";
import { saveSettings } from "@/lib/storage";
import { openGeminiKeyStore } from "@/services/ai/geminiKeyStore";
import { showGlobalToast } from "@/utils/globalToast";
import { useMusicTaste } from "../hooks/useMusicTaste";
import { useAiAssistantStyles as useStyles, type AssistantStyles } from "../styles/aiAssistantStyles";

export function AssistantDialog({ title, open, onClose, children }: {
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

export function AssistantPrivacyModal({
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
  styles: AssistantStyles;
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

export function AssistantSavePlaylistModal({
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
  styles: AssistantStyles;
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

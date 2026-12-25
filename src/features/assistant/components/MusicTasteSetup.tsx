import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, FadeIn, FadeInDown, ReduceMotion, useReducedMotion } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useAppColors } from "@/contexts/AppearanceContext";
import { useMusicTasteSetupState } from "../hooks/useMusicTasteSetupState";
import type { Field, MusicTaste } from "../musicTaste";
import { CountryStepList, TasteFooter, TasteReviewStep } from "./MusicTasteSteps";
import { TasteChoices } from "./TasteChoices";
import { TasteMediaPicker } from "./TasteMediaPicker";
import { TASTE_BUTTON_RADIUS } from "./tasteStyles";

const groups: Record<Field, [string, string[]]> = {
  languages: ["Languages", ["Hindi", "English", "Punjabi", "Gujarati", "Tamil", "Telugu", "Marathi", "Bengali", "Malayalam", "Kannada", "Urdu"]],
  genres: ["Styles", ["Bollywood", "Indie", "Pop", "Sufi", "Hip-hop", "Rock", "Folk", "Ghazal", "Devotional", "Classical", "Electronic", "Lo-fi"]],
  artists: ["Artists", []],
  songs: ["Songs", []],
  moods: ["Mood & energy", ["Calm", "Romantic", "Upbeat", "Heartbreak", "High energy", "Nostalgic", "Instrumental"]],
  times: ["Time of day", ["Morning", "Afternoon", "Evening", "Late night"]],
  moments: ["Activities", ["Driving", "Studying", "Working out", "Cooking", "Parties", "Relaxing", "Falling asleep"]],
  eras: ["Eras", ["Before 1980", "80s", "90s", "2000s", "2010s", "2020s", "New releases"]],
  discovery: ["Choose one", ["Familiar favorites", "A balanced mix", "New artists"]],
  avoid: ["Less of", ["Remixes", "Live recordings", "Covers", "Explicit lyrics", "Slow songs"]],
};

const reveal = FadeIn.duration(220).easing(Easing.out(Easing.cubic)).reduceMotion(ReduceMotion.System);
const revealReady = FadeInDown.duration(320).easing(Easing.out(Easing.cubic)).reduceMotion(ReduceMotion.System);
const custom = new Set<Field>(["languages", "genres", "avoid"]);

function TasteFieldItem({
  field,
  draft,
  inputs,
  onToggle,
  onRememberArtwork,
  onText,
  onAdd,
}: {
  field: Field;
  draft: MusicTaste;
  inputs: Partial<Record<Field, string>>;
  onToggle: (key: Field, item: string) => void;
  onRememberArtwork: (item: string, uri?: string) => void;
  onText: (key: Field, value: string) => void;
  onAdd: (key: Field) => boolean;
}) {
  if (field === "artists" || field === "songs") {
    return (
      <TasteMediaPicker
        kind={field}
        values={draft[field]}
        firstArtist={draft.artists[0]}
        onToggle={(item, uri) => {
          onRememberArtwork(item, uri);
          onToggle(field, item);
        }}
      />
    );
  }
  return (
    <TasteChoices
      field={field}
      title={groups[field][0]}
      options={groups[field][1]}
      values={draft[field]}
      canAdd={custom.has(field)}
      text={inputs[field] ?? ""}
      onText={(value) => onText(field, value)}
      onAdd={() => onAdd(field)}
      onPick={(item) => onToggle(field, item)}
    />
  );
}

export default function MusicTasteSetup({
  initial,
  initialCountry,
  includeCountry = false,
  asScreen = false,
  hideSkip = false,
  signedIn,
  completeTitle = "You're all set",
  completeCtaLabel = "Start listening",
  renderMavAvatar,
  onSave,
  onClose,
}: {
  initial: MusicTaste | null;
  initialCountry?: string;
  includeCountry?: boolean;
  asScreen?: boolean;
  hideSkip?: boolean;
  signedIn: boolean;
  completeTitle?: string;
  completeCtaLabel?: string;
  renderMavAvatar: (size: number) => ReactNode;
  onSave: (v: MusicTaste, countryCode?: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const c = useAppColors();
  const reduceMotion = useReducedMotion();
  const actionColor = c.darkMode ? c.onPrimaryFill : c.onMedia;
  const st = useMusicTasteSetupState({ initial, initialCountry, includeCountry, asScreen, hideSkip, onSave, onClose });

  const body = (
    <SafeAreaView style={[s.fill, { backgroundColor: c.background }]}>
      {!asScreen && (
        <LinearGradient
          pointerEvents="none"
          colors={[c.primarySoft, c.background]}
          style={[s.ambient, { opacity: c.darkMode ? 0.55 : 0.7 }]}
        />
      )}
      <KeyboardAvoidingView style={s.frame} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        {st.complete ? (
          <>
            <Animated.View entering={revealReady} style={s.readyContent}>
              {asScreen ? <Ionicons name="checkmark-circle" size={64} color={c.primary} /> : renderMavAvatar(68)}
              <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[s.readyTitle, { color: c.text }]}>
                {completeTitle}
              </Text>
            </Animated.View>
            <View style={s.footer}>
              <Pressable
                accessibilityRole="button"
                onPress={onClose}
                style={({ pressed }) => [s.cta, { backgroundColor: c.primary, opacity: pressed ? 0.76 : 1 }]}
              >
                <Text style={[s.actionName, { color: actionColor }]}>{completeCtaLabel}</Text>
                <Ionicons name="arrow-forward" size={17} color={actionColor} />
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <View style={s.nav}>
              {!asScreen && !st.index && !st.editing && renderMavAvatar(28)}
              {st.showTopBack && (
                <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} style={s.back} disabled={st.busy} onPress={st.back}>
                  <Ionicons name="chevron-back" size={24} color={c.text} />
                </Pressable>
              )}
              <Text style={[s.title, { color: c.text }]} accessibilityRole="header">{st.title}</Text>
              {st.showTopDismiss && (
                <Pressable accessibilityRole="button" disabled={st.busy} onPress={onClose} hitSlop={10}>
                  <Text style={[s.skip, { color: c.subtext }]}>{st.firstSetup ? "Not now" : "Cancel"}</Text>
                </Pressable>
              )}
            </View>
            {st.isCountryStep ? (
              <CountryStepList
                query={st.countryQuery}
                onChangeQuery={st.setCountryQuery}
                countries={st.filteredCountries}
                selectedCountry={st.selectedCountry}
                onSelectCountry={st.setSelectedCountry}
              />
            ) : (
              <Animated.ScrollView
                key={st.index}
                entering={reveal}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={s.content}
              >
                {st.keys[0] && (
                  <TasteFieldItem
                    field={st.keys[0]}
                    draft={st.draft}
                    inputs={st.inputs}
                    onToggle={st.toggle}
                    onRememberArtwork={st.rememberArtwork}
                    onText={st.setFieldInput}
                    onAdd={(key) => st.commit([key])}
                  />
                )}
                {st.keys[1] && (
                  <TasteFieldItem
                    field={st.keys[1]}
                    draft={st.draft}
                    inputs={st.inputs}
                    onToggle={st.toggle}
                    onRememberArtwork={st.rememberArtwork}
                    onText={st.setFieldInput}
                    onAdd={(key) => st.commit([key])}
                  />
                )}
                {st.review && (
                  <TasteReviewStep
                    includeCountry={includeCountry}
                    selectedCountry={st.selectedCountry}
                    selectedCountryLabel={st.selectedCountryLabel}
                    steps={st.steps}
                    groups={groups}
                    draft={st.draft}
                    signedIn={signedIn}
                    actionColor={actionColor}
                    onEditStep={st.openStepForEdit}
                    onToggleEnabled={st.setEnabled}
                  />
                )}
              </Animated.ScrollView>
            )}
            <View
              style={[s.track, { backgroundColor: c.cardBorder }]}
              accessibilityRole="progressbar"
              accessibilityLabel="Music preferences"
              accessibilityValue={{ min: 1, max: st.steps.length, now: st.index + 1 }}
            >
              <Animated.View
                style={[
                  s.bar,
                  {
                    transitionProperty: "width",
                    transitionDuration: reduceMotion ? 0 : 260,
                    transitionTimingFunction: "ease-out",
                    backgroundColor: c.primary,
                    width: `${((st.index + 1) * 100) / st.steps.length}%`,
                  },
                ]}
              />
            </View>
            <TasteFooter
              error={st.error}
              review={st.review}
              media={st.media}
              selected={st.selected}
              artwork={st.artwork}
              isCountryStep={st.isCountryStep}
              selectedCountryLabel={st.selectedCountryLabel}
              index={st.index}
              mediaStartIndex={st.mediaStartIndex}
              stepCount={st.steps.length}
              editing={st.editing}
              ready={st.ready}
              hideSkip={hideSkip}
              busy={st.busy}
              actionColor={actionColor}
              reveal={reveal}
              onAdvance={st.advance}
            />
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );

  if (asScreen) return body;
  return (
    <Modal visible animationType={reduceMotion ? "none" : "fade"} onRequestClose={st.back}>
      {body}
    </Modal>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  frame: { flex: 1, width: "100%", maxWidth: 640, alignSelf: "center" },
  ambient: { position: "absolute", top: 0, left: 0, right: 0, height: 218 },
  nav: { flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 16, paddingVertical: 12, minHeight: 58 },
  back: { justifyContent: "center", minHeight: 32, marginLeft: -6 },
  track: { height: 2, overflow: "hidden" },
  bar: { height: 2 },
  skip: { fontFamily: "Inter_500Medium", fontSize: 14 },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 10 },
  readyContent: { flex: 1, alignItems: "center", justifyContent: "center", gap: 18, padding: 24 },
  readyTitle: { fontSize: 30, fontFamily: "Inter_700Bold", letterSpacing: -0.8, textAlign: "center" },
  title: { flex: 1, fontSize: 22, fontFamily: "Inter_700Bold", letterSpacing: -0.65 },
  footer: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  actionName: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  cta: { minHeight: 48, paddingHorizontal: 22, minWidth: 116, borderRadius: TASTE_BUTTON_RADIUS, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 9 },
});

import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import Animated, { Easing, FadeIn, FadeInDown, ReduceMotion, useReducedMotion } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAppColors } from "@/contexts/AppearanceContext";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { artistPortraits } from "../artistPortraits";
import { useAuth } from "@/contexts/AuthContext";
import { TasteChoices } from "./TasteChoices";
import { TasteMediaPicker } from "./TasteMediaPicker";
import { TASTE_BUTTON_RADIUS } from "./tasteStyles";
import { blankTaste, choices, cleanChoice, type Field, type MusicTaste } from "../musicTaste";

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
const steps: [string, Field[]][] = [
  ["Favorite artists", ["artists"]],
  ["Favorite songs", ["songs"]],
  ["Your sound", ["languages", "genres"]],
  ["Listening habits", ["times", "moments"]],
  ["Mood & era", ["moods", "eras"]],
  ["Discovery", ["discovery", "avoid"]],
  ["Music profile", []],
];
const reveal = FadeIn.duration(220).easing(Easing.out(Easing.cubic)).reduceMotion(ReduceMotion.System);
const revealReady = FadeInDown.duration(320).easing(Easing.out(Easing.cubic)).reduceMotion(ReduceMotion.System);
const custom = new Set<Field>(["languages", "genres", "avoid"]);

export default function MusicTasteSetup({ initial, signedIn, renderMavAvatar, onSave, onClose }: {
  initial: MusicTaste | null;
  signedIn: boolean;
  renderMavAvatar: (size: number) => ReactNode;
  onSave: (v: MusicTaste) => Promise<boolean>;
  onClose: () => void;
}) {
  const c = useAppColors();
  const { user } = useAuth();
  const reduceMotion = useReducedMotion();
  const [artwork, setArtwork] = useState<Record<string, string>>(() =>
    Object.fromEntries(artistPortraits.map(artist => [artist.name, artist.image[0].url])));
  const [draft, setDraft] = useState(initial ?? blankTaste);
  const [firstSetup] = useState(() => !initial);
  const [complete, setComplete] = useState(false);
  const [index, setIndex] = useState(0);
  const [editing, setEditing] = useState(false);
  const [inputs, setInputs] = useState<Partial<Record<Field, string>>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [title, keys] = steps[index];
  const media = index < 2;
  const review = index === steps.length - 1;
  const selected = index === 0 ? draft.artists : draft.songs;
  const ready = review || editing || keys.some(k => draft[k].length || inputs[k]?.trim());
  const actionColor = c.darkMode ? c.onPrimaryFill : c.onMedia;
  const go = (i: number) => { setError(""); setIndex(i); };
  const toggle = (key: Field, item: string) => {
    setError("");
    const selected = draft[key];
    if (selected.includes(item)) setDraft({ ...draft, [key]: selected.filter(v => v !== item) });
    else if (key === "discovery") setDraft({ ...draft, [key]: [item] });
    else if (selected.length < 6) setDraft({ ...draft, [key]: [...selected, item] });
    else setError("Choose up to six per group. Remove one to add another.");
  };
  const commit = (targets: Field[]) => {
    const next = { ...draft };
    for (const key of targets) {
      const raw = inputs[key]?.trim();
      if (!raw) continue;
      const name = cleanChoice(raw);
      if (!name) { setError("Use a music name without links or contact information."); return false; }
      const list = choices([...next[key], name], 7);
      if (list.length > 6) { setError("Remove a selection before adding another."); return false; }
      next[key] = list;
    }
    setDraft(next);
    setInputs(prev => ({ ...prev, ...Object.fromEntries(targets.map(k => [k, ""])) }));
    setError("");
    return true;
  };
  const advance = async () => {
    if (!review) {
      if (!commit(keys)) return;
      go(editing ? steps.length - 1 : index + 1);
      setEditing(false);
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      if (await onSave(draft)) {
        if (firstSetup) setComplete(true);
        else onClose();
      }
    } finally {
      setBusy(false);
    }
  };
  const back = () => {
    if (busy) return;
    if (complete || (!index && !editing)) { onClose(); return; }
    go(editing ? steps.length - 1 : index - 1);
    setEditing(false);
  };
  return (
    <Modal visible animationType={reduceMotion ? "none" : "fade"} onRequestClose={back}>
      <SafeAreaView style={[s.fill, { backgroundColor: c.background }]}>
        <LinearGradient pointerEvents="none" colors={[c.primarySoft, c.background]} style={[s.ambient, { opacity: c.darkMode ? 0.55 : 0.7 }]} />
        <KeyboardAvoidingView style={s.frame} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          {complete ? (
            <>
              <Animated.View entering={revealReady} style={s.readyContent}>
                {renderMavAvatar(68)}
                <Text accessibilityRole="header" accessibilityLiveRegion="polite"
                  style={[s.readyTitle, { color: c.text }]}>Mav is ready</Text>
              </Animated.View>
              <View style={s.footer}>
                <Pressable accessibilityRole="button" onPress={onClose}
                  style={({ pressed }) => [s.cta, { backgroundColor: c.primary, opacity: pressed ? 0.76 : 1 }]}>
                  <Text style={[s.actionName, { color: actionColor }]}>Open Mav AI</Text>
                  <Ionicons name="arrow-forward" size={17} color={actionColor} />
                </Pressable>
              </View>
            </>
          ) : <>
            <View style={s.nav}>
              {!index && !editing && renderMavAvatar(28)}
              {!!(index || editing) && <Pressable accessibilityRole="button" accessibilityLabel="Back"
                hitSlop={10} style={s.back} onPress={back}>
                <Ionicons name="chevron-back" size={23} color={c.text} />
              </Pressable>}
              {review && <View style={[s.profile, { backgroundColor: c.surfaceLight }]}>
                {user?.picture ? <Image source={{ uri: user.picture }} contentFit="cover" style={StyleSheet.absoluteFill} />
                  : user?.name?.trim() ? <Text style={[s.heading, { color: c.text }]}>{user.name.trim().slice(0, 1).toUpperCase()}</Text>
                  : <Ionicons name="musical-notes" color={c.text} size={18} />}
              </View>}
              <Text style={[s.title, { color: c.text }]} accessibilityRole="header">{title}</Text>
              <Pressable accessibilityRole="button" disabled={busy} onPress={onClose} hitSlop={10}>
                <Text style={[s.skip, {color: c.subtext}]}>{!firstSetup || review ? "Cancel" : "Not now"}</Text>
              </Pressable>
            </View>
            <Animated.ScrollView key={index} entering={reveal} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
              {keys.map(key => key === "artists" || key === "songs" ? (
                <TasteMediaPicker key={key} kind={key} values={draft[key]} firstArtist={draft.artists[0]}
                  onToggle={(item, uri) => {
                    if (uri) setArtwork(prev => ({ ...prev, [item]: uri }));
                    toggle(key, item);
                  }} />
              ) : (
                <TasteChoices key={key} field={key} title={groups[key][0]} options={groups[key][1]} values={draft[key]}
                  canAdd={custom.has(key)} text={inputs[key] ?? ""}
                  onText={value => setInputs(prev => ({ ...prev, [key]: value }))}
                  onAdd={() => commit([key])} onPick={item => toggle(key, item)} />
              ))}
              {review && <>
                {steps.flatMap(step => step[1]).map(key => <Pressable key={key} style={[s.row, { borderColor: c.cardBorder }]} onPress={() => {
                  setEditing(true); go(steps.findIndex(step => step[1].includes(key)));
                }}>
                  <View style={s.fill}>
                    <Text style={[s.heading, {color: c.text}]}>{groups[key][0] === "Choose one" ? "Discovery" : groups[key][0]}</Text>
                    <Text style={[s.copy, {color: c.subtext}]}>{draft[key].join(" · ") || "No preference"}</Text>
                  </View>
                  <Ionicons name="chevron-forward" color={c.subtext} size={18} />
                </Pressable>)}
                <View style={[s.row, { borderColor: c.cardBorder }]}>
                  <Text style={[s.fill, s.heading, {color: c.text}]}>Use my answers in Mav AI</Text>
                  <Switch trackColor={{ true: c.primary }} ios_backgroundColor={c.cardBorder} thumbColor={draft.enabled ? actionColor : c.surface} value={draft.enabled} onValueChange={enabled => setDraft({ ...draft, enabled })} />
                </View>
                <Text style={[s.note, { color: c.subtext }]}>
                  {signedIn ? "Your answers sync to your account." : "Guest answers stay on this device."} When enabled, Mav shares these preferences with the AI service for text and voice recommendations. Listening history has a separate setting.
                </Text>
          </>}
          </Animated.ScrollView>
          <View style={[s.track, { backgroundColor: c.cardBorder }]} accessibilityRole="progressbar"
            accessibilityLabel="Music preferences" accessibilityValue={{ min: 1, max: steps.length, now: index + 1 }}>
            <Animated.View style={[s.bar, { transitionProperty: "width", transitionDuration: reduceMotion ? 0 : 260,
              transitionTimingFunction: "ease-out", backgroundColor: c.primary, width: `${(index + 1) * 100 / steps.length}%` }]} />
          </View>
          <View style={s.footer}>
            {!!error && <Text accessibilityRole="alert" style={{ color: c.error }}>{error}</Text>}
            <View style={s.actions}>
              <View style={s.summary}>
                {media && selected.length > 0 && <View style={s.stack} accessible={false}>
                  {selected.slice(-3).map(item => (
                    <Animated.View key={item} entering={reveal} style={[s.preview, {
                      borderColor: c.background, borderRadius: index === 0 ? 18 : 8, backgroundColor: c.surfaceLight,
                    }]}>
                      {artwork[item] ? <Image source={{ uri: artwork[item] }} contentFit="cover" style={StyleSheet.absoluteFill} />
                        : <Text style={{ color: c.text }}>{item.slice(0, 1).toUpperCase()}</Text>}
                    </Animated.View>
                  ))}
                </View>}
                <Text style={[s.counter, { color: c.subtext }]} accessibilityLiveRegion="polite">
                  {media ? selected.length ? selected.length + " / 6" : "Pick up to 6" : "Step " + (index + 1) + " of " + steps.length}
                </Text>
              </View>
              <Pressable disabled={busy} accessibilityRole="button" onPress={advance}
                style={({ pressed }) => [s.cta, { backgroundColor: ready ? c.primary : c.surfaceLight, opacity: pressed || busy ? 0.76 : 1 }]}>
                <Text style={[s.actionName, {color: ready ? actionColor : c.text}]}>{busy ? "Saving…" : review ? "Save" : editing || index === steps.length - 2 ? "Review" : ready ? "Continue" : "Skip"}</Text>
                {!review && <Ionicons name="arrow-forward" size={17} color={ready ? actionColor : c.text} />}
              </Pressable>
            </View>
          </View>
          </>}
        </KeyboardAvoidingView>
      </SafeAreaView>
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
  counter: { fontFamily: "Inter_500Medium", fontSize: 14, fontVariant: ["tabular-nums"], flexShrink: 1 },
  skip: { fontFamily: "Inter_500Medium", fontSize: 14 },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 10 },
  profile: { width: 34, height: 34, borderRadius: 17, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  readyContent: { flex: 1, alignItems: "center", justifyContent: "center", gap: 18, padding: 24 },
  readyTitle: { fontSize: 30, fontFamily: "Inter_700Bold", letterSpacing: -0.8, textAlign: "center" },
  title: { flex: 1, fontSize: 22, fontFamily: "Inter_700Bold", letterSpacing: -0.65 },
  copy: { fontFamily: "Inter_400Regular", fontSize: 15, lineHeight: 22 },
  note: { fontFamily: "Inter_400Regular", fontSize: 13, lineHeight: 20 },
  heading: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 16, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 11 },
  footer: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  summary: { flex: 1, flexDirection: "row", gap: 10, alignItems: "center" },
  stack: { flexDirection: "row", paddingLeft: 10 },
  preview: { width: 34, height: 34, marginLeft: -10, borderWidth: 2, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", gap: 12, alignItems: "center", justifyContent: "space-between" },
  actionName: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  cta: { minHeight: 48, paddingHorizontal: 22, minWidth: 116, borderRadius: TASTE_BUTTON_RADIUS, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 9 },
});

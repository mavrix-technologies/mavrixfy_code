import { useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeIn, FadeOut, ReduceMotion } from "react-native-reanimated";
import { useAppColors } from "@/contexts/AppearanceContext";
import { choices, type Field } from "../musicTaste";
import { TASTE_BUTTON_RADIUS } from "./tasteStyles";

type Icon = ComponentProps<typeof Ionicons>["name"];
const icons: Record<string, Icon> = {
  Morning: "sunny-outline", Afternoon: "partly-sunny-outline", Evening: "cloudy-night-outline", "Late night": "moon-outline",
  Driving: "car-outline", Studying: "book-outline", "Working out": "barbell-outline", Cooking: "restaurant-outline",
  Parties: "balloon-outline", Relaxing: "cafe-outline", "Falling asleep": "bed-outline",
  Calm: "leaf-outline", Romantic: "heart-outline", Upbeat: "happy-outline", Heartbreak: "heart-dislike-outline",
  "High energy": "flash-outline", Nostalgic: "time-outline", Instrumental: "musical-notes-outline",
  "Familiar favorites": "repeat-outline", "A balanced mix": "shuffle-outline", "New artists": "compass-outline",
};
const descriptions: Record<string, string> = {
  "Familiar favorites": "More of the artists you already love.",
  "A balanced mix": "Familiar sounds alongside new finds.",
  "New artists": "Explore beyond your usual rotation.",
};
const showSelection = FadeIn.duration(160).reduceMotion(ReduceMotion.System);
const hideSelection = FadeOut.duration(120).reduceMotion(ReduceMotion.System);

export function TasteChoices({ field, options, values, title, text, canAdd, onText, onAdd, onPick }: {
  field: Field; options: string[]; values: string[]; title: string; text: string; canAdd: boolean;
  onText: (v: string) => void; onAdd: () => boolean; onPick: (v: string) => void;
}) {
  const c = useAppColors();
  const [adding, setAdding] = useState(false);
  const discovery = field === "discovery";
  const tiles = field === "times" || field === "moods" || field === "moments";
  const selectedFill = c.surfaceLight;
  const selectedText = c.primary;
  const buttonColor = (selected: boolean, pressed: boolean) => ({
    backgroundColor: pressed ? c.surfaceLight : c.surface,
    borderColor: selected ? c.controlBorder : c.cardBorderStrong,
    opacity: pressed ? 0.82 : 1,
  });
  return (
    <View style={s.section}>
      {!discovery && <View style={s.heading}>
        <Text style={[s.title, { color: c.text }]}>{title}</Text>
        {!!values.length && <Text style={[s.count, { color: c.primary }]}>{values.length} selected</Text>}
      </View>}
      <View style={discovery ? s.list : s.wrap}>
        {choices([...options, ...values], 24).map(label => {
          const saved = values.find(v => v.toLowerCase() === label.toLowerCase());
          const active = !!saved;
          const pick = () => onPick(saved ?? label);
          const icon = tiles || discovery ? icons[label] : undefined;
          return (
            <Pressable key={label} accessibilityRole={discovery ? "radio" : "button"}
              accessibilityState={discovery ? { checked: active } : { selected: active }}
              onPress={pick} style={({ pressed }) => [
                s.button, tiles && s.tile, discovery && s.mode, buttonColor(active, pressed),
              ]}>
              {active && <Animated.View pointerEvents="none" entering={showSelection} exiting={hideSelection}
                style={[StyleSheet.absoluteFill, { backgroundColor: selectedFill }]} />}
              {icon && <Ionicons name={icon} size={discovery ? 22 : 19} color={active ? selectedText : c.subtext} />}
              {discovery ? (
                <>
                  <View style={s.modeCopy}>
                    <Text style={[s.title, { color: active ? selectedText : c.text }]}>{label}</Text>
                    <Text style={[s.description, { color: c.subtext }]}>{descriptions[label]}</Text>
                  </View>
                  <Ionicons name={active ? "radio-button-on" : "radio-button-off"}
                    color={active ? selectedText : c.subtext} size={19} />
                </>
              ) : <Text style={[s.label, { color: active ? selectedText : c.text }]}>{label}</Text>}
            </Pressable>
          );
        })}
        {canAdd && !adding && (
          <Pressable accessibilityRole="button" onPress={() => setAdding(true)}
            style={({ pressed }) => [s.button, buttonColor(false, pressed)]}>
            <Ionicons name="add" size={17} color={c.primary} />
            <Text style={[s.label, { color: c.text }]}>Other</Text>
          </Pressable>
        )}
      </View>
      {canAdd && adding && (
        <View style={[s.entry, { backgroundColor: c.surfaceLight }]}>
          <TextInput style={[s.input, { color: c.text }]} maxLength={70} accessibilityLabel={"Add to " + title}
            placeholder="Enter a name" placeholderTextColor={c.subtext} value={text} onChangeText={onText}
            autoCorrect={false} autoFocus returnKeyType="done" onSubmitEditing={() => { if (onAdd()) setAdding(false); }} />
          <Pressable accessibilityRole="button" accessibilityLabel={text.trim() ? "Add" : "Close"} hitSlop={8}
            onPress={() => { if (onAdd()) setAdding(false); }}>
            <Ionicons name={text.trim() ? "add-circle" : "close"} size={26} color={c.text} />
          </Pressable>
        </View>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  section: { gap: 14, marginTop: 18 },
  heading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  count: { fontFamily: "Inter_400Regular", fontSize: 13 },
  wrap: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  button: {
    flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, maxWidth: "100%",
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: TASTE_BUTTON_RADIUS, borderWidth: 1, overflow: "hidden",
  },
  tile: { width: "48%", minHeight: 50 },
  label: { fontFamily: "Inter_500Medium", fontSize: 14, lineHeight: 20, flexShrink: 1 },
  list: { gap: 9 },
  mode: { minHeight: 68, paddingHorizontal: 17, paddingVertical: 12, gap: 12 },
  modeCopy: { flex: 1, gap: 3 },
  description: { fontSize: 13, lineHeight: 19, fontFamily: "Inter_400Regular" },
  entry: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, borderRadius: 14 },
  input: { flex: 1, fontSize: 16, paddingVertical: 12 },
});

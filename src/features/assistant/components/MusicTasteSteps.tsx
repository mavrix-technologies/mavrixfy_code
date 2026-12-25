import { memo, useCallback } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { CountryBadge } from "@/components/CountryBadge";
import { SearchHeaderField } from "@/components/SearchHeaderField";
import { useAppColors } from "@/contexts/AppearanceContext";
import type { ContentCountryOption } from "@/lib/countryPreferences";
import type { Field, MusicTaste } from "../musicTaste";
import { TASTE_BUTTON_RADIUS } from "./tasteStyles";

interface CountryRowProps {
  code: string;
  label: string;
  selected: boolean;
  onSelect: (code: string) => void;
}

const CountryOptionRow = memo(function CountryOptionRow({
  code,
  label,
  selected,
  onSelect,
}: CountryRowProps) {
  const c = useAppColors();
  const handlePress = useCallback(() => {
    onSelect(code);
  }, [code, onSelect]);

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [s.countryRow, { opacity: pressed ? 0.65 : 1 }]}
    >
      <CountryBadge code={code} size={26} />
      <Text numberOfLines={1} style={[s.countryName, { color: selected ? c.primary : c.text }]}>
        {label}
      </Text>
      <Ionicons
        name={selected ? "radio-button-on" : "radio-button-off"}
        size={19}
        color={selected ? c.primary : c.subtext}
      />
    </Pressable>
  );
});

const countryKeyExtractor = (item: ContentCountryOption) => item.code;

export function CountryStepList({
  query,
  onChangeQuery,
  countries,
  selectedCountry,
  onSelectCountry,
}: {
  query: string;
  onChangeQuery: (value: string) => void;
  countries: readonly ContentCountryOption[];
  selectedCountry: string;
  onSelectCountry: (code: string) => void;
}) {
  const c = useAppColors();
  const renderItem = useCallback(
    ({ item }: { item: ContentCountryOption }) => (
      <CountryOptionRow
        code={item.code}
        label={item.label}
        selected={item.code === selectedCountry}
        onSelect={onSelectCountry}
      />
    ),
    [onSelectCountry, selectedCountry]
  );

  return (
    <View style={s.countrySection}>
      <SearchHeaderField
        value={query}
        onChangeText={onChangeQuery}
        onClear={() => onChangeQuery("")}
        placeholder="Search country"
        accessibilityLabel="Search country"
        theme={c.darkMode ? "dark" : "light"}
        style={{ height: 44, backgroundColor: c.darkMode ? c.surfaceLight : c.surface, borderRadius: 18 }}
      />
      <FlatList
        data={countries}
        keyExtractor={countryKeyExtractor}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        initialNumToRender={18}
        maxToRenderPerBatch={14}
        windowSize={7}
        contentContainerStyle={s.countryListContent}
        ListEmptyComponent={
          <Text style={[s.note, { color: c.subtext, paddingVertical: 12 }]}>No matching country.</Text>
        }
      />
    </View>
  );
}

export function TasteReviewStep({
  includeCountry,
  selectedCountry,
  selectedCountryLabel,
  steps,
  groups,
  draft,
  signedIn,
  actionColor,
  onEditStep,
  onToggleEnabled,
}: {
  includeCountry: boolean;
  selectedCountry: string;
  selectedCountryLabel: string;
  steps: [string, Field[]][];
  groups: Record<Field, [string, string[]]>;
  draft: MusicTaste;
  signedIn: boolean;
  actionColor: string;
  onEditStep: (index: number) => void;
  onToggleEnabled: (enabled: boolean) => void;
}) {
  const c = useAppColors();
  const groupBg = c.darkMode ? "rgba(255,255,255,0.04)" : c.surface;
  const allFields = steps.flatMap((step) => step[1]);

  return (
    <View style={s.reviewWrap}>
      <View style={[s.reviewGroup, { backgroundColor: groupBg, borderColor: c.cardBorder }]}>
        {includeCountry && (
          <Pressable
            style={({ pressed }) => [s.reviewRow, { borderColor: c.cardBorder, opacity: pressed ? 0.65 : 1 }]}
            onPress={() => onEditStep(0)}
          >
            <CountryBadge code={selectedCountry} size={24} />
            <View style={s.fill}>
              <Text style={[s.reviewLabel, { color: c.text }]}>Country</Text>
              <Text numberOfLines={1} style={[s.reviewValue, { color: c.subtext }]}>{selectedCountryLabel}</Text>
            </View>
            <Ionicons name="chevron-forward" color={c.subtext} size={17} />
          </Pressable>
        )}
        {allFields.map((key, idx) => (
          <Pressable
            key={key}
            style={({ pressed }) => [
              s.reviewRow,
              idx === allFields.length - 1 && s.reviewRowLast,
              { borderColor: c.cardBorder, opacity: pressed ? 0.65 : 1 },
            ]}
            onPress={() => onEditStep(steps.findIndex((step) => step[1].includes(key)))}
          >
            <View style={s.fill}>
              <Text style={[s.reviewLabel, { color: c.text }]}>
                {groups[key][0] === "Choose one" ? "Discovery" : groups[key][0]}
              </Text>
              <Text
                numberOfLines={2}
                style={[s.reviewValue, { color: draft[key].length ? c.subtext : c.inactive }]}
              >
                {draft[key].join(" · ") || "Not set"}
              </Text>
            </View>
            <Ionicons name="chevron-forward" color={c.subtext} size={17} />
          </Pressable>
        ))}
      </View>

      <View style={[s.reviewGroup, { backgroundColor: groupBg, borderColor: c.cardBorder }]}>
        <View style={[s.reviewRow, s.reviewRowLast]}>
          <Text style={[s.fill, s.reviewLabel, { color: c.text }]}>Use my answers in Mav AI</Text>
          <Switch
            trackColor={{ true: c.primary }}
            ios_backgroundColor={c.cardBorder}
            thumbColor={draft.enabled ? actionColor : c.surface}
            value={draft.enabled}
            onValueChange={onToggleEnabled}
          />
        </View>
      </View>

      <Text style={[s.reviewNote, { color: c.subtext }]}>
        {signedIn ? "Synced to your account." : "Saved on this device."} You can update these anytime from Profile.
      </Text>
    </View>
  );
}

export function TasteFooter({
  error,
  review,
  media,
  selected,
  artwork,
  isCountryStep,
  selectedCountryLabel,
  index,
  mediaStartIndex,
  stepCount,
  editing,
  ready,
  hideSkip,
  busy,
  actionColor,
  reveal,
  onAdvance,
}: {
  error: string;
  review: boolean;
  media: boolean;
  selected: string[];
  artwork: Record<string, string>;
  isCountryStep: boolean;
  selectedCountryLabel: string;
  index: number;
  mediaStartIndex: number;
  stepCount: number;
  editing: boolean;
  ready: boolean;
  hideSkip: boolean;
  busy: boolean;
  actionColor: string;
  reveal: ComponentProps<typeof Animated.View>["entering"];
  onAdvance: () => void;
}) {
  const c = useAppColors();
  const label = review
    ? "Save"
    : editing
      ? "Done"
      : index === stepCount - 2
        ? "Review"
        : ready || hideSkip
          ? "Continue"
          : "Skip";

  return (
    <View style={s.footer}>
      {!!error && <Text accessibilityRole="alert" style={{ color: c.error }}>{error}</Text>}
      <View style={s.actions}>
        {!review && (
          <View style={s.summary}>
            {media && selected.length > 0 && (
              <View style={s.stack} accessible={false}>
                {selected.slice(-3).map((item) => (
                  <Animated.View
                    key={item}
                    entering={reveal}
                    style={[
                      s.preview,
                      {
                        borderColor: c.background,
                        borderRadius: index === mediaStartIndex ? 18 : 8,
                        backgroundColor: c.surfaceLight,
                      },
                    ]}
                  >
                    {artwork[item] ? (
                      <Image source={{ uri: artwork[item] }} contentFit="cover" style={StyleSheet.absoluteFill} />
                    ) : (
                      <Text style={{ color: c.text }}>{item.slice(0, 1).toUpperCase()}</Text>
                    )}
                  </Animated.View>
                ))}
              </View>
            )}
            <Text style={[s.counter, { color: c.subtext }]} accessibilityLiveRegion="polite">
              {isCountryStep
                ? selectedCountryLabel
                : media
                  ? selected.length ? `${selected.length} / 6` : "Pick up to 6"
                  : `Step ${index + 1} of ${stepCount}`}
            </Text>
          </View>
        )}
        <Pressable
          disabled={busy}
          accessibilityRole="button"
          onPress={onAdvance}
          style={({ pressed }) => [
            s.cta,
            review && s.ctaFull,
            { backgroundColor: ready ? c.primary : c.surfaceLight, opacity: pressed || busy ? 0.76 : 1 },
          ]}
        >
          {busy ? (
            <ActivityIndicator size="small" color={actionColor} />
          ) : (
            <>
              <Text style={[s.actionName, { color: ready ? actionColor : c.text }]}>{label}</Text>
              {!review && !editing && <Ionicons name="arrow-forward" size={17} color={ready ? actionColor : c.text} />}
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  countrySection: { flex: 1, paddingHorizontal: 16, paddingTop: 4, gap: 12 },
  countryListContent: { paddingBottom: 20 },
  countryRow: { flexDirection: "row", alignItems: "center", gap: 13, paddingVertical: 11 },
  countryName: { flex: 1, fontFamily: "Inter_600SemiBold", fontSize: 15 },
  note: { fontFamily: "Inter_400Regular", fontSize: 13, lineHeight: 20 },
  reviewWrap: { gap: 14, paddingTop: 4 },
  reviewGroup: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  reviewRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth },
  reviewRowLast: { borderBottomWidth: 0 },
  reviewLabel: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  reviewValue: { fontFamily: "Inter_400Regular", fontSize: 13.5, lineHeight: 19, marginTop: 2 },
  reviewNote: { fontFamily: "Inter_400Regular", fontSize: 12.5, lineHeight: 18, paddingHorizontal: 4 },
  footer: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  summary: { flex: 1, flexDirection: "row", gap: 10, alignItems: "center" },
  stack: { flexDirection: "row", paddingLeft: 10 },
  preview: { width: 34, height: 34, marginLeft: -10, borderWidth: 2, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", gap: 12, alignItems: "center", justifyContent: "space-between" },
  counter: { fontFamily: "Inter_500Medium", fontSize: 14, fontVariant: ["tabular-nums"], flexShrink: 1 },
  actionName: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  cta: { minHeight: 48, paddingHorizontal: 22, minWidth: 116, borderRadius: TASTE_BUTTON_RADIUS, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 9 },
  ctaFull: { flex: 1 },
});

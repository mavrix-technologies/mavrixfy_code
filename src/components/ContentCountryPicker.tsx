import { CountryBadge } from "@/components/CountryBadge";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import {
  CONTENT_COUNTRY_OPTIONS,
  getCountryDisplayName,
  normalizeContentCountryPreference,
  resolveEffectiveCountry,
  sortCountriesWithSelectedFirst,
} from "@/lib/countryPreferences";
import Ionicons from "@expo/vector-icons/Ionicons";
import { memo, useCallback, useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

interface ContentCountryPickerProps {
  value?: string;
  onChange: (countryCode: string) => void;
  title?: string;
  subtitle?: string;
}

interface CountryPickerRowProps {
  code: string;
  label: string;
  selected: boolean;
  onSelect: (code: string) => void;
}

const CountryPickerRow = memo(function CountryPickerRow({
  code,
  label,
  selected,
  onSelect,
}: CountryPickerRowProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const handlePress = useCallback(() => {
    onSelect(code);
  }, [code, onSelect]);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.optionRow,
        pressed && styles.optionPressed,
        selected && styles.optionSelected,
      ]}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <CountryBadge code={code} size={26} />
      <Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>
        {label}
      </Text>
      {selected ? (
        <Ionicons name="checkmark" size={20} color={Colors.primary} style={styles.check} />
      ) : null}
    </Pressable>
  );
});

const countryKeyExtractor = (item: (typeof CONTENT_COUNTRY_OPTIONS)[number]) => item.code;

export const ContentCountryPicker = memo(function ContentCountryPicker({
  value,
  onChange,
  title = "Content Region",
  subtitle = "Changes Home, recommendations, charts, playlists, and search",
}: ContentCountryPickerProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const preference = normalizeContentCountryPreference(value);
  const effectiveCode = resolveEffectiveCountry(preference);
  const displayLabel = getCountryDisplayName(effectiveCode);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sortCountriesWithSelectedFirst(CONTENT_COUNTRY_OPTIONS, effectiveCode);
    const matches = CONTENT_COUNTRY_OPTIONS.filter(
      (item) => item.label.toLowerCase().includes(q) || item.code.toLowerCase().includes(q)
    );
    return sortCountriesWithSelectedFirst(matches, effectiveCode);
  }, [effectiveCode, query]);

  const handleSelectCountry = useCallback(
    (code: string) => {
      setOpen(false);
      if (code !== effectiveCode) {
        onChange(code);
      }
    },
    [effectiveCode, onChange]
  );

  const renderCountryItem = useCallback(
    ({ item }: { item: (typeof CONTENT_COUNTRY_OPTIONS)[number] }) => (
      <CountryPickerRow
        code={item.code}
        label={item.label}
        selected={item.code === effectiveCode}
        onSelect={handleSelectCountry}
      />
    ),
    [effectiveCode, handleSelectCountry]
  );

  return (
    <View style={styles.wrapper}>
      <Pressable
        style={({ pressed }) => [styles.trigger, pressed && styles.triggerPressed]}
        onPress={() => {
          setQuery("");
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${displayLabel}`}
      >
        <Ionicons
          name="globe-outline"
          size={21}
          color={Colors.darkMode ? "rgba(255, 255, 255, 0.7)" : Colors.subtext}
          style={styles.icon}
        />
        <View style={styles.textCol}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        <View style={styles.valueWrap}>
          <CountryBadge code={effectiveCode} size={20} />
          <Text style={styles.valueText} numberOfLines={1}>
            {displayLabel}
          </Text>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={Colors.darkMode ? "rgba(255, 255, 255, 0.35)" : Colors.subtext}
          />
        </View>
      </Pressable>

      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setOpen(false)}
      >
        <SafeAreaView style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Content Region</Text>
            <Pressable
              onPress={() => setOpen(false)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close region picker"
            >
              <Ionicons name="close" size={24} color={Colors.text} />
            </Pressable>
          </View>

          <View style={styles.searchBox}>
            <Ionicons
              name="search-outline"
              size={18}
              color={Colors.darkMode ? "rgba(255, 255, 255, 0.5)" : Colors.subtext}
            />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Search country..."
              placeholderTextColor={Colors.darkMode ? "rgba(255, 255, 255, 0.4)" : Colors.subtext}
              autoCorrect={false}
              clearButtonMode="while-editing"
            />
          </View>

          <FlatList
            data={filtered}
            keyExtractor={countryKeyExtractor}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={16}
            maxToRenderPerBatch={12}
            windowSize={7}
            renderItem={renderCountryItem}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
});

const useStyles = createThemedStyles((Colors) =>
  StyleSheet.create({
    wrapper: {},
    trigger: {
      flexDirection: "row",
      alignItems: "center",
    },
    triggerPressed: {
      opacity: 0.75,
    },
    icon: {
      marginRight: 14,
    },
    textCol: {
      flex: 1,
      marginRight: 10,
    },
    title: {
      color: Colors.text,
      fontSize: 15.5,
      fontFamily: "Inter_600SemiBold",
    },
    subtitle: {
      color: Colors.darkMode ? "rgba(255, 255, 255, 0.45)" : Colors.subtext,
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      marginTop: 2,
      lineHeight: 16,
    },
    valueWrap: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      maxWidth: 165,
    },
    valueText: {
      color: Colors.darkMode ? "rgba(255, 255, 255, 0.85)" : Colors.text,
      fontSize: 13.5,
      fontFamily: "Inter_500Medium",
    },
    modalRoot: {
      flex: 1,
      backgroundColor: Colors.background,
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: Colors.darkMode ? "rgba(255,255,255,0.1)" : Colors.cardBorder,
    },
    modalTitle: {
      color: Colors.text,
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
    },
    searchBox: {
      flexDirection: "row",
      alignItems: "center",
      marginHorizontal: 16,
      marginVertical: 12,
      paddingHorizontal: 12,
      height: 42,
      borderRadius: 12,
      backgroundColor: Colors.darkMode ? "rgba(255,255,255,0.08)" : Colors.surfaceLight,
      gap: 8,
    },
    searchInput: {
      flex: 1,
      color: Colors.text,
      fontSize: 14.5,
      fontFamily: "Inter_400Regular",
    },
    optionRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: Colors.darkMode ? "rgba(255,255,255,0.06)" : Colors.cardBorder,
    },
    optionPressed: {
      backgroundColor: Colors.darkMode ? "rgba(255,255,255,0.05)" : Colors.surfaceLight,
    },
    optionSelected: {
      backgroundColor: Colors.darkMode ? "rgba(255,255,255,0.04)" : Colors.surfaceLight,
    },
    flag: {
      fontSize: 20,
      marginRight: 12,
    },
    optionLabel: {
      flex: 1,
      color: Colors.text,
      fontSize: 15,
      fontFamily: "Inter_500Medium",
    },
    optionLabelSelected: {
      fontFamily: "Inter_600SemiBold",
    },
    optionCode: {
      color: Colors.darkMode ? "rgba(255,255,255,0.45)" : Colors.subtext,
      fontSize: 12.5,
      fontFamily: "Inter_500Medium",
      marginRight: 8,
    },
    check: {
      marginLeft: 4,
    },
  })
);

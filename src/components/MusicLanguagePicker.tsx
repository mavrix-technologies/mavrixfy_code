import LiquidGlassChip from "@/components/LiquidGlassChip";
import { createThemedStyles } from "@/contexts/AppearanceContext";
import { MUSIC_LANGUAGE_OPTIONS, normalizeMusicLanguages } from "@/lib/musicLanguages";
import { memo, useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";

interface MusicLanguagePickerProps {
  selected: readonly string[];
  onChange: (next: string[]) => void;
  compact?: boolean;
  title?: string;
  subtitle?: string;
}

export const MusicLanguagePicker = memo(function MusicLanguagePicker({
  selected,
  onChange,
  compact = false,
  title = "Music Languages",
  subtitle = "Used for Search results, suggestions, and Home recommendations",
}: MusicLanguagePickerProps) {
  const styles = useStyles();
  const normalizedSelected = normalizeMusicLanguages(selected);

  const handleToggle = useCallback(
    (id: string) => {
      const exists = normalizedSelected.includes(id as (typeof normalizedSelected)[number]);
      if (exists) {
        if (normalizedSelected.length <= 1) return;
        onChange(normalizedSelected.filter((item) => item !== id));
      } else {
        onChange([...normalizedSelected, id]);
      }
    },
    [normalizedSelected, onChange]
  );

  return (
    <View style={styles.wrapper} accessibilityLabel={title}>
      <Text style={[styles.title, compact && styles.titleCompact]}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

      <View style={styles.chipGrid}>
        {MUSIC_LANGUAGE_OPTIONS.map((option) => {
          const checked = normalizedSelected.includes(option.id);
          return (
            <LiquidGlassChip
              key={option.id}
              label={option.label}
              leadingIcon={checked ? "checkmark" : undefined}
              active={checked}
              accessibilityLabel={`${option.label} language`}
              onPress={() => handleToggle(option.id)}
            />
          );
        })}
      </View>
    </View>
  );
});

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  title: {
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  titleCompact: {
    fontSize: 14,
  },
  subtitle: {
    color: Colors.darkMode ? "rgba(255, 255, 255, 0.55)" : Colors.subtext,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 16,
  },
  chipGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
}));

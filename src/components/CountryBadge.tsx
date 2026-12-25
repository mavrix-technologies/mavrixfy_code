import { useAppColors } from "@/contexts/AppearanceContext";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { memo, useState } from "react";
import { StyleSheet, View } from "react-native";

interface CountryBadgeProps {
  code?: string;
  size?: number;
}

/**
 * Uniform circular ISO country badge using cached high-DPI flags, with a
 * clean vector globe icon for Worldwide ("ZZ") or offline fallback.
 */
export const CountryBadge = memo(function CountryBadge({
  code,
  size = 26,
}: CountryBadgeProps) {
  const Colors = useAppColors();
  const [failed, setFailed] = useState(false);
  const normalized = String(code ?? "").trim().toUpperCase();
  const isIsoCountry = /^[A-Z]{2}$/.test(normalized) && normalized !== "ZZ";
  const radius = size / 2;

  if (!isIsoCountry || failed) {
    return (
      <View
        style={[
          styles.fallback,
          {
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: Colors.darkMode ? "rgba(255,255,255,0.08)" : Colors.surfaceLight,
            borderColor: Colors.darkMode ? "rgba(255,255,255,0.12)" : Colors.cardBorder,
          },
        ]}
      >
        <Ionicons
          name="globe-outline"
          size={Math.round(size * 0.6)}
          color={Colors.darkMode ? "rgba(255,255,255,0.75)" : Colors.subtext}
        />
      </View>
    );
  }

  return (
    <Image
      source={{ uri: `https://flagcdn.com/w80/${normalized.toLowerCase()}.png` }}
      style={[
        styles.flag,
        {
          width: size,
          height: size,
          borderRadius: radius,
          borderColor: Colors.darkMode ? "rgba(255,255,255,0.14)" : Colors.cardBorder,
        },
      ]}
      contentFit="cover"
      cachePolicy="memory-disk"
      recyclingKey={`flag-${normalized}`}
      transition={120}
      onError={() => setFailed(true)}
    />
  );
});

const styles = StyleSheet.create({
  flag: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  fallback: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
  },
});

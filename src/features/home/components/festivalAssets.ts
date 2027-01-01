import type { ImageSource } from "expo-image";

const WINTER_NEW_YEAR_DARK = require("../../../../assets/festival/winter-newyear-dark.webp") as ImageSource;

export function getBundledFestivalHeroSource(
  preset?: string | null,
  _isDark = true,
): ImageSource | null {
  if (!preset) return null;
  const normalized = preset.trim().toLowerCase();
  if (
    normalized === "winter_newyear" ||
    normalized === "winter" ||
    normalized === "new_year"
  ) {
    return WINTER_NEW_YEAR_DARK;
  }
  return null;
}

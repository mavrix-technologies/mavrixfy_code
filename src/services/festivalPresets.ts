export type FestivalPresetId = "winter_newyear" | "winter" | "new_year";
export type FestivalDecorationKind = "none" | "snow" | "winter_newyear";

export interface FestivalModePalette {
  headerTop: string;
  headerMid: string;
  titleColor: string;
  iconColor: string;
  accent: string;
  secondaryAccent: string;
  activePillBg: string;
  activePillText: string;
  activeNavColor: string;
  progressStart: string;
  progressEnd: string;
}

export interface FestivalPreset {
  id: FestivalPresetId;
  mainTitle: string;
  subTitle: string;
  badgeText: string;
  targetQuery: string;
  decoration: FestivalDecorationKind;
  themeAccentColor: string;
  countdownTarget?: string;
  dark: FestivalModePalette;
  light: FestivalModePalette;
}

export const FESTIVAL_PRESETS: Record<FestivalPresetId, FestivalPreset> = {
  winter_newyear: {
    id: "winter_newyear",
    mainTitle: "Winter & New Year 2027",
    subTitle: "Cozy nights, frosty vibes & countdown anthems",
    badgeText: "WINTER EDITION",
    targetQuery: "New Year 2027 party songs",
    decoration: "winter_newyear",
    themeAccentColor: "#0F2A44",
    countdownTarget: "2027-01-01T00:00:00+05:30",
    dark: {
      headerTop: "#0D1F35",
      headerMid: "#132D49",
      titleColor: "#F5FAFF",
      iconColor: "#E5F2FF",
      accent: "#7CC8FF",
      secondaryAccent: "#FFD580",
      activePillBg: "#E6F4FF",
      activePillText: "#0B192B",
      activeNavColor: "#7CC8FF",
      progressStart: "#7CC8FF",
      progressEnd: "#FFD580",
    },
    light: {
      headerTop: "#DCEEFF",
      headerMid: "#EEF6FF",
      titleColor: "#102840",
      iconColor: "#1A3A5A",
      accent: "#1C6AB3",
      secondaryAccent: "#B7791F",
      activePillBg: "#102840",
      activePillText: "#FFFFFF",
      activeNavColor: "#1C6AB3",
      progressStart: "#1C6AB3",
      progressEnd: "#D69E2E",
    },
  },
  winter: {
    id: "winter",
    mainTitle: "Winter Chill",
    subTitle: "Warm acoustic & snowy evening mixes",
    badgeText: "WINTER EDITION",
    targetQuery: "Winter chill songs",
    decoration: "snow",
    themeAccentColor: "#12324A",
    dark: {
      headerTop: "#0E2438",
      headerMid: "#163652",
      titleColor: "#F2F8FF",
      iconColor: "#E0EFFD",
      accent: "#8ED0FF",
      secondaryAccent: "#BFE4FF",
      activePillBg: "#E8F4FF",
      activePillText: "#0C2133",
      activeNavColor: "#8ED0FF",
      progressStart: "#8ED0FF",
      progressEnd: "#D8EEFF",
    },
    light: {
      headerTop: "#E3F1FC",
      headerMid: "#F2F8FD",
      titleColor: "#102B42",
      iconColor: "#1C3F5E",
      accent: "#216EA8",
      secondaryAccent: "#5695C7",
      activePillBg: "#102B42",
      activePillText: "#FFFFFF",
      activeNavColor: "#216EA8",
      progressStart: "#216EA8",
      progressEnd: "#5695C7",
    },
  },
  new_year: {
    id: "new_year",
    mainTitle: "New Year 2027",
    subTitle: "Countdown anthems & midnight hits",
    badgeText: "HAPPY NEW YEAR 2027",
    targetQuery: "New Year 2027 party songs",
    decoration: "winter_newyear",
    themeAccentColor: "#231942",
    countdownTarget: "2027-01-01T00:00:00+05:30",
    dark: {
      headerTop: "#1B1536",
      headerMid: "#2A1F4E",
      titleColor: "#FFF9EB",
      iconColor: "#FFEFC4",
      accent: "#FFD166",
      secondaryAccent: "#A8C7FF",
      activePillBg: "#FFD166",
      activePillText: "#1B1536",
      activeNavColor: "#FFD166",
      progressStart: "#FFD166",
      progressEnd: "#A8C7FF",
    },
    light: {
      headerTop: "#F6EEDB",
      headerMid: "#FCF8EE",
      titleColor: "#24193D",
      iconColor: "#332554",
      accent: "#9C6500",
      secondaryAccent: "#3B5998",
      activePillBg: "#24193D",
      activePillText: "#FFFFFF",
      activeNavColor: "#9C6500",
      progressStart: "#9C6500",
      progressEnd: "#3B5998",
    },
  },
};

export function getFestivalPreset(raw?: string | null): FestivalPreset | null {
  if (!raw || typeof raw !== "string") return null;
  const normalized = raw.trim().toLowerCase().replace(/[\s\-_]+/g, " ");
  if (!normalized) return null;
  if (normalized === "winter newyear" || (normalized.includes("winter") && (normalized.includes("nye") || normalized.includes("new year")))) {
    return FESTIVAL_PRESETS.winter_newyear;
  }
  if (normalized.includes("winter") || normalized.includes("christmas") || normalized.includes("xmas")) {
    return FESTIVAL_PRESETS.winter;
  }
  if (normalized === "new year" || normalized.includes("nye") || normalized.includes("new year")) {
    return FESTIVAL_PRESETS.new_year;
  }
  return null;
}

export function resolveFestivalModePalette(
  presetId?: string | null,
  darkMode = true,
  _customAccent?: string,
): FestivalModePalette | null {
  const preset = getFestivalPreset(presetId);
  if (!preset) return null;
  return darkMode ? preset.dark : preset.light;
}

export function isWithinFestivalWindow(
  startAt?: string | null,
  endAt?: string | null,
  nowMs = Date.now(),
): boolean {
  if (startAt) {
    const startMs = Date.parse(startAt);
    if (Number.isFinite(startMs) && nowMs < startMs) return false;
  }
  if (endAt) {
    const endMs = Date.parse(endAt);
    if (Number.isFinite(endMs) && nowMs > endMs) return false;
  }
  return true;
}

export function formatFestivalBadgeText(
  fallback: string,
  countdownTarget?: string | null,
  nowMs = Date.now(),
): string {
  if (!countdownTarget) return fallback;
  const targetMs = Date.parse(countdownTarget);
  if (!Number.isFinite(targetMs)) return fallback;
  const diffMs = targetMs - nowMs;
  const dayMs = 24 * 60 * 60 * 1000;
  if (diffMs > 0) {
    const daysLeft = Math.ceil(diffMs / dayMs);
    if (daysLeft <= 1) return "NEW YEAR • TONIGHT";
    return `NEW YEAR • ${daysLeft}D LEFT`;
  }
  const daysSince = Math.floor(-diffMs / dayMs);
  if (daysSince <= 7) return "HAPPY NEW YEAR 2027";
  return "WINTER EDITION";
}

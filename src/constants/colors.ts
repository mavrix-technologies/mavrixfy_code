const themeAccent = "#066747";
const themeBg = "#FAFBFA";
const themeSurface = "#FFFFFF";
const themeSurfaceLight = "#EFF3F0";
const themeText = "#17211C";
const themeSubtext = "#4C5B53";

const lightColors = {
  darkMode: false,
  light: {
    text: themeText,
    background: themeBg,
    tint: themeAccent,
    tabIconDefault: themeSubtext,
    tabIconSelected: themeText,
  },
  primary: themeAccent,
  primaryFill: "#26E19A",
  primarySoft: "#E0F4EA",
  onPrimaryFill: "#06241A",
  primaryGlow: "transparent",
  background: themeBg,
  backgroundGradientStart: themeBg,
  backgroundGradientEnd: themeBg,
  surface: themeSurface,
  surfaceLight: themeSurfaceLight,
  cardBorder: "#DDE5DF",
  cardBorderStrong: "#C6D2CA",
  controlBorder: "#7A8980",
  surfaceGlass: "rgba(23, 33, 28, 0.05)",
  surfaceOverlay: "rgba(250, 251, 250, 0.96)",
  text: themeText,
  subtext: themeSubtext,
  inactive: "#59685F",
  black: "#000000",
  error: "#B42332",
  errorFill: "#B42332",
  errorSurface: "#FCEBED",
  onMedia: "#FFFFFF",
  gradientDark: [themeBg, themeSurface, themeSurfaceLight],
  gradientGreen: ["#26E19A", "#00B87B", "#26E19A"],
  shadow: {
    color: "#000000",
    offset: { width: 0, height: 4 },
    opacity: 0.12,
    radius: 8,
  },
};

export type AppColors = typeof lightColors;
export type AppearancePreference = "light" | "dark" | "system";
export type AppColorScheme = Exclude<AppearancePreference, "system">;

const darkColors: AppColors = {
  ...lightColors,
  darkMode: true,
  light: {
    text: "#FFFFFF",
    background: "#121212",
    tint: "#26E19A",
    tabIconDefault: "#A7A7A7",
    tabIconSelected: "#FFFFFF",
  },
  primary: "#26E19A",
  primarySoft: "#203C31",
  background: "#121212",
  backgroundGradientStart: "#121212",
  backgroundGradientEnd: "#121212",
  surface: "#181818",
  surfaceLight: "#242424",
  cardBorder: "rgba(255, 255, 255, 0.08)",
  cardBorderStrong: "rgba(255, 255, 255, 0.14)",
  controlBorder: "#829287",
  surfaceGlass: "rgba(255, 255, 255, 0.05)",
  surfaceOverlay: "rgba(18, 18, 18, 0.90)",
  text: "#FFFFFF",
  subtext: "#A7A7A7",
  inactive: "#6B7280",
  error: "#FF6B6B",
  errorSurface: "#48252B",
  gradientDark: ["#121212", "#181818", "#242424"],
  shadow: { ...lightColors.shadow, opacity: 0.3 },
};

export function normalizeAppearancePreference(value: unknown): AppearancePreference {
  return value === "dark" || value === "system" ? value : "light";
}

export function resolveColorScheme(
  preference: AppearancePreference,
  systemScheme: AppColorScheme | null | undefined,
): AppColorScheme {
  return preference === "system" ? systemScheme ?? "light" : preference;
}

export function getAppColors(scheme: AppColorScheme): AppColors {
  return scheme === "dark" ? darkColors : lightColors;
}

export default lightColors;

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let h = 0;

  if (delta !== 0) {
    if (max === rn) h = ((gn - bn) / delta) % 6;
    else if (max === gn) h = (bn - rn) / delta + 2;
    else h = (rn - gn) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  return { h, s, l };
}

export function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rn = 0;
  let gn = 0;
  let bn = 0;

  if (h >= 0 && h < 60) {
    rn = c; gn = x; bn = 0;
  } else if (h < 120) {
    rn = x; gn = c; bn = 0;
  } else if (h < 180) {
    rn = 0; gn = c; bn = x;
  } else if (h < 240) {
    rn = 0; gn = x; bn = c;
  } else if (h < 300) {
    rn = x; gn = 0; bn = c;
  } else {
    rn = c; gn = 0; bn = x;
  }

  return {
    r: (rn + m) * 255,
    g: (gn + m) * 255,
    b: (bn + m) * 255,
  };
}

export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const color = value.trim();
  if (!color) return null;

  if (/^[0-9a-fA-F]{6}$/.test(color)) {
    return `#${color.toUpperCase()}`;
  }

  if (/^[0-9a-fA-F]{3}$/.test(color)) {
    return `#${color[0]}${color[0]}${color[1]}${color[1]}${color[2]}${color[2]}`.toUpperCase();
  }

  const shortHexMatch = color.match(/^#([0-9a-fA-F]{3})$/);
  if (shortHexMatch) {
    const shortHex = shortHexMatch[1];
    return `#${shortHex[0]}${shortHex[0]}${shortHex[1]}${shortHex[1]}${shortHex[2]}${shortHex[2]}`.toUpperCase();
  }

  const fullHexMatch = color.match(/^#([0-9a-fA-F]{6})$/);
  if (fullHexMatch) {
    return `#${fullHexMatch[1].toUpperCase()}`;
  }

  const rgbaHexMatch = color.match(/^#([0-9a-fA-F]{8})$/);
  if (rgbaHexMatch) {
    return `#${rgbaHexMatch[1].slice(0, 6).toUpperCase()}`;
  }

  const rgbMatch = color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (rgbMatch) {
    const r = clamp(Number(rgbMatch[1]), 0, 255);
    const g = clamp(Number(rgbMatch[2]), 0, 255);
    const b = clamp(Number(rgbMatch[3]), 0, 255);
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  return null;
}



export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function toHex(channel: number): string {
  return clamp(Math.round(channel), 0, 255).toString(16).padStart(2, "0").toUpperCase();
}

export function colorWithAlpha(hex: string, alpha: number, fallback = "rgba(255,255,255,1)"): string {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return fallback;
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${clamp(alpha, 0, 1)})`;
}

export function blendHexColors(base: string, tint: string | undefined, amount: number): string {
  const background = normalizeHexColor(base);
  const foreground = normalizeHexColor(tint);
  if (!background || !foreground) return base;

  const weight = clamp(amount, 0, 1);
  const mixChannel = (offset: number) =>
    parseInt(background.slice(offset, offset + 2), 16) * (1 - weight)
    + parseInt(foreground.slice(offset, offset + 2), 16) * weight;

  return rgbToHex(mixChannel(1), mixChannel(3), mixChannel(5));
}

export function getContrastRatio(foreground: string | undefined, background: string): number {
  const foregroundHex = normalizeHexColor(foreground);
  const backgroundHex = normalizeHexColor(background);
  if (!foregroundHex || !backgroundHex) return 1;

  const luminance = (hex: string) => {
    const channel = (offset: number) => {
      const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    return channel(1) * 0.2126 + channel(3) * 0.7152 + channel(5) * 0.0722;
  };
  const foregroundLight = luminance(foregroundHex);
  const backgroundLight = luminance(backgroundHex);
  return (Math.max(foregroundLight, backgroundLight) + 0.05)
    / (Math.min(foregroundLight, backgroundLight) + 0.05);
}

export interface ChillLightAmbientOptions {
  /** Blend ratio of the normalized chill tint into baseBackground (0..1). */
  chromaMix?: number;
  /** Target saturation bounds for colorful tints before mixing (0..1). */
  minSaturation?: number;
  maxSaturation?: number;
  /** Minimum chromatic base lightness before mixing with baseBackground (0..1). */
  tintLightness?: number;
  /** Cool atmospheric fallback hex when artwork is monochrome/desaturated. */
  neutralTint?: string;
}

const DEFAULT_CHILL_NEUTRAL_TINT = "#7FA9D0";

function parseNormalizedHexRgb(
  value: string | null | undefined
): { r: number; g: number; b: number; hex: string } | null {
  const hex = normalizeHexColor(value);
  if (!hex) return null;
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return null;
  }
  return { r, g, b, hex };
}

/**
 * Picks the richest chromatic hex candidate for ambient surfaces so dark or
 * near-black dominant tones do not wash light-mode UI out into muddy gray.
 */
export function pickChromaticAmbientTint(
  candidates: readonly (string | null | undefined)[],
  fallback = DEFAULT_CHILL_NEUTRAL_TINT
): string {
  let firstValid: string | null = null;
  let bestCandidate: string | null = null;
  let bestScore = -1;

  for (const candidate of candidates) {
    const parsed = parseNormalizedHexRgb(candidate);
    if (!parsed) continue;
    if (!firstValid) firstValid = parsed.hex;

    const { s, l } = rgbToHsl(parsed.r, parsed.g, parsed.b);
    const lWeight = l >= 0.18 && l <= 0.86 ? 1 : 0.4;
    const score = s * lWeight;
    if (s >= 0.16 && score > bestScore) {
      bestScore = score;
      bestCandidate = parsed.hex;
    }
  }

  return bestCandidate ?? firstValid ?? fallback;
}

/**
 * Normalizes any artwork color (including very dark or monochrome covers) into
 * an airy, chill pastel tint anchored over a light surface background.
 */
export function createChillLightAmbientColor(
  tint: string | undefined,
  baseBackground: string,
  options: ChillLightAmbientOptions = {}
): string {
  const {
    chromaMix = 0.24,
    minSaturation = 0.34,
    maxSaturation = 0.68,
    tintLightness = 0.56,
    neutralTint = DEFAULT_CHILL_NEUTRAL_TINT,
  } = options;

  const resolvedBase = normalizeHexColor(baseBackground) ?? "#FAFBFA";
  const parsedTint = parseNormalizedHexRgb(tint);
  if (!parsedTint) {
    return blendHexColors(resolvedBase, neutralTint, clamp(chromaMix, 0, 1));
  }

  const hsl = rgbToHsl(parsedTint.r, parsedTint.g, parsedTint.b);
  let targetHex: string;

  if (hsl.s < 0.1) {
    // Grayscale / dark B&W covers get a calm, chill cool-sky mist instead of flat gray.
    targetHex = neutralTint;
  } else {
    const normalizedS = clamp(hsl.s, minSaturation, maxSaturation);
    const normalizedL = clamp(hsl.l, tintLightness, 0.72);
    const liftedRgb = hslToRgb(hsl.h, normalizedS, normalizedL);
    targetHex = rgbToHex(liftedRgb.r, liftedRgb.g, liftedRgb.b);
  }

  return blendHexColors(resolvedBase, targetHex, clamp(chromaMix, 0, 1));
}

export interface LightAmbientPaletteInput {
  rawDominant?: string | null;
  rawVibrant?: string | null;
  accent?: string | null;
  secondaryAccent?: string | null;
}

export interface LightAmbientPalette {
  primaryTint: string;
  secondaryTint: string;
  surfaceTint: string;
  screenTint: string;
  borderTint: string;
  accentColor: string;
}

/**
 * Ensures an accent color maintains readable UI contrast (at least 3.6:1)
 * over an airy light-mode ambient background.
 */
export function toReadableLightAccent(
  tint: string | undefined,
  lightSurface: string,
  fallback = "#066747"
): string {
  const parsed = parseNormalizedHexRgb(tint);
  if (!parsed) return fallback;

  const { h, s, l } = rgbToHsl(parsed.r, parsed.g, parsed.b);

  // Neutral / grayscale covers fall back to crisp brand accent on light surfaces.
  if (s < 0.14) return fallback;

  const targetS = clamp(s, 0.45, 0.85);
  let targetL = clamp(l, 0.24, 0.42);
  let candidateRgb = hslToRgb(h, targetS, targetL);
  let candidateHex = rgbToHex(candidateRgb.r, candidateRgb.g, candidateRgb.b);

  while (getContrastRatio(candidateHex, lightSurface) < 3.6 && targetL > 0.16) {
    targetL = Math.max(0.16, targetL - 0.04);
    candidateRgb = hslToRgb(h, targetS, targetL);
    candidateHex = rgbToHex(candidateRgb.r, candidateRgb.g, candidateRgb.b);
  }

  return candidateHex || parsed.hex;
}

/**
 * Shared light-mode ambient palette resolver used across Home, Player, Mini Players,
 * Playlists, and Artist screens so surfaces stay chill, colorful, and harmonious.
 */
export function resolveLightAmbientPalette(
  palette: LightAmbientPaletteInput,
  baseBackground = "#FAFBFA",
  baseSurface = "#FFFFFF"
): LightAmbientPalette {
  const primaryTint = pickChromaticAmbientTint([
    palette.rawVibrant,
    palette.accent,
    palette.rawDominant,
    palette.secondaryAccent,
  ]);
  const secondaryTint = pickChromaticAmbientTint(
    [
      palette.secondaryAccent,
      palette.rawDominant,
      palette.rawVibrant,
      palette.accent,
    ],
    primaryTint
  );

  const surfaceTint = createChillLightAmbientColor(primaryTint, baseSurface, {
    chromaMix: 0.24,
    tintLightness: 0.56,
  });
  const screenTint = createChillLightAmbientColor(primaryTint, baseBackground, {
    chromaMix: 0.25,
    tintLightness: 0.54,
  });
  const borderTint = createChillLightAmbientColor(primaryTint, baseSurface, {
    chromaMix: 0.36,
    tintLightness: 0.48,
    minSaturation: 0.25,
    maxSaturation: 0.55,
  });
  const accentColor = toReadableLightAccent(primaryTint, surfaceTint);

  return {
    primaryTint,
    secondaryTint,
    surfaceTint,
    screenTint,
    borderTint,
    accentColor,
  };
}

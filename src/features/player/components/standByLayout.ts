import {
  blendHexColors,
  colorWithAlpha,
  getContrastRatio,
  hslToRgb,
  normalizeHexColor,
  rgbToHex,
  rgbToHsl,
} from "@/lib/colorMath";

type Insets = { top: number; right: number; bottom: number; left: number };
export const STANDBY_MIN_CONTROLS_WIDTH = 248;
export const STANDBY_CONTROL_SIZE = 48;

/** Compute left full-bleed artwork width and isotropic ambient backdrop style. */
export function getStandByBackdropGeometry(width: number, height: number) {
  const isLandscape = width > height && width > 0 && height > 0;
  const artworkBleedWidth = isLandscape
    ? Math.min(width, Math.max(height, Math.round(width * 0.54)))
    : Math.max(0, width);
  const backdropImageStyle = isLandscape
    ? {
        position: "absolute" as const,
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        opacity: 0.45,
        transform: [{ scale: 1.24 }],
      }
    : undefined;

  return { isLandscape, artworkBleedWidth, backdropImageStyle };
}

/** Derive contrast-safe frosted glass gradient colors for any artwork palette (including white/bright covers). */
export function getStandByBackdropPalette(backgroundColor?: string, ambientColor?: string) {
  const safeBase = normalizeHexColor(backgroundColor) ?? "#243B55";
  const rawDom = normalizeHexColor(ambientColor);
  const isLightCover = rawDom ? getContrastRatio("#FFFFFF", rawDom) < 3.6 : false;

  let panelHex = rawDom ? blendHexColors(rawDom, safeBase, 0.34) : safeBase;
  if (getContrastRatio("#FFFFFF", panelHex) < 5.2) {
    const normalized = normalizeHexColor(panelHex) ?? "#243B55";
    const r = parseInt(normalized.slice(1, 3), 16);
    const g = parseInt(normalized.slice(3, 5), 16);
    const b = parseInt(normalized.slice(5, 7), 16);
    const { h, s, l } = rgbToHsl(r, g, b);
    const capped = hslToRgb(h, Math.min(s, 0.56), Math.min(l, 0.26));
    panelHex = rgbToHex(capped.r, capped.g, capped.b);
    if (getContrastRatio("#FFFFFF", panelHex) < 5.2) {
      panelHex = blendHexColors(panelHex, "#12161D", 0.56);
    }
  }

  const deepHex = blendHexColors(panelHex, "#0D1117", 0.24);
  const bridgeColors = isLightCover
    ? [
        colorWithAlpha(panelHex, 0.16),
        colorWithAlpha(panelHex, 0.80),
        colorWithAlpha(panelHex, 0.94),
        colorWithAlpha(deepHex, 0.97),
      ] as const
    : [
        colorWithAlpha(panelHex, 0.10),
        colorWithAlpha(panelHex, 0.72),
        colorWithAlpha(panelHex, 0.90),
        colorWithAlpha(deepHex, 0.95),
      ] as const;

  return { isLightCover, safeBase, panelHex, deepHex, bridgeColors };
}

/** Derive a non-black crimson studio backdrop palette for seamless left-to-right Red appearance. */
export function getStandByCrimsonBackdropPalette() {
  const safeBase = "#2B080E";
  const panelHex = "#440C15";
  const deepHex = "#1F0509";
  const bridgeColors = [
    colorWithAlpha("#520C16", 0.14),
    colorWithAlpha("#420A12", 0.66),
    colorWithAlpha("#30070D", 0.86),
    colorWithAlpha("#1E0509", 0.92),
  ] as const;
  const glazeColors = [
    "rgba(180, 22, 42, 0.14)",
    "rgba(92, 10, 22, 0.08)",
  ] as const;

  return { safeBase, panelHex, deepHex, bridgeColors, glazeColors };
}

/** Fit square artwork beside controls without reserving unused artwork space. */
export function getStandByLayout(width: number, height: number, fontScale: number, insets: Insets) {
  const edgeGap = height < 360 ? 12 : 16;
  const paddingLeft = Math.max(insets.left, insets.right) + edgeGap;
  const paddingRight = paddingLeft;
  const paddingTop = insets.top + edgeGap;
  const paddingBottom = insets.bottom + edgeGap;
  const contentWidth = Math.max(0, width - paddingLeft - paddingRight);
  const contentHeight = Math.max(0, height - paddingTop - paddingBottom);
  const columnGap = contentWidth < 600 ? 16 : 24;
  const artworkSize = Math.max(0, Math.min(contentHeight, (contentWidth - columnGap) / 2));
  const showArtwork = width > height && artworkSize >= 150 && contentWidth - artworkSize - columnGap >= STANDBY_MIN_CONTROLS_WIDTH;

  return {
    paddingLeft,
    paddingRight,
    paddingTop,
    paddingBottom,
    contentWidth,
    contentHeight,
    controlsWidth: showArtwork ? contentWidth - artworkSize - columnGap : contentWidth,
    compact: contentHeight < 380 || fontScale > 1.4,
    showArtwork,
    artworkColumnWidth: showArtwork ? artworkSize : 0,
    artworkSize: showArtwork ? artworkSize : 0,
    gap: showArtwork ? columnGap : 0,
  };
}

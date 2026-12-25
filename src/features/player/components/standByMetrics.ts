type ScreenInsets = { left: number; right: number; top?: number; bottom?: number };

/** Geometry for an undistorted cover and a bounded, one-pixel clamp fallback. */
export function getStandByArtworkScene(width: number, height: number, ratio: number) {
  if (!(width > 0 && height > 0)) return { imageWidth: 0, extensionWidth: 0 };
  const imageWidth = height * (Number.isFinite(ratio) && ratio > 0 ? ratio : 1);
  return { imageWidth, extensionWidth: Math.max(0, width - imageWidth) };
}

/** Background uses the whole native window; these insets protect controls only. */
export function getStandByMetrics(width: number, height: number, insets: ScreenInsets, fontScale = 1) {
  const landscape = width > height;
  const right = Math.max(20, insets.right + 12);
  const controlTop = Math.max(14, (insets.top ?? 0) + 12);
  const left = landscape
    ? Math.max(insets.left + 16, Math.min(Math.round(width * 0.49), width - right - 248))
    : insets.left + 20;
  const topPad = Math.max(24, (insets.top ?? 0) + 18);
  const bottomPad = Math.max(24, (insets.bottom ?? 0) + 16);
  const leftColumnWidth = landscape ? Math.max(0, left - insets.left - 24) : 0;
  const availableArtHeight = Math.max(0, height - topPad - bottomPad);
  const cardSize = landscape
    ? Math.round(Math.max(120, Math.min(availableArtHeight * 0.88, leftColumnWidth * 0.9, 420)))
    : Math.round(Math.max(140, Math.min(width * 0.68, height * 0.42, 340)));
  const cardLeft = landscape
    ? Math.round(insets.left + Math.max(16, (left - insets.left - cardSize) / 2))
    : Math.round((width - cardSize) / 2);
  const cardTop = Math.round((height - cardSize) / 2);
  return {
    left,
    right,
    controlTop,
    landscape,
    artworkSize: Math.min(width, height),
    cardSize,
    cardLeft,
    cardTop,
    compact: height < 360 || fontScale > 1.3,
    width: Math.max(0, width - left - right),
    height,
  };
}

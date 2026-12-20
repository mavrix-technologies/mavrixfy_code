type ScreenInsets = { left: number; right: number };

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
  const left = landscape
    ? Math.max(insets.left + 16, Math.min(Math.round(width * 0.49), width - right - 248))
    : insets.left + 20;
  return { left, right, artworkSize: Math.min(width, height), compact: height < 360 || fontScale > 1.3,
    width: Math.max(0, width - left - right), height };
}

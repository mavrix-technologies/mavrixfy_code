type ScreenInsets = { left: number; right: number };

/** Stretch only the adjoining edge band, so the background never repeats the subject. */
export function getStandByArtworkScene(width: number, height: number, ratio: number) {
  if (!(width > 0 && height > 0)) return { imageWidth: 0, fadeWidth: 0, backgroundWidth: 0, backgroundLeft: 0 };
  const imageWidth = height * ratio;
  const fadeWidth = Math.min(imageWidth, width * 0.56);
  const edgeEnd = Math.min(1, Math.max(0.2, fadeWidth / imageWidth));
  const edgeBand = Math.min(0.18, edgeEnd * 0.4);
  const backgroundWidth = (width - fadeWidth * 0.78) / edgeBand;
  return { imageWidth, fadeWidth, backgroundWidth, backgroundLeft: width - edgeEnd * backgroundWidth };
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

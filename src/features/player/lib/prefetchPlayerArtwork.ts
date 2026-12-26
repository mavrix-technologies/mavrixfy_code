import { Image } from "expo-image";
import { PixelRatio } from "react-native";
import { artworkCandidates, artworkPixelSize } from "@/services/youtube/YouTubeArtwork";
import { getPlayerArtworkSize } from "../hooks/usePlayerLayoutMetrics";

const MAX_WARMED_ARTWORK = 60;
const warmed = new Set<string>();

/**
 * Warm the carousel's full-size request while the mini player's cached source
 * is available for the zoom.
 */
export function prefetchPlayerArtwork(coverUrl: string | undefined, viewport: { width: number; height: number }) {
  const uri = coverUrl?.trim();
  if (!uri || viewport.width <= 0 || viewport.height <= 0) return;
  const size = getPlayerArtworkSize(viewport.width, viewport.height);
  const url = artworkCandidates(uri, artworkPixelSize(size, PixelRatio.get()))[0];
  if (!url || warmed.has(url)) return;
  if (warmed.size >= MAX_WARMED_ARTWORK) {
    const oldest = warmed.values().next().value;
    if (oldest) warmed.delete(oldest);
  }
  warmed.add(url);
  Image.prefetch(url, "memory-disk").then(ok => { if (!ok) warmed.delete(url); }, () => warmed.delete(url));
}

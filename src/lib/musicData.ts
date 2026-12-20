import { mapFilter,sortedCopy } from "@/lib/arrayUtils";
import { toDurationSeconds } from "@/utils/timeFormatters";
import type { PlaybackStreamMetadata } from "@/services/audio/audioTimeline";
import { saavnArtworkUrl } from "@/services/youtube/YouTubeArtwork";
import { audioFileExtension, isManifestOrDocument } from "./audioFormats";
export interface Song extends PlaybackStreamMetadata {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  coverUrl: string;
  genre: string;
  mood?: string | string[];
  audioUrl: string;
  year?: string;
  language?: string;
  popularity?: number;
  source?: "jiosaavn" | "gaana" | "local" | "youtube" | "spotify";
  playCount?: number;
  videoId?: string;
  youtubeVideoId?: string;
  youtubePublisher?: string;
  youtubeNativeAudio?: boolean;
  youtubeAudioExpiresAt?: number;
  artistRefs?: { id: string; name: string }[];
  downloadUrl?: unknown;
  /** Original Firestore like document identities retained after explicit playback migration. */
  likedSongDocumentIds?: string[];
  /** Durable catalog link, never a signed audio stream URL. */
  catalogUrl?: string;
  /** Permanent YouTube Music watch URL; audioUrl remains the legacy provider URL. */
  youtubeUrl?: string;
}

export interface JioSaavnImage {
  quality: string;
  url: string;
}

export interface JioSaavnSong {
  id: string;
  name: string;
  type: string;
  year: string;
  duration: number;
  language: string;
  album: { id: string; name: string; url: string };
  artists: {
    primary: { id: string; name: string; image: JioSaavnImage[]; url: string }[];
    featured: { id: string; name: string; image: JioSaavnImage[]; url: string }[];
    all: { id: string; name: string; role: string; image: JioSaavnImage[]; url: string }[];
  };
  image: JioSaavnImage[];
  downloadUrl?: unknown;
  audioUrl?: unknown;
  url?: string;
}

export interface JioSaavnPlaylist {
  id: string;
  name: string;
  type: string;
  image: JioSaavnImage[];
  url: string;
  songCount: number;
  language: string;
  description?: string;
  songs?: JioSaavnSong[];
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  coverUrl: string;
  songs: string[];
  songData?: Song[];
  isUserCreated?: boolean;
  isJioSaavn?: boolean;
  jiosaavnId?: string;
  songCount?: number;
}

function qualityScore(quality: string | undefined, url: string | undefined): number {
  const qualityKey = String(quality || "").trim().toLowerCase();
  const match = qualityKey.match(/^(\d{2,4})x(\d{2,4})$/i) || String(url || "").match(/(\d{2,4})x(\d{2,4})/i);
  if (!match) return 0;
  const width = Number(match[1]) || 0;
  const height = Number(match[2]) || 0;
  return width * height;
}

export function getBestImageUrl(images: JioSaavnImage[]): string {
  if (!images || images.length === 0) return "";
  let best = "", score = -1;
  for (const image of images) {
    if (!image?.url?.trim()) continue;
    const next = qualityScore(image.quality, image.url);
    if (next > score) { best = image.url; score = next; }
  }
  return saavnArtworkUrl(best);
}

export type AudioCandidate = {
  quality: string;
  url: string;
  mimeType?: string;
  codec?: string;
};

export function normalizeAudioCandidates(downloadUrls: unknown): AudioCandidate[] {
  if (!downloadUrls) return [];

  if (typeof downloadUrls === "string") {
    const url = downloadUrls.trim();
    return url ? [{ quality: "", url }] : [];
  }

  if (Array.isArray(downloadUrls)) {
    return mapFilter(downloadUrls, (item) => {
        if (typeof item === "string") {
          const url = item.trim();
          return url ? { quality: "", url } : null;
        }

        if (!item || typeof item !== "object") return null;
        const obj = item as { quality?: unknown; url?: unknown; link?: unknown; mimeType?: unknown; codec?: unknown };
        const urlValue = typeof obj.url === "string" ? obj.url : typeof obj.link === "string" ? obj.link : "";
        const qualityValue = typeof obj.quality === "string" ? obj.quality.trim() : "";
        const url = urlValue.trim();
        if (!url) return null;
        return { quality: qualityValue, url,
          mimeType: typeof obj.mimeType === "string" ? obj.mimeType : undefined,
          codec: typeof obj.codec === "string" ? obj.codec.trim().toLowerCase() : undefined };
      }, (item): item is AudioCandidate => Boolean(item));
  }

  if (typeof downloadUrls === "object") {
    return normalizeAudioCandidates([downloadUrls]);
  }

  return [];
}

export function getBestAudioUrl(downloadUrls: unknown): string {
  if (typeof downloadUrls === "string") return downloadUrls.trim();
  const candidates = normalizeAudioCandidates(downloadUrls);
  if (candidates.length === 0) return "";

  const sorted = sortedCopy(candidates, (a, b) => {
    return parseBitrateFromQuality(b.quality) - parseBitrateFromQuality(a.quality);
  });
  return sorted[0]?.url || "";
}

/** Pick a remote stream, excluding provider page links returned as song URLs. */
export function getPlayableRemoteAudioUrl(...sources: unknown[]): string {
  for (const source of sources) {
    const candidate = getBestAudioUrl(source);
    try {
      const parsed = new URL(candidate);
      if (!["http:", "https:"].includes(parsed.protocol)) continue;
      if (/^(?:www\.)?(?:gaana\.com|jiosaavn\.com|youtube\.com|youtu\.be|spotify\.com)$/.test(parsed.hostname.toLowerCase())) continue;
      return candidate;
    } catch { /* Try the next source. */ }
  }
  return "";
}

export type LossyQuality = "low" | "medium" | "high";
export type AudioQuality = LossyQuality | "lossless";
export type StreamingQuality = "auto" | AudioQuality;

export interface ResolvedAudioStream {
  url: string;
  bitrate: number;
  qualityLabel: string;
  isFallback: boolean;
  codec?: string;
  mimeType?: string;
}

export function parseBitrateFromQuality(quality: string | undefined): number {
  if (!quality) return 0;
  const match = String(quality).match(/(\d+)\s*k/i);
  if (match) return parseInt(match[1], 10);
  return 0;
}

export const AUDIO_BITRATE_TARGETS = { low: 96, medium: 160 } as const;

export function resolveAudioStreamWithQuality(
  downloadUrls: unknown,
  quality: StreamingQuality = "medium",
  losslessFallback: LossyQuality = "high"
): ResolvedAudioStream | null {
  const candidates = normalizeAudioCandidates(downloadUrls).map(candidate => ({
    ...candidate,
    bitrate: parseBitrateFromQuality(candidate.quality),
    flac: audioFileExtension(candidate.url, candidate.mimeType) === "flac" ||
      (!candidate.mimeType && candidate.codec === "flac"),
  })).filter(candidate => !candidate.flac || !isManifestOrDocument(candidate.url, candidate.mimeType ?? ""));
  const lossless = quality === "lossless" ? candidates.find(candidate => candidate.flac) : undefined;
  const tier = quality === "lossless" ? losslessFallback : quality;
  const capped = tier === "low" || tier === "medium";
  const limit = capped ? AUDIO_BITRATE_TARGETS[tier] : Infinity;
  const lossy = sortedCopy(candidates.filter(candidate => !candidate.flac), (a, b) => b.bitrate - a.bitrate);
  const withinLimit = lossy.find(candidate => candidate.bitrate > 0 && candidate.bitrate <= limit);
  const best = lossless ?? withinLimit ?? (capped ? lossy.find(candidate => !candidate.bitrate) ?? lossy.at(-1) : lossy[0]);
  if (!best) return null;
  return {
    url: best.url,
    bitrate: best.bitrate,
    codec: best.flac ? "flac" : best.codec === "flac" ? undefined : best.codec,
    mimeType: best.flac ? "audio/flac" : best.mimeType,
    qualityLabel: best.flac ? "FLAC" : best.quality || "Original audio",
    isFallback: !lossless && (quality === "lossless" || !withinLimit || (capped ? best.bitrate !== limit : best.bitrate < 320)),
  };
}

export function convertJioSaavnSong(song: JioSaavnSong): Song {
  const artistNames = song.artists?.primary?.map(a => a.name).join(", ") || "Unknown Artist";
  
  // Detect provider from song ID or URL
  // JioSaavn IDs are numeric, Gaana IDs are alphanumeric with hyphens
  const isGaanaSong = !/^\d+$/.test(song.id) || song.url?.includes('gaana.com');
  
  return {
    id: song.id,
    title: song.name || "Unknown",
    artist: artistNames,
    album: song.album?.name || "",
    duration: toDurationSeconds(song.duration),
    coverUrl: getBestImageUrl(song.image),
    genre: song.language || "",
    audioUrl: getPlayableRemoteAudioUrl(song.downloadUrl, song.audioUrl, song.url),
    downloadUrl: song.downloadUrl || song.audioUrl || song.url,
    year: song.year,
    language: song.language,
    source: isGaanaSong ? undefined : "jiosaavn",  // Don't set source for Gaana songs
  };
}

export { formatDuration } from "@/utils/timeFormatters";

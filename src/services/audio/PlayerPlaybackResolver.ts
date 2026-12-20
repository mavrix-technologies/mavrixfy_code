import { isYouTubeSong, peekYouTubeStream, resolveYouTubeStream, youTubeSongWithStream, invalidateYouTubeStream } from "@/services/youtube/YouTubeMusic";
import { getAccountScope } from "@/lib/accountScope";
import { getLocalPlaybackUrl, getSongDownload } from "@/lib/downloads/downloadManager";
import { logger } from "@/lib/logger";
import type { AudioQuality, LossyQuality, Song, StreamingQuality } from "@/lib/musicData";
import { convertJioSaavnSong, resolveAudioStreamWithQuality } from "@/lib/musicData";
import { isAudioPreviewUrl } from "@/services/spotify/SpotifyCatalogService";
import * as Storage from "@/lib/storage";
import type { PlaybackQualityState,ResolvedPlaybackResult } from "@/types/playbackTypes";
import { toDurationSeconds } from "@/utils/timeFormatters";

import { getInfoAsync } from "expo-file-system/legacy";
import { addNetworkStateListener, getNetworkStateAsync, NetworkStateType } from "expo-network";
import { Platform } from "react-native";
import { canUseHighAutoQuality } from "./NativePlaybackPlayer";

export type SongPlaybackSource = Partial<Song> & {
  url?: string;
  uri?: string;
  streamUrl?: string;
  downloadUrl?: unknown;
};

export function readNonEmptyString(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : "";
}

export function isKnownNonAudioPageUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();

    const isDomain = (domain: string) => host === domain || host.endsWith(`.${domain}`);
    // A provider page cannot become audio merely by ending in .mp3.
    if (["gaana.com", "jiosaavn.com", "youtube.com", "youtu.be", "spotify.com", "music.apple.com"].some(isDomain)) return true;
    if (/\.(?:html?|json|xml)$/.test(path)) return true;
  } catch {
    return false;
  }

  return false;
}

export function readAudioCandidate(value: unknown): string {
  const url = readNonEmptyString(value);
  if (!url || /[\u0000-\u001f\u007f]/.test(url)) return "";
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  try {
    const parsed = new URL(url);
    if (!["https:", "http:", "file:", "content:"].includes(parsed.protocol)) return "";
    if (parsed.username || parsed.password) return "";
    if ((parsed.protocol === "http:" || parsed.protocol === "https:") &&
      (/\s/.test(url) || !parsed.hostname || isKnownNonAudioPageUrl(url))) return "";
    return url; // Preserve the provider's signed query and escaping exactly.
  } catch {
    return "";
  }
}

export function resolveAudioUrl(source: SongPlaybackSource | null | undefined): string {
  if (!source) return "";

  if (source.id && isYouTubeSong(source as Song) && !source.audioUrl?.startsWith("file://") && !source.audioUrl?.startsWith("/")) {
    return peekYouTubeStream(source as Song)?.url || "";
  }
  const directCandidates = [source.audioUrl, source.uri, source.streamUrl];
  for (const candidate of directCandidates) {
    const value = readAudioCandidate(candidate);
    if (value) return value;
  }

  const downloadUrl = source.downloadUrl ? readAudioCandidate(resolveAudioStreamWithQuality(source.downloadUrl, "high")?.url) : "";
  if (downloadUrl) return downloadUrl;

  return readAudioCandidate(source.url);
}

export function withResolvedPlaybackUrl(song: Song, audioUrl: string): Song {
  if (isYouTubeSong(song)) song = youTubeSongWithStream(song);
  const resolvedUrl = readNonEmptyString(audioUrl);
  if (!resolvedUrl || song.audioUrl === resolvedUrl) return song;
  return { ...song, audioUrl: resolvedUrl };
}

export function cleanHtmlEntities(str: string): string {
  if (!str) return "";
  return str
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&apos;/g, "'");
}

export function songToTrack(song: Song, localUrl?: string | null, cachedUrlMap?: Map<string, string>) {
  if (isYouTubeSong(song)) song = youTubeSongWithStream(song);
  const audioUrl = localUrl || cachedUrlMap?.get(song.id) || resolveAudioUrl(song as SongPlaybackSource);
  const duration = toDurationSeconds(song.duration);
  const title = cleanHtmlEntities(readNonEmptyString(song.title) || "Unknown");
  const artist = cleanHtmlEntities(readNonEmptyString(song.artist) || "Mavrixfy");
  const album = song.album ? cleanHtmlEntities(readNonEmptyString(song.album) || "") : undefined;
  return {
    id: song.id,
    source: song.source,
    youtubeVideoId: song.youtubeVideoId || song.videoId,
    youtubeAudioExpiresAt: song.youtubeAudioExpiresAt,
    playbackDurationSeconds: song.playbackDurationSeconds,
    accountId: getAccountScope().accountId ?? "guest",
    url: audioUrl,
    title,
    artist,
    album,
    genre: readNonEmptyString(song.genre),
    artwork: song.coverUrl,
    isLiveStream: false,
    ...(duration > 0 ? { duration } : {}),
    ...(song.playbackHeaders && Object.keys(song.playbackHeaders).length > 0
      ? { headers: song.playbackHeaders }
      : {}),
  };
}

let cachedQualityPreference: {
  requested: StreamingQuality;
  unlocked: boolean;
  dataSaver: boolean;
  cachedAt: number;
  preferJioSaavn: boolean;
} | null = null;

export function invalidateQualityPreferenceCache(): void {
  cachedQualityPreference = null;
}

/** Pre-warms quality settings and local download metadata into RAM so the first tap has zero storage wait. */
export async function warmPlaybackResolver(): Promise<void> {
  await Promise.all([
    getRequestedQualityPreference().catch(() => undefined),
    import("@/lib/downloads/downloadManager")
      .then((mod) => (typeof mod.getAllDownloads === "function" ? mod.getAllDownloads() : undefined))
      .catch(() => undefined),
  ]);
}

export async function detectAutoStreamingQuality(unlocked: boolean, dataSaver = false): Promise<"low" | "medium" | "high"> {
  if (dataSaver) return "low";
  if (!unlocked) return "medium";
  try {
    const native = canUseHighAutoQuality();
    if (native !== undefined) return native ? "high" : "medium";
    const network = await getNetworkStateAsync();
    return network.isConnected && network.isInternetReachable !== false &&
      (network.type === NetworkStateType.WIFI || network.type === NetworkStateType.ETHERNET) ? "high" : "medium";
  } catch {
    return "medium";
  }
}

export async function getRequestedQualityPreference(override?: StreamingQuality): Promise<{
  requested: StreamingQuality;
  effective: AudioQuality;
  lossyQuality: LossyQuality;
  unlocked: boolean;
  preferJioSaavn: boolean;
}> {
  try {
    const now = Date.now();
    let preference = cachedQualityPreference;
    if (!preference || now - preference.cachedAt >= 30_000) {
      const settings = await Storage.getSettings();
      preference = {
        requested: settings.streamingQuality || "auto",
        unlocked: Storage.isHighQualityEntitled(settings),
        dataSaver: settings.dataSaverEnabled,
        cachedAt: now,
        // YouTube catalog tracks should play their YouTube stream first.
        // JioSaavn remains an explicit recovery source when YouTube fails.
        preferJioSaavn: false,
      };
      cachedQualityPreference = preference;
    }
    const { unlocked, preferJioSaavn, dataSaver } = preference;
    const requested = override ?? preference.requested;
    const effective = dataSaver ? "low"
      : requested === "auto" ? await detectAutoStreamingQuality(unlocked)
      : requested === "high" && !unlocked ? "medium" : requested;
    const lossyQuality = effective === "lossless" ? (unlocked ? "high" : "medium") : effective;
    return { requested, effective, lossyQuality, unlocked, preferJioSaavn };
  } catch (e) {
    logger.error("[Player] Failed to determine streaming quality preference", e);
    const effective = override === "low" ? "low" : "medium";
    return { requested: override ?? "auto", effective, lossyQuality: effective, unlocked: false, preferJioSaavn: false };
  }
}

export function subscribeToAutoQualityChanges(onChange: () => void): () => void {
  let previous: "low" | "medium" | "high" | undefined;
  let revision = 0;
  const check = (state?: { isConnected?: boolean }) => {
    const current = ++revision;
    if (state?.isConnected === false) return;
    void getRequestedQualityPreference().then(({ requested, lossyQuality }) => {
      if (current !== revision) return;
      const next = requested === "auto" ? lossyQuality : undefined;
      if (previous && next && previous !== next) onChange();
      previous = next;
    });
  };
  const subscription = addNetworkStateListener(check);
  check();
  return () => { revision++; subscription.remove(); };
}

/** Resolve the best playback URL and metadata for a song based on explicit quality entitlement. */
export async function resolvePlaybackUrlWithDetails(
  song: Song,
  forcedQuality?: StreamingQuality,
  signal?: AbortSignal
): Promise<ResolvedPlaybackResult> {
  const result = await resolvePlaybackRendition(song, forcedQuality, signal);
  return result.url ? { ...result, qualityState: { ...result.qualityState, renditionUrl: result.url } } : result;
}

async function resolvePlaybackRendition(
  song: Song,
  forcedQuality?: StreamingQuality,
  signal?: AbortSignal
): Promise<ResolvedPlaybackResult> {
  const { requested, effective, lossyQuality, unlocked, preferJioSaavn } =
    await getRequestedQualityPreference(forcedQuality);
  const defaultQualityState: PlaybackQualityState = {
    trackId: song.id,
    requested,
    effective,
    actualBitrate: 0,
    qualityLabel: "Original audio",
    unlocked,
    isFallback: false,
  };

  const offlineQuality = async (): Promise<PlaybackQualityState> => {
    const download = await getSongDownload(song.id).catch(() => null);
    const bitrate = download?.status === "completed" && typeof download.audioBitrate === "number" &&
      Number.isFinite(download.audioBitrate) && download.audioBitrate > 0 ? Math.round(download.audioBitrate / 1000) : 0;
    return { ...defaultQualityState, actualBitrate: bitrate, codec: download?.status === "completed" ? download.audioCodec : undefined,
      flacStreamInfo: download?.status === "completed" ? download.flacStreamInfo : undefined,
      qualityLabel: bitrate > 0 ? `Offline (${bitrate}kbps${download?.audioCodec ? ` · ${download.audioCodec}` : ""})` : "Offline" };
  };

  const localSource = song.audioUrl && (song.audioUrl.startsWith("file://") || song.audioUrl.startsWith("/"))
    ? song.audioUrl : null;
  if (localSource) song = { ...song, audioUrl: "" };
  try {
    // 1. Local downloaded file
    const local = await getLocalPlaybackUrl(song.id);
    if (local) {
      const url = local.startsWith("file://") || local.startsWith("http") ? local : `file://${local}`;
      return {
        url,
        qualityState: await offlineQuality(),
      };
    }

    // Direct local audioUrl fallback (e.g. from DownloadedSongsScreen)
    if (localSource) {
      // Managed downloads are validated only by getLocalPlaybackUrl. A retained
      // screen/queue snapshot must not bypass a revoked, expired or missing file.
      const download = await getSongDownload(song.id);
      const cleanUrl = localSource.startsWith("file://") ? localSource : `file://${localSource}`;
      const info = download ? null : await getInfoAsync(cleanUrl).catch(() => null);
      if (info?.exists && !info.isDirectory && info.size > 1024) {
        return {
          url: cleanUrl,
          qualityState: await offlineQuality(),
        };
      }
    }
  } catch {
    // Fall through
  }

  // An opt-in recording match may supply the audio; song identity stays unchanged.
  if (isYouTubeSong(song)) {
    if (forcedQuality) invalidateYouTubeStream(song);
    const stream = await resolveYouTubeStream(song, lossyQuality, lossyQuality !== "low" && preferJioSaavn, signal);
    const playableUrl = readAudioCandidate(stream.url);
    if (!playableUrl || isAudioPreviewUrl(playableUrl)) throw new Error("The music provider returned an invalid audio source.");
    const bitrate = Number.isFinite(stream.bitrate) && stream.bitrate > 0 ? Math.round(stream.bitrate / 1000) : 0;
    return { url: playableUrl, qualityState: { ...defaultQualityState,
      actualBitrate: bitrate, codec: stream.codec, qualityLabel: `${bitrate > 0 ? `${bitrate}kbps` : "Original audio"}${stream.codec ? ` · ${stream.codec}` : ""}`,
      isFallback: Boolean(stream.isFallback) || requested === "lossless" } };
  }

  // Catalog-only entries can resolve to a verified recording on another source.
  const resolveMatchedTrack = async (): Promise<ResolvedPlaybackResult | null> => {
    if (signal?.aborted || song.source === "local") return null;
    try {
      const { resolveFullSongAudio } = await import("@/services/spotify/SpotifyCatalogService");
      const resolved = await resolveFullSongAudio(song, lossyQuality, signal);
      const playableUrl = readAudioCandidate(resolved?.url);
      if (resolved && playableUrl && !isAudioPreviewUrl(playableUrl)) {
        return {
          url: playableUrl,
          qualityState: {
            ...defaultQualityState,
            actualBitrate: resolved.bitrate,
            codec: resolved.codec,
            qualityLabel: Number.isFinite(resolved.bitrate) && resolved.bitrate > 0 ? `${resolved.bitrate}kbps` : "Original audio",
            isFallback: true,
          },
        };
      }
    } catch (error) {
      if (signal?.aborted) throw error;
    }
    return null;
  };

  // Older like caches did not retain audio URLs. Refresh by the original catalog ID,
  // only inside the original provider lane; this cannot run after a YouTube failure.
  if (song.likedSongDocumentIds?.length && (!song.source || song.source === "jiosaavn")
    && !resolveAudioUrl(song)) {
    const { getCatalogSongDetails } = await import("@/data/providers/MusicCatalogDetailsProvider");
    const details = await getCatalogSongDetails(song.id);
    if (details?.id === song.id) {
      const fresh = convertJioSaavnSong(details);
      song = { ...song, audioUrl: fresh.audioUrl, downloadUrl: fresh.downloadUrl };
    }
  }

  // 2. JioSaavn / Catalogue Songs -> Quality ladder selection
  const metadataOnly = song.id.startsWith("itunes_") || song.source === "spotify" || song.id.startsWith("sp_");
  const canDecodeFlac = Platform.OS !== "android" || Number(Platform.Version) >= 27;
  const catalogQuality = effective === "lossless" && !canDecodeFlac ? lossyQuality : effective;
  const catalogAudio = song.downloadUrl ?? (catalogQuality === "lossless" && /\.flac(?:[?#]|$)/i.test(song.audioUrl) ? song.audioUrl : undefined);
  if (catalogAudio) {
    let stream = resolveAudioStreamWithQuality(catalogAudio, catalogQuality, lossyQuality);
    let flacStreamInfo: PlaybackQualityState["flacStreamInfo"];
    if (stream?.codec === "flac") {
      const { probeFlacStream } = await import("./flacStream");
      flacStreamInfo = await probeFlacStream(readAudioCandidate(stream.url), signal) ?? undefined;
      if (signal?.aborted) throw new Error("Audio resolution cancelled.");
      if (!flacStreamInfo) stream = resolveAudioStreamWithQuality(catalogAudio, lossyQuality);
    }
    const playableUrl = readAudioCandidate(stream?.url);
    if (stream && playableUrl && !isAudioPreviewUrl(playableUrl)) {
      return {
        url: playableUrl,
        qualityState: {
          ...defaultQualityState,
          actualBitrate: stream.bitrate,
          codec: stream.codec,
          flacStreamInfo,
          qualityLabel: requested === "auto" ? `Auto (${stream.qualityLabel})` : stream.qualityLabel,
          isFallback: stream.isFallback || (requested === "lossless" && stream.codec !== "flac"),
        },
      };
    }
  }

  if (metadataOnly) {
    const match = await resolveMatchedTrack();
    if (match) return match;
  }

  // 4. Direct audio URL fallback (Non-YouTube tracks only - strictly reject previews)
  const rawFallback = resolveAudioUrl({ ...song, downloadUrl: undefined }) || null;
  const directCandidate = rawFallback && !isAudioPreviewUrl(rawFallback) ? rawFallback : null;
  if (directCandidate && !/\.flac(?:[?#]|$)/i.test(directCandidate)) {
    return {
      url: directCandidate,
      qualityState: {
        ...defaultQualityState,
        isFallback: true,
      },
    };
  }

  if (!metadataOnly) {
    const match = await resolveMatchedTrack();
    if (match) return match;
  }

  return {
    url: null,
    qualityState: {
      ...defaultQualityState,
      isFallback: true,
    },
  };
}

/** Resolve the best playback URL for a song — local file first, then quality-specific stream, then direct candidate. */
export async function resolvePlaybackUrl(song: Song, signal?: AbortSignal): Promise<string | null> {
  const result = await resolvePlaybackUrlWithDetails(song, undefined, signal);
  return result.url;
}

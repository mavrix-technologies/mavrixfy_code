import { buildAppApiUrl } from "@/lib/api-config";
import { resolveAudioStreamWithQuality, type LossyQuality, type Song } from "@/lib/musicData";
import { fetch as mediaFetch } from "expo/fetch";
import { toDurationSeconds } from "@/utils/timeFormatters";
import type { YouTubeStream } from "../youtube/YouTubeMusic";

const decodeHtmlEntities = (value: string) =>
  value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");

export const normalizeRecordingTitle = (value: string) =>
  decodeHtmlEntities(value)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/['"`’‘“”]/g, "")
    .replace(/\b(?:official\s+(?:music\s+)?(?:audio|video)|lyric(?:al|s)?\s+video|full\s+song)\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const stripChannelNoise = (value: string) => value
  .replace(/\s*-\s*topic\s*$/i, "")
  .replace(/\bvevo\b/gi, "")
  .trim();

const artists = (value: string) =>
  decodeHtmlEntities(value)
    .split(/,|&|\/|\u2022|\||\bfeat\.?\b|\bft\.?\b|\bfeaturing\b|\s+x\s+|\s+with\s+/i)
    .map((part) => normalizeRecordingTitle(stripChannelNoise(part)))
    .filter(Boolean);

const GENERIC_NON_ARTIST_LABELS = new Set([
  "unknown",
  "unknown artist",
  "youtube music",
  "mavrixfy music",
  "various artists",
  "t series",
  "t series apna punjab",
  "t series bhaktisagar",
  "zee music",
  "zee music company",
  "sony music",
  "sony music india",
  "sony music south",
  "tips",
  "tips official",
  "speed records",
  "yrf",
  "yrf music",
  "saregama",
  "saregama music",
  "eros now music",
  "shemaroo",
  "white hill music",
  "vyrl originals",
  "play dmf",
  "desi music factory",
  "dm desi melodies",
  "geet mp3",
  "jass records",
  "humble music",
  "junglee music",
  "aditya music",
  "lahari music",
  "panorama music",
  "single track studios",
]);

const VERSION_PATTERNS = [
  /\bremix(?:ed|es)?\b/, /\blive\b/, /\bacoustic\b/, /\bunplugged\b/,
  /\bcover\b/, /\bkaraoke\b/, /\binstrumental\b/, /\bmashup\b/,
  /\blo\s*fi\b/, /\bslowed\b/, /\bsped\s*up\b/, /\bremaster(?:ed)?\b/,
  /\bre\s*record(?:ed|ing)?\b/, /\bradio\s*edit\b/, /\bextended\b/,
];

const EXTRA_FALLBACK_VERSION_PATTERNS = [
  /\b8d\b/, /\bnightcore\b/, /\breverb\b/, /\bdj\s*mix\b/, /\btribute\b/,
  /\btechno\b/, /\bambient\b/, /\bphonk\b/, /\bbass\s*boost(?:ed)?\b/, /\bmedley\b/,
];

export function recordingVersion(value: string): string {
  const title = decodeHtmlEntities(value).normalize("NFKC").toLowerCase().replace(/[-_]/g, " ");
  return VERSION_PATTERNS.map((pattern, index) => pattern.test(title) ? index : -1).filter(index => index >= 0).join(",");
}

function extraFallbackVersion(value: string): string {
  const title = decodeHtmlEntities(value).normalize("NFKC").toLowerCase().replace(/[-_]/g, " ");
  return EXTRA_FALLBACK_VERSION_PATTERNS
    .map((pattern, index) => (pattern.test(title) ? index : -1))
    .filter((index) => index >= 0)
    .join(",");
}

function extractTitleArtists(value: string): string[] {
  const decoded = decodeHtmlEntities(value);
  const out: string[] = [];
  const bracketMatches = decoded.matchAll(/[\[(]\s*(?:feat\.?|ft\.?|featuring)\s+([^\])]+)[\])]/gi);
  for (const match of bracketMatches) {
    if (match[1]) out.push(...artists(match[1]));
  }
  const trailingMatch = decoded.match(/\b(?:feat\.?|ft\.?|featuring)\s+([^(\[]+)$/i);
  if (trailingMatch?.[1]) out.push(...artists(trailingMatch[1]));
  return out;
}

export function stripOfficialTitleNoise(value: string, albumHint?: string): string {
  let cleaned = decodeHtmlEntities(value)
    .normalize("NFKC")
    .replace(/\|.*$/g, " ")
    .replace(/[\[(]\s*(?:from\b[^)\]]*|original\s+motion\s+picture[^)\]]*|soundtrack[^)\]]*|feat\.?\b[^)\]]*|ft\.?\b[^)\]]*|featuring\b[^)\]]*|official\b[^)\]]*|lyric(?:al|s)?\b[^)\]]*|full\s+(?:song|video|audio)\b[^)\]]*|video\s+song\b[^)\]]*|audio\b[^)\]]*|4k\b|hd\b|hindi\b|punjabi\b|tamil\b|telugu\b|malayalam\b|kannada\b|bengali\b|marathi\b)[\])]/gi, " ")
    .replace(/\b(?:official\s+(?:music\s+)?(?:audio|video)|lyric(?:al|s)?\s+(?:video|song)|full\s+(?:song|video|audio)|video\s+song)\b/gi, " ")
    .replace(/\s+(?:feat\.?|ft\.?|featuring)\s+.+$/i, " ")
    .replace(/\s*-\s*youtube\s+music\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();

  if (albumHint) {
    const cleanAlbum = normalizeRecordingTitle(albumHint);
    if (cleanAlbum.length >= 3) {
      cleaned = cleaned.replace(/[\[(]([^)\]]+)[\])]/g, (full, inner) =>
        normalizeRecordingTitle(String(inner)) === cleanAlbum ? " " : full
      ).replace(/\s+/g, " ").trim();
    }
  }
  return cleaned;
}

function extractFallbackCoreTitle(title: string, artist: string, albumHint?: string): string {
  const cleaned = stripOfficialTitleNoise(title, albumHint);
  const splitMatch = cleaned.match(/^(.+?)\s+(?:[-–—]|:)\s+(.+)$/);
  if (splitMatch) {
    const knownArtists = new Set([...artists(artist), ...extractTitleArtists(title)]);
    const rightTokens = artists(splitMatch[2]);
    if (rightTokens.length > 0 && rightTokens.some((token) => knownArtists.has(token))) {
      return normalizeRecordingTitle(splitMatch[1]);
    }
    const leftTokens = artists(splitMatch[1]);
    if (leftTokens.length > 0 && leftTokens.some((token) => knownArtists.has(token))) {
      return normalizeRecordingTitle(splitMatch[2]);
    }
  }
  return normalizeRecordingTitle(cleaned);
}

/** Conservative recording match: uncertain results retain the original YouTube source. */
export function matchesJioSaavnRecording(song: Song, candidate: Song): boolean {
  if (recordingVersion(song.title) !== recordingVersion(candidate.title)) return false;
  const duration = toDurationSeconds(song.duration), other = toDurationSeconds(candidate.duration);
  const title = normalizeRecordingTitle(song.title);
  const performers = artists(song.artist).filter(name => !/^(unknown(?: artist)?|youtube music|various artists)$/.test(name));
  const performerNames = new Set(performers);
  return Boolean(title && title === normalizeRecordingTitle(candidate.title) && duration > 0 && other > 0 &&
    Math.abs(duration - other) <= Math.min(5, Math.max(2, duration * 0.01)) &&
    performers.length && artists(candidate.artist).some(name => performerNames.has(name)));
}

function performersOverlap(expected: string[], actual: string[]): boolean {
  if (expected.length === 0 || actual.length === 0) return false;
  const actualExact = new Set(actual);
  const actualCompact = new Set(actual.map((name) => name.replace(/\s+/g, "")));
  for (const name of expected) {
    const compact = name.replace(/\s+/g, "");
    if (actualExact.has(name) || actualCompact.has(compact)) return true;
    // Allow matching multi-word credits cleanly against single primary credit (>= 4 chars)
    if (name.length >= 4 && actual.some((other) => other.length >= 4 && (other.includes(name) || name.includes(other)))) {
      return true;
    }
  }
  return false;
}

/**
 * Matches an official JioSaavn catalog track for explicit fallback after YouTube fails:
 * cleans soundtrack/packaging noise, tolerates MV duration differences and unmeasured
 * home-card durations, while strictly blocking remixes/covers/lofi/live/slowed junk.
 */
export function matchesOfficialJioSaavnFallback(song: Song, candidate: Song): boolean {
  if (recordingVersion(song.title) !== recordingVersion(candidate.title)) return false;
  if (extraFallbackVersion(song.title) !== extraFallbackVersion(candidate.title)) return false;

  // Block remix/live/lofi albums (e.g. "Blinding Lights (Remixes)") when song itself isn't a remix/live variant.
  if (candidate.album) {
    const songVersionTags = `${recordingVersion(song.title)},${recordingVersion(song.album || "")}`;
    const candAlbumTags = recordingVersion(candidate.album);
    if (candAlbumTags && !songVersionTags.includes(candAlbumTags)) return false;
  }

  const albumHint = candidate.album || song.album;
  const songCore = extractFallbackCoreTitle(song.title, song.artist, albumHint);
  const candCore = extractFallbackCoreTitle(candidate.title, candidate.artist, albumHint);
  const songExact = normalizeRecordingTitle(song.title);
  const candExact = normalizeRecordingTitle(candidate.title);
  if (!songCore || !candCore || (songExact !== candExact && songCore !== candCore)) return false;

  const songDur = toDurationSeconds(song.duration);
  const candDur = toDurationSeconds(candidate.duration);
  if (candDur <= 0 || (candDur < 45 && !(songDur > 0 && songDur < 45))) return false;
  // Unmeasured home cards cannot establish that a short catalog entry is the
  // full recording. Keep the original video instead of substituting a clip.
  // Explicitly selected short songs still match their known duration below.
  if (songDur <= 0 && candDur < 120) return false;
  if (songDur > 0) {
    const maxDiff = Math.max(18, Math.min(45, Math.round(songDur * 0.15)));
    if (Math.abs(songDur - candDur) > maxDiff) return false;
  }

  const songPerformers = [...artists(song.artist), ...extractTitleArtists(song.title)]
    .filter((name) => !GENERIC_NON_ARTIST_LABELS.has(name));
  const candPerformers = [...artists(candidate.artist), ...extractTitleArtists(candidate.title)]
    .filter((name) => !GENERIC_NON_ARTIST_LABELS.has(name));

  if (songPerformers.length > 0) {
    return performersOverlap(songPerformers, candPerformers);
  }

  // Generic channel/label-only artist (e.g., T-Series upload): accept verified studio length & exact core title.
  return songCore.length >= 3 && (songDur <= 0 || Math.abs(songDur - candDur) <= 20);
}

const PREFERRED_MISS_TTL_MS = 10 * 60_000;
const PREFERRED_LOOKUP_TIMEOUT_MS = 2600;
const FALLBACK_MISS_TTL_MS = 60_000;
const FALLBACK_HIT_TTL_MS = 8 * 60_000;
const FALLBACK_LOOKUP_TIMEOUT_MS = 4800;
const PRIVATE_HOST_TIMEOUT_MS = 700;
const DEAD_PRIVATE_HOST_TTL_MS = 120_000;
const VERIFY_MEDIA_TIMEOUT_MS = 1800;
const VERIFIED_MEDIA_TTL_MS = 5 * 60_000;
const SEARCH_RESULT_SHARE_TTL_MS = 30_000;
const PRODUCTION_SEARCH_API_FALLBACK = "https://mavrixfy-song-api.vercel.app/api";
const JIOSAAVN_DIRECT_API_BASE = "https://www.jiosaavn.com/api.php";
const negativeMissCache = new Map<string, number>();
const fallbackMissCache = new Map<string, number>();
const fallbackHitCache = new Map<string, { stream: YouTubeStream; cachedAt: number }>();
const qualityCacheKey = (song: Song, quality: LossyQuality) => `${quality}:${negativeMissKey(song)}`;
const deadPrivateHostUntil = new Map<string, number>();
const recentSearchResultsCache = new Map<string, { results: any[]; cachedAt: number }>();
const recentDirectSearchCache = new Map<string, { results: any[]; cachedAt: number }>();
const verifiedMediaCache = new Map<string, { usable: boolean; mimeType: string; cachedAt: number }>();

/** Clears per-track negative lookup caches when the user manually retries playback. */
export function clearJioSaavnMissCacheForSong(songId: string): void {
  if (!songId) return;
  const prefix = `${songId}:`;
  for (const key of negativeMissCache.keys()) {
    if (key.startsWith(prefix)) negativeMissCache.delete(key);
  }
  for (const key of fallbackMissCache.keys()) {
    if (key.startsWith(prefix)) fallbackMissCache.delete(key);
  }
}

function negativeMissKey(song: Song): string {
  return `${song.id}:${normalizeRecordingTitle(song.title)}:${artists(song.artist).join(",")}:${toDurationSeconds(song.duration)}`;
}

function candidateArtistString(raw: any): string {
  if (typeof raw?.primaryArtists === "string" && raw.primaryArtists.trim()) return decodeHtmlEntities(raw.primaryArtists);
  if (typeof raw?.primary_artists === "string" && raw.primary_artists.trim()) return decodeHtmlEntities(raw.primary_artists);
  if (Array.isArray(raw?.artists)) {
    const names = raw.artists
      .map((artist: { name?: string }) => (typeof artist?.name === "string" ? artist.name.trim() : ""))
      .filter(Boolean);
    if (names.length > 0) return decodeHtmlEntities(names.join(", "));
  }
  const mapSource = raw?.more_info?.artistMap ?? raw?.artists;
  if (Array.isArray(mapSource?.primary_artists) && mapSource.primary_artists.length > 0) {
    const names = mapSource.primary_artists.map((artist: { name?: string }) => artist?.name || "").filter(Boolean);
    if (names.length > 0) return decodeHtmlEntities(names.join(", "));
  }
  if (Array.isArray(mapSource?.primary) && mapSource.primary.length > 0) {
    const names = mapSource.primary.map((artist: { name?: string }) => artist?.name || "").filter(Boolean);
    if (names.length > 0) return decodeHtmlEntities(names.join(", "));
  }
  if (Array.isArray(mapSource?.featured_artists) && mapSource.featured_artists.length > 0) {
    const names = mapSource.featured_artists.map((artist: { name?: string }) => artist?.name || "").filter(Boolean);
    if (names.length > 0) return decodeHtmlEntities(names.join(", "));
  }
  if (Array.isArray(mapSource?.featured) && mapSource.featured.length > 0) {
    const names = mapSource.featured.map((artist: { name?: string }) => artist?.name || "").filter(Boolean);
    if (names.length > 0) return decodeHtmlEntities(names.join(", "));
  }
  const allList = mapSource?.all ?? mapSource?.artists;
  if (Array.isArray(allList) && allList.length > 0) {
    const names = allList
      .filter((artist: { role?: string }) => !artist?.role || /^(?:primary_artists?|featured_artists?|singer|artist)$/i.test(artist.role))
      .map((artist: { name?: string }) => artist?.name || "")
      .filter(Boolean);
    if (names.length > 0) return decodeHtmlEntities(names.join(", "));
  }
  if (typeof raw?.artists === "string" && raw.artists.trim()) return decodeHtmlEntities(raw.artists);
  if (typeof raw?.artist === "string" && raw.artist.trim()) return decodeHtmlEntities(raw.artist);
  if (typeof raw?.singers === "string" && raw.singers.trim()) return decodeHtmlEntities(raw.singers);
  if (typeof raw?.subtitle === "string" && raw.subtitle.includes(" - ")) {
    return decodeHtmlEntities(raw.subtitle.split(" - ")[0].trim());
  }
  return "";
}

function isPrivateApiEndpoint(urlString: string): boolean {
  try {
    const host = new URL(urlString).hostname.toLowerCase();
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "10.0.2.2" ||
      host.startsWith("192.168.") ||
      host.startsWith("10.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    );
  } catch {
    return false;
  }
}

async function fetchWithAttemptTimeout(
  url: string,
  parentSignal: AbortSignal,
  timeoutMs: number,
  headers: Record<string, string> = { Accept: "application/json" }
): Promise<Response> {
  if (parentSignal.aborted) throw new Error("Request aborted");
  const child = new AbortController();
  const onAbort = () => child.abort();
  parentSignal.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(onAbort, timeoutMs);
  try {
    return await fetch(url, { signal: child.signal, headers });
  } finally {
    clearTimeout(timer);
    parentSignal.removeEventListener("abort", onAbort);
  }
}

function isSafeSaavnMediaUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === "https:" &&
      /(^|\.)(?:saavncdn\.com|jiosaavncdn\.com|saavn\.com)$/i.test(parsed.hostname)
    );
  } catch {
    return false;
  }
}

async function verifyPlayableSaavnMedia(url: string, signal: AbortSignal): Promise<{ usable: boolean; mimeType: string }> {
  if (signal.aborted) throw new Error("Request aborted");
  const cached = verifiedMediaCache.get(url);
  if (cached && cached.usable && Date.now() - cached.cachedAt < VERIFIED_MEDIA_TTL_MS) {
    return { usable: true, mimeType: cached.mimeType };
  }
  const child = new AbortController();
  const onAbort = () => child.abort();
  signal.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(onAbort, VERIFY_MEDIA_TIMEOUT_MS);
  try {
    const media = await mediaFetch(url, { signal: child.signal, headers: { Range: "bytes=0-1023" } });
    const mimeType = media.headers.get("content-type") || "";
    const usable = (media.status === 200 || media.status === 206) && /^(audio\/|video\/mp4)/i.test(mimeType);
    await media.body?.cancel();
    if (usable) {
      if (verifiedMediaCache.size >= 80) verifiedMediaCache.delete(verifiedMediaCache.keys().next().value!);
      verifiedMediaCache.set(url, { usable: true, mimeType, cachedAt: Date.now() });
    }
    return { usable, mimeType };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", onAbort);
  }
}

function parseSearchResultsPayload(payload: any): any[] {
  return (
    [
      payload?.data?.results,
      payload?.data?.songs?.results,
      payload?.data?.songs,
      payload?.results,
      payload?.songs?.results,
      payload?.songs,
      payload?.data,
    ].find(Array.isArray) || []
  );
}

/** One bounded search + media check; no background source replacement while audio plays. */
export async function preferredJioSaavnStream(
  song: Song,
  videoId: string,
  signal?: AbortSignal
): Promise<YouTubeStream | null> {
  if (signal?.aborted || !matchesJioSaavnRecording(song, song)) return null;
  const missKey = negativeMissKey(song);
  const cachedFallback = fallbackHitCache.get(qualityCacheKey(song, "high"));
  if (
    cachedFallback &&
    cachedFallback.stream.bitrate >= 256000 &&
    Date.now() - cachedFallback.cachedAt < FALLBACK_HIT_TTL_MS &&
    cachedFallback.stream.expiresAt - Date.now() > 120_000
  ) {
    return cachedFallback.stream;
  }
  const missedAt = negativeMissCache.get(missKey);
  if (missedAt && Date.now() - missedAt < PREFERRED_MISS_TTL_MS) return null;

  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, PREFERRED_LOOKUP_TIMEOUT_MS);
  try {
    const query = `${normalizeRecordingTitle(song.title)} ${artists(song.artist).join(" ")}`.trim();
    const primaryUrl = buildAppApiUrl("/search/songs");
    const privateHost = isPrivateApiEndpoint(primaryUrl);
    const { results, transientError } = await fetchJioSaavnSearchResults(
      query,
      controller.signal,
      10,
      privateHost,
      true
    );
    if (transientError && results.length === 0) return null;
    for (const raw of results.slice(0, 10)) {
      if (controller.signal.aborted) return null;
      const candidate = {
        title: String(raw.name || raw.title || ""),
        artist: candidateArtistString(raw),
        duration: toDurationSeconds(raw.duration),
      } as Song;
      if (!matchesJioSaavnRecording(song, candidate)) continue;
      const source = resolveAudioStreamWithQuality(raw.downloadUrl, "high");
      if (!source || source.bitrate < 256) continue;
      const url = new URL(source.url);
      if (url.protocol !== "https:" || !/(^|\.)saavncdn\.com$/i.test(url.hostname)) continue;
      const { usable, mimeType } = await verifyPlayableSaavnMedia(source.url, controller.signal);
      if (!usable) return null;
      negativeMissCache.delete(missKey);
      return { videoId, url: source.url, headers: {}, expiresAt: Date.now() + 5 * 60_000,
        bitrate: source.bitrate * 1000, codec: "", mimeType, clientProfile: "JIOSAAVN",
        resolutionId: `jiosaavn:${raw.id}`, durationSeconds: candidate.duration };
    }
    if (!controller.signal.aborted) {
      if (negativeMissCache.size >= 120) negativeMissCache.delete(negativeMissCache.keys().next().value!);
      negativeMissCache.set(missKey, Date.now());
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

function parseCandidatePlayCount(raw: any): number {
  const count = Number(raw?.playCount ?? raw?.play_count);
  return Number.isFinite(count) && count > 0 ? count : 0;
}

function buildFallbackCandidateSong(raw: any): Song {
  const rawAlbum =
    typeof raw?.album === "string"
      ? raw.album
      : String(raw?.album?.name || raw?.more_info?.album || "");
  return {
    title: decodeHtmlEntities(String(raw?.name || raw?.title || "")),
    artist: candidateArtistString(raw),
    album: decodeHtmlEntities(rawAlbum),
    duration: toDurationSeconds(raw?.more_info?.duration ?? raw?.duration),
  } as Song;
}

function scoreOfficialFallbackCandidate(
  song: Song,
  candidate: Song,
  bitrate: number,
  playCount = 0
): number {
  let score = Math.min(Math.max(bitrate, 0), 320) / 4;
  const exactTitle = normalizeRecordingTitle(song.title) === normalizeRecordingTitle(candidate.title);
  score += exactTitle ? 115 : 100;
  if (matchesJioSaavnRecording(song, candidate)) score += 60;
  if (playCount > 0) score += Math.min(35, Math.log10(playCount + 1) * 4);
  const durA = toDurationSeconds(song.duration);
  const durB = toDurationSeconds(candidate.duration);
  if (durA > 0 && durB > 0) score += Math.max(0, 30 - Math.abs(durA - durB) * 2);
  return score;
}

function parseHydratedSongsPayload(payload: any): any[] {
  if (Array.isArray(payload?.data)) return payload.data;
  if (payload?.data && typeof payload.data === "object" && Array.isArray(payload.data.songs)) return payload.data.songs;
  if (Array.isArray(payload?.songs)) return payload.songs;
  if (Array.isArray(payload)) return payload;
  return [];
}

async function hydrateJioSaavnSongIds(ids: string[], signal: AbortSignal): Promise<any[]> {
  if (ids.length === 0 || signal.aborted) return [];
  const primarySongsBase = buildAppApiUrl("/songs");
  const endpointCandidates = [primarySongsBase];
  if (!primarySongsBase.includes("mavrixfy-song-api.vercel.app")) {
    endpointCandidates.push(`${PRODUCTION_SEARCH_API_FALLBACK}/songs`);
  }

  const encodedIds = encodeURIComponent(ids.join(","));
  for (const endpoint of endpointCandidates) {
    if (signal.aborted) break;
    const isPrivate = isPrivateApiEndpoint(endpoint);
    const searchMirrorKey = endpoint.replace(/\/songs$/, "/search/songs");
    if (isPrivate && endpointCandidates.length > 1 && Date.now() < (deadPrivateHostUntil.get(searchMirrorKey) || 0)) {
      continue;
    }
    const attemptTimeout = isPrivate ? PRIVATE_HOST_TIMEOUT_MS : 3600;
    try {
      const response = await fetchWithAttemptTimeout(`${endpoint}?ids=${encodedIds}`, signal, attemptTimeout);
      if (!response.ok) continue;
      const payload = await response.json();
      const hydrated = parseHydratedSongsPayload(payload);
      if (hydrated.length > 0) return hydrated;
    } catch {
      if (isPrivate) deadPrivateHostUntil.set(searchMirrorKey, Date.now() + DEAD_PRIVATE_HOST_TTL_MS);
    }
  }
  return [];
}

async function pickVerifiedStreamFromResults(
  results: any[],
  song: Song,
  videoId: string,
  resolvedQuality: "low" | "medium" | "high",
  signal: AbortSignal
): Promise<YouTubeStream | null> {
  const ranked: {
    rawId: string;
    url: string;
    bitrate: number;
    duration: number;
    score: number;
  }[] = [];

  for (const raw of results.slice(0, 15)) {
    const candidate = buildFallbackCandidateSong(raw);
    if (!matchesOfficialJioSaavnFallback(song, candidate)) continue;
    const source = resolveAudioStreamWithQuality(raw?.downloadUrl, resolvedQuality);
    if (!source || source.bitrate <= 0 || (resolvedQuality === "low" && source.bitrate > 96) ||
      (resolvedQuality === "medium" && source.bitrate > 160) || !isSafeSaavnMediaUrl(source.url)) continue;
    ranked.push({
      rawId: String(raw?.id || ""),
      url: source.url,
      bitrate: source.bitrate,
      duration: candidate.duration,
      score: scoreOfficialFallbackCandidate(song, candidate, source.bitrate, parseCandidatePlayCount(raw)),
    });
  }

  ranked.sort((left, right) => right.score - left.score);
  for (const item of ranked.slice(0, 3)) {
    if (signal.aborted) return null;
    try {
      const { usable, mimeType } = await verifyPlayableSaavnMedia(item.url, signal);
      if (!usable) continue;
      return {
        videoId,
        url: item.url,
        headers: {},
        expiresAt: Date.now() + FALLBACK_HIT_TTL_MS,
        bitrate: item.bitrate * 1000,
        codec: "",
        mimeType,
        clientProfile: "JIOSAAVN",
        resolutionId: `jiosaavn-fallback:${item.rawId}`,
        durationSeconds: item.duration || toDurationSeconds(song.duration) || undefined,
        isFallback: true,
      };
    } catch {
      // Try next ranked CDN mirror candidate.
    }
  }
  return null;
}

async function firstNonNullResult<T>(
  tasks: ((taskSignal: AbortSignal) => Promise<T | null>)[],
  parentSignal: AbortSignal
): Promise<T | null> {
  if (tasks.length === 0 || parentSignal.aborted) return null;
  const controllers = tasks.map(() => new AbortController());
  const onParentAbort = () => controllers.forEach((c) => c.abort());
  parentSignal.addEventListener("abort", onParentAbort, { once: true });

  return new Promise<T | null>((resolve) => {
    let settled = false;
    let remaining = tasks.length;
    const finish = (value: T | null) => {
      if (settled) return;
      settled = true;
      controllers.forEach((c) => c.abort());
      parentSignal.removeEventListener("abort", onParentAbort);
      resolve(value);
    };

    tasks.forEach((task, idx) => {
      void task(controllers[idx].signal)
        .then((value) => {
          if (value != null && !settled && !parentSignal.aborted) {
            finish(value);
            return;
          }
          remaining -= 1;
          if (remaining === 0) finish(null);
        })
        .catch(() => {
          remaining -= 1;
          if (remaining === 0) finish(null);
        });
    });
  });
}

async function fetchDirectJioSaavnResults(query: string, signal: AbortSignal): Promise<any[]> {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery || signal.aborted) return [];
  const cached = recentDirectSearchCache.get(normalizedQuery);
  if (cached && Date.now() - cached.cachedAt < SEARCH_RESULT_SHARE_TTL_MS) return cached.results;
  const searchUrl =
    `${JIOSAAVN_DIRECT_API_BASE}?__call=search.getResults&_format=json&_marker=0&api_version=4&ctx=web6dot0&q=${encodeURIComponent(query)}&n=10&p=1`;
  const response = await fetchWithAttemptTimeout(searchUrl, signal, 2800, {
    Accept: "application/json, text/plain, */*",
    "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
    Referer: "https://www.jiosaavn.com/",
  });
  if (!response.ok) throw new Error(`JioSaavn catalog returned ${response.status}`);
  const results = parseSearchResultsPayload(await response.json());
  if (recentDirectSearchCache.size >= 40) {
    recentDirectSearchCache.delete(recentDirectSearchCache.keys().next().value!);
  }
  recentDirectSearchCache.set(normalizedQuery, { results, cachedAt: Date.now() });
  return results;
}

/** Catalog metadata only. The playback resolver retrieves and verifies the stream on demand. */
export async function searchDirectJioSaavnSongs(query: string, signal: AbortSignal): Promise<Song[]> {
  const results = await fetchDirectJioSaavnResults(query, signal);
  return results.flatMap(raw => {
    const candidate = buildFallbackCandidateSong(raw);
    const id = typeof raw?.id === "string" ? raw.id : "";
    if (!id || !candidate.title || !candidate.artist) return [];
    const language = typeof raw.language === "string" ? raw.language : "";
    return [{
      ...candidate,
      id,
      source: "jiosaavn",
      genre: language,
      language,
      year: /^\d{4}$/.test(String(raw.year ?? "")) ? String(raw.year) : undefined,
      coverUrl: typeof raw.image === "string" ? raw.image : "",
      catalogUrl: typeof raw.perma_url === "string" ? raw.perma_url : undefined,
      audioUrl: "",
      playCount: parseCandidatePlayCount(raw),
    }];
  });
}

async function resolveDirectSingleQuery(
  query: string,
  song: Song,
  videoId: string,
  resolvedQuality: "low" | "medium" | "high",
  signal: AbortSignal
): Promise<{ stream: YouTubeStream | null; cleanSearchCompleted: boolean }> {
  if (!query || signal.aborted) return { stream: null, cleanSearchCompleted: false };
  try {
    const rawResults = await fetchDirectJioSaavnResults(query, signal);

    if (!rawResults.length) return { stream: null, cleanSearchCompleted: true };

    const directWithUrls = rawResults.some((item) => Array.isArray(item?.downloadUrl) && item.downloadUrl.length > 0);
    if (directWithUrls) {
      const directStream = await pickVerifiedStreamFromResults(rawResults, song, videoId, resolvedQuality, signal);
      if (directStream) return { stream: directStream, cleanSearchCompleted: true };
    }

    const matched: { id: string; score: number }[] = [];
    for (const raw of rawResults.slice(0, 12)) {
      const id = String(raw?.id || "").trim();
      if (!id) continue;
      const candidate = buildFallbackCandidateSong(raw);
      if (!matchesOfficialJioSaavnFallback(song, candidate)) continue;
      matched.push({
        id,
        score: scoreOfficialFallbackCandidate(song, candidate, 320, parseCandidatePlayCount(raw)),
      });
    }
    if (!matched.length) return { stream: null, cleanSearchCompleted: true };

    matched.sort((left, right) => right.score - left.score);
    const uniqueTopIds = [...new Set(matched.map((item) => item.id))].slice(0, 5);
    const hydrated = await hydrateJioSaavnSongIds(uniqueTopIds, signal);
    if (!hydrated.length) return { stream: null, cleanSearchCompleted: true };

    const stream = await pickVerifiedStreamFromResults(hydrated, song, videoId, resolvedQuality, signal);
    return { stream, cleanSearchCompleted: true };
  } catch {
    return { stream: null, cleanSearchCompleted: false };
  }
}

async function fetchJioSaavnSearchResults(
  query: string,
  signal: AbortSignal,
  limit = 12,
  allowProductionBackup = true,
  useSharedSearchCache = false
): Promise<{ results: any[]; transientError: boolean }> {
  const normalizedQuery = query.trim().toLowerCase();
  if (useSharedSearchCache && normalizedQuery) {
    const cached = recentSearchResultsCache.get(normalizedQuery);
    if (cached && Date.now() - cached.cachedAt < SEARCH_RESULT_SHARE_TTL_MS) {
      return { results: cached.results, transientError: false };
    }
  }

  const primarySearchBase = buildAppApiUrl("/search/songs");
  const endpointCandidates = [primarySearchBase];
  if (allowProductionBackup && !primarySearchBase.includes("mavrixfy-song-api.vercel.app")) {
    endpointCandidates.push(`${PRODUCTION_SEARCH_API_FALLBACK}/search/songs`);
  }

  let sawTransientError = false;
  for (const endpoint of endpointCandidates) {
    if (signal.aborted) break;
    const isPrivate = isPrivateApiEndpoint(endpoint);
    if (isPrivate && endpointCandidates.length > 1) {
      const deadUntil = deadPrivateHostUntil.get(endpoint) || 0;
      if (Date.now() < deadUntil) continue;
    }
    const attemptTimeout = isPrivate ? PRIVATE_HOST_TIMEOUT_MS : 3200;
    try {
      const response = await fetchWithAttemptTimeout(
        `${endpoint}?query=${encodeURIComponent(query)}&limit=${limit}&page=1&country=IN`,
        signal,
        attemptTimeout
      );
      if (!response.ok) {
        sawTransientError = true;
        continue;
      }
      const payload = await response.json();
      const results = parseSearchResultsPayload(payload);
      if (normalizedQuery) {
        if (recentSearchResultsCache.size >= 40) {
          recentSearchResultsCache.delete(recentSearchResultsCache.keys().next().value!);
        }
        recentSearchResultsCache.set(normalizedQuery, { results, cachedAt: Date.now() });
      }
      return { results, transientError: false };
    } catch {
      if (isPrivate) deadPrivateHostUntil.set(endpoint, Date.now() + DEAD_PRIVATE_HOST_TTL_MS);
      sawTransientError = true;
    }
  }
  return { results: [], transientError: sawTransientError };
}

/**
 * Explicit JioSaavn fallback invoked when YouTube stream extraction or playback fails:
 * races wrapped API search and direct catalog search + batch hydration in parallel for
 * fast first-tap startup while strictly blocking remixes, covers, and mismatched audio.
 */
export async function fallbackToJioSaavnStream(
  song: Song,
  videoId: string,
  quality = "high",
  signal?: AbortSignal
): Promise<YouTubeStream | null> {
  if (signal?.aborted) return null;
  const cleanCoreTitle = extractFallbackCoreTitle(song.title, song.artist);
  if (!cleanCoreTitle) return null;

  const resolvedQuality = quality === "low" || quality === "medium" ? quality : "high";
  const missKey = qualityCacheKey(song, resolvedQuality);
  const cachedHit = fallbackHitCache.get(missKey);
  if (cachedHit && Date.now() - cachedHit.cachedAt < FALLBACK_HIT_TTL_MS && cachedHit.stream.expiresAt - Date.now() > 120_000) {
    return cachedHit.stream;
  }
  const missedAt = fallbackMissCache.get(missKey);
  if (missedAt && Date.now() - missedAt < FALLBACK_MISS_TTL_MS) return null;

  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, FALLBACK_LOOKUP_TIMEOUT_MS);

  try {
    const performers = [...artists(song.artist), ...extractTitleArtists(song.title)]
      .filter((name) => !GENERIC_NON_ARTIST_LABELS.has(name));
    const focusedArtists = performers.slice(0, 2).join(" ");
    const queries = [
      focusedArtists ? `${cleanCoreTitle} ${focusedArtists}`.trim() : cleanCoreTitle,
      ...(focusedArtists ? [cleanCoreTitle] : []),
    ];

    let anyCleanSearchSucceeded = false;

    const recordHit = (stream: YouTubeStream): YouTubeStream => {
      fallbackMissCache.delete(missKey);
      if (fallbackHitCache.size >= 60) fallbackHitCache.delete(fallbackHitCache.keys().next().value!);
      fallbackHitCache.set(missKey, { stream, cachedAt: Date.now() });
      return stream;
    };

    for (const query of queries) {
      if (controller.signal.aborted) return null;
      const matchedStream = await firstNonNullResult<YouTubeStream>(
        [
          async (taskSignal) => {
            const { results, transientError } = await fetchJioSaavnSearchResults(query, taskSignal, 15, true, true);
            if (!transientError) anyCleanSearchSucceeded = true;
            if (!results.length || taskSignal.aborted) return null;
            return pickVerifiedStreamFromResults(results, song, videoId, resolvedQuality, taskSignal);
          },
          async (taskSignal) => {
            const directResult = await resolveDirectSingleQuery(query, song, videoId, resolvedQuality, taskSignal);
            if (directResult.cleanSearchCompleted) anyCleanSearchSucceeded = true;
            return directResult.stream;
          },
        ],
        controller.signal
      );
      if (matchedStream) return recordHit(matchedStream);
    }

    if (anyCleanSearchSucceeded && !controller.signal.aborted) {
      if (fallbackMissCache.size >= 120) fallbackMissCache.delete(fallbackMissCache.keys().next().value!);
      fallbackMissCache.set(missKey, Date.now());
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

/** Single unified JioSaavn-first entry point avoiding duplicate sequential searches. */
export const resolveBestJioSaavnStream = fallbackToJioSaavnStream;

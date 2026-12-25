import { DEFAULT_API_BASE_URL, DEFAULT_API_HOST, isPrivateHost } from "@/lib/apiUrlPolicy";
import { buildAppApiUrl } from "@/lib/api-config";
import { resolveAudioStreamWithQuality, type LossyQuality, type Song } from "@/lib/musicData";
import { fetch as mediaFetch } from "expo/fetch";
import { toDurationSeconds } from "@/utils/timeFormatters";
import type { YouTubeStream } from "../youtube/YouTubeMusic";
import {
  buildJioSaavnSearchQueries,
  decodeHtmlEntities,
  matchesJioSaavnRecording,
  normalizeRecordingTitle,
  recordingVersion,
  splitPerformers,
  stripOfficialTitleNoise,
  verifyJioSaavnCandidate,
} from "./verifyJioSaavnMatch";

export {
  matchesJioSaavnRecording,
  normalizeRecordingTitle,
  recordingVersion,
  stripOfficialTitleNoise,
  verifyJioSaavnCandidate,
};

export function matchesOfficialJioSaavnFallback(song: Song, candidate: Song): boolean {
  return verifyJioSaavnCandidate(song, candidate).matched;
}

const PREFERRED_MISS_TTL_MS = 10 * 60_000;
const PREFERRED_LOOKUP_TIMEOUT_MS = 2600;
const FALLBACK_MISS_TTL_MS = 30_000;
const FALLBACK_HIT_TTL_MS = 8 * 60_000;
const FALLBACK_LOOKUP_TIMEOUT_MS = 8500;
const PRIVATE_HOST_TIMEOUT_MS = 700;
const DEAD_PRIVATE_HOST_TTL_MS = 120_000;
const VERIFY_MEDIA_TIMEOUT_MS = 3500;
const VERIFIED_MEDIA_TTL_MS = 5 * 60_000;
const FAILED_MEDIA_TTL_MS = 60_000;
const CDN_HOST_COOLDOWN_MS = 120_000;
const CDN_HOST_FAILURE_THRESHOLD = 2;
const SEARCH_RESULT_SHARE_TTL_MS = 30_000;
const PRODUCTION_SEARCH_API_FALLBACK = DEFAULT_API_BASE_URL;
const JIOSAAVN_DIRECT_API_BASE = "https://www.jiosaavn.com/api.php";
const negativeMissCache = new Map<string, number>();
const fallbackMissCache = new Map<string, number>();
const fallbackHitCache = new Map<string, { stream: YouTubeStream; cachedAt: number }>();
const qualityCacheKey = (song: Song, quality: LossyQuality) => `${quality}:${negativeMissKey(song)}`;
const deadPrivateHostUntil = new Map<string, number>();
interface RawArtistRef {
  name?: string;
  role?: string;
}

interface RawArtistMap {
  primary_artists?: RawArtistRef[];
  primary?: RawArtistRef[];
  featured_artists?: RawArtistRef[];
  featured?: RawArtistRef[];
  all?: RawArtistRef[];
  artists?: RawArtistRef[];
}

export interface RawSaavnSongPayload {
  id?: string | number;
  name?: string;
  title?: string;
  primaryArtists?: string;
  primary_artists?: string;
  artists?: string | RawArtistRef[] | RawArtistMap;
  artist?: string;
  singers?: string;
  subtitle?: string;
  album?: string | { name?: string };
  duration?: unknown;
  playCount?: unknown;
  play_count?: unknown;
  downloadUrl?: unknown;
  more_info?: {
    artistMap?: RawArtistMap;
    album?: string;
    duration?: unknown;
  };
  [key: string]: unknown;
}

const recentSearchResultsCache = new Map<string, { results: RawSaavnSongPayload[]; cachedAt: number }>();
const recentDirectSearchCache = new Map<string, { results: RawSaavnSongPayload[]; cachedAt: number }>();
const verifiedMediaCache = new Map<string, { usable: boolean; mimeType: string; cachedAt: number }>();
const inFlightMediaChecks = new Map<string, Promise<{ usable: boolean; mimeType: string }>>();
const cdnHostHealth = new Map<string, { consecutiveFailures: number; degradedUntil: number }>();

const VERIFIED_SAAVN_IDS_KEY = "@mavrixfy_verified_saavn_ids_v1";
const MAX_VERIFIED_SAAVN_IDS = 200;
const verifiedSaavnIdMap = new Map<string, string>();
let verifiedIdMapLoaded: Promise<void> | null = null;
let verifiedIdPersistTimer: ReturnType<typeof setTimeout> | null = null;

type MinimalAsyncStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};

async function getOptionalAsyncStorage(): Promise<MinimalAsyncStorage | null> {
  try {
    const mod = await import("@react-native-async-storage/async-storage");
    const storage = mod?.default ?? mod;
    return storage && typeof storage.getItem === "function" && typeof storage.setItem === "function"
      ? (storage as MinimalAsyncStorage)
      : null;
  } catch {
    return null;
  }
}

async function ensureVerifiedSaavnIdsLoaded(): Promise<void> {
  if (!verifiedIdMapLoaded) {
    verifiedIdMapLoaded = (async () => {
      const storage = await getOptionalAsyncStorage();
      if (!storage) return;
      try {
        const raw = await storage.getItem(VERIFIED_SAAVN_IDS_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as unknown;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
        for (const [vid, sid] of Object.entries(parsed as Record<string, unknown>).slice(-MAX_VERIFIED_SAAVN_IDS)) {
          if (typeof vid === "string" && typeof sid === "string" && sid.trim()) {
            verifiedSaavnIdMap.set(vid, sid.trim());
          }
        }
      } catch {
        // Best-effort cache only.
      }
    })();
  }
  await verifiedIdMapLoaded;
}

function schedulePersistVerifiedSaavnIds(): void {
  if (verifiedIdPersistTimer) return;
  verifiedIdPersistTimer = setTimeout(() => {
    verifiedIdPersistTimer = null;
    void (async () => {
      const storage = await getOptionalAsyncStorage();
      if (!storage) return;
      try {
        await storage.setItem(VERIFIED_SAAVN_IDS_KEY, JSON.stringify(Object.fromEntries(verifiedSaavnIdMap)));
      } catch {
        // Best-effort cache only.
      }
    })();
  }, 1500);
}

function recordVerifiedSaavnId(videoId: string, resolutionId: string): void {
  const saavnId = resolutionId.replace(/^jiosaavn(?:-fallback)?:/, "").trim();
  if (!videoId || !saavnId) return;
  verifiedSaavnIdMap.delete(videoId);
  verifiedSaavnIdMap.set(videoId, saavnId);
  while (verifiedSaavnIdMap.size > MAX_VERIFIED_SAAVN_IDS) {
    verifiedSaavnIdMap.delete(verifiedSaavnIdMap.keys().next().value!);
  }
  schedulePersistVerifiedSaavnIds();
}

function deleteVerifiedSaavnId(videoId: string): void {
  if (!videoId || !verifiedSaavnIdMap.delete(videoId)) return;
  schedulePersistVerifiedSaavnIds();
}

function matchesSongCacheKey(key: string, songId: string): boolean {
  return key.startsWith(`${songId}:`) || key.includes(`:${songId}:`);
}

/** Clears per-track negative lookup caches when the user manually retries playback. */
export function clearJioSaavnMissCacheForSong(songId: string, includeHitCache = false): void {
  if (!songId) return;
  for (const key of negativeMissCache.keys()) {
    if (matchesSongCacheKey(key, songId)) negativeMissCache.delete(key);
  }
  for (const key of fallbackMissCache.keys()) {
    if (matchesSongCacheKey(key, songId)) fallbackMissCache.delete(key);
  }
  if (includeHitCache) {
    deleteVerifiedSaavnId(songId.replace(/^youtube_/, ""));
    for (const [key, entry] of fallbackHitCache.entries()) {
      if (matchesSongCacheKey(key, songId)) {
        if (entry?.stream?.url) verifiedMediaCache.delete(entry.stream.url);
        fallbackHitCache.delete(key);
      }
    }
  }
}

function negativeMissKey(song: Song): string {
  return `${song.id}:${normalizeRecordingTitle(song.title)}:${splitPerformers(song.artist).join(",")}:${toDurationSeconds(song.duration)}`;
}

function candidateArtistString(raw: RawSaavnSongPayload | null | undefined): string {
  if (typeof raw?.primaryArtists === "string" && raw.primaryArtists.trim()) return decodeHtmlEntities(raw.primaryArtists);
  if (typeof raw?.primary_artists === "string" && raw.primary_artists.trim()) return decodeHtmlEntities(raw.primary_artists);
  if (Array.isArray(raw?.artists)) {
    const names = raw.artists
      .map((artist) => (typeof artist?.name === "string" ? artist.name.trim() : ""))
      .filter(Boolean);
    if (names.length > 0) return decodeHtmlEntities(names.join(", "));
  }
  const mapSource = raw?.more_info?.artistMap ?? (typeof raw?.artists === "object" && !Array.isArray(raw?.artists) ? raw.artists : undefined);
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
    return isPrivateHost(new URL(urlString).hostname);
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

function getSaavnHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function isCdnHostDegraded(rawUrl: string): boolean {
  const host = getSaavnHost(rawUrl);
  if (!host) return false;
  const health = cdnHostHealth.get(host);
  return Boolean(health && Date.now() < health.degradedUntil);
}

function recordCdnHostResult(rawUrl: string, usable: boolean): void {
  const host = getSaavnHost(rawUrl);
  if (!host) return;
  if (usable) {
    cdnHostHealth.delete(host);
    return;
  }
  const prev = cdnHostHealth.get(host) ?? { consecutiveFailures: 0, degradedUntil: 0 };
  const nextFailures = prev.consecutiveFailures + 1;
  cdnHostHealth.set(host, {
    consecutiveFailures: nextFailures,
    degradedUntil: nextFailures >= CDN_HOST_FAILURE_THRESHOLD ? Date.now() + CDN_HOST_COOLDOWN_MS : prev.degradedUntil,
  });
}

function raceWithAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new Error("Request aborted"));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new Error("Request aborted"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      }
    );
  });
}

async function verifyPlayableSaavnMedia(url: string, signal: AbortSignal): Promise<{ usable: boolean; mimeType: string }> {
  if (signal.aborted) throw new Error("Request aborted");
  const now = Date.now();
  const cached = verifiedMediaCache.get(url);
  if (cached) {
    const ttl = cached.usable ? VERIFIED_MEDIA_TTL_MS : FAILED_MEDIA_TTL_MS;
    if (now - cached.cachedAt < ttl) {
      return { usable: cached.usable, mimeType: cached.mimeType };
    }
    verifiedMediaCache.delete(url);
  }
  const existing = inFlightMediaChecks.get(url);
  if (existing) return raceWithAbort(existing, signal);

  const probe = (async () => {
    const child = new AbortController();
    const timer = setTimeout(() => child.abort(), VERIFY_MEDIA_TIMEOUT_MS);
    try {
      const media = await mediaFetch(url, { signal: child.signal, headers: { Range: "bytes=0-1023" } });
      const mimeType = media.headers.get("content-type") || "";
      const usable = (media.status === 200 || media.status === 206) && /^(audio\/|video\/mp4)/i.test(mimeType);
      await media.body?.cancel();
      if (verifiedMediaCache.size >= 80) verifiedMediaCache.delete(verifiedMediaCache.keys().next().value!);
      verifiedMediaCache.set(url, { usable, mimeType, cachedAt: Date.now() });
      recordCdnHostResult(url, usable);
      return { usable, mimeType };
    } catch (error) {
      recordCdnHostResult(url, false);
      throw error;
    } finally {
      clearTimeout(timer);
      inFlightMediaChecks.delete(url);
    }
  })();
  inFlightMediaChecks.set(url, probe);
  return raceWithAbort(probe, signal);
}

function parseSearchResultsPayload(payload: unknown): RawSaavnSongPayload[] {
  const root = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
  const data = root?.data && typeof root.data === "object" ? (root.data as Record<string, unknown>) : null;
  const dataSongs = data?.songs && typeof data.songs === "object" ? (data.songs as Record<string, unknown>) : null;
  const rootSongs = root?.songs && typeof root.songs === "object" ? (root.songs as Record<string, unknown>) : null;
  return (
    [
      data?.results,
      dataSongs?.results,
      data?.songs,
      root?.results,
      rootSongs?.results,
      root?.songs,
      root?.data,
    ].find(Array.isArray) as RawSaavnSongPayload[] | undefined
  ) || [];
}

/** One bounded search + media check; no background source replacement while audio plays. */
export async function preferredJioSaavnStream(
  song: Song,
  videoId: string,
  signal?: AbortSignal
): Promise<YouTubeStream | null> {
  if (signal?.aborted) return null;
  const queries = buildJioSaavnSearchQueries(song);
  if (!queries.length) return null;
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
    const query = queries[0];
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
      const candidate = buildFallbackCandidateSong(raw);
      if (!verifyJioSaavnCandidate(song, candidate).matched) continue;
      const source = resolveAudioStreamWithQuality(raw.downloadUrl, "high");
      if (!source || source.bitrate < 256 || !isSafeSaavnMediaUrl(source.url)) continue;
      const { usable, mimeType } = await verifyPlayableSaavnMedia(source.url, controller.signal);
      if (!usable) continue;
      negativeMissCache.delete(missKey);
      const stream: YouTubeStream = { videoId, url: source.url, headers: {}, expiresAt: Date.now() + 5 * 60_000,
        bitrate: source.bitrate * 1000, codec: "", mimeType, clientProfile: "JIOSAAVN",
        resolutionId: `jiosaavn:${raw.id}`, durationSeconds: candidate.duration };
      const hitKey = qualityCacheKey(song, "high");
      if (fallbackHitCache.size >= 60) fallbackHitCache.delete(fallbackHitCache.keys().next().value!);
      fallbackHitCache.set(hitKey, { stream, cachedAt: Date.now() });
      return stream;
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

function parseCandidatePlayCount(raw: RawSaavnSongPayload | null | undefined): number {
  const count = Number(raw?.playCount ?? raw?.play_count);
  return Number.isFinite(count) && count > 0 ? count : 0;
}

function buildFallbackCandidateSong(raw: RawSaavnSongPayload | null | undefined): Song {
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
  return verifyJioSaavnCandidate(song, candidate, bitrate, playCount).score;
}

function parseHydratedSongsPayload(payload: unknown): RawSaavnSongPayload[] {
  const root = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
  if (Array.isArray(root?.data)) return root.data as RawSaavnSongPayload[];
  const dataObj = root?.data && typeof root.data === "object" ? (root.data as Record<string, unknown>) : null;
  if (Array.isArray(dataObj?.songs)) return dataObj.songs as RawSaavnSongPayload[];
  if (Array.isArray(root?.songs)) return root.songs as RawSaavnSongPayload[];
  if (Array.isArray(payload)) return payload as RawSaavnSongPayload[];
  return [];
}

async function hydrateJioSaavnSongIds(ids: string[], signal: AbortSignal): Promise<RawSaavnSongPayload[]> {
  if (ids.length === 0 || signal.aborted) return [];
  const primarySongsBase = buildAppApiUrl("/songs");
  const endpointCandidates = [primarySongsBase];
  if (!primarySongsBase.includes(DEFAULT_API_HOST)) {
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
  results: RawSaavnSongPayload[],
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
    const verdict = verifyJioSaavnCandidate(song, candidate);
    if (!verdict.matched) continue;
    const source = resolveAudioStreamWithQuality(raw?.downloadUrl, resolvedQuality);
    if (!source || source.bitrate <= 0 || !isSafeSaavnMediaUrl(source.url)) continue;
    ranked.push({
      rawId: String(raw?.id || ""),
      url: source.url,
      bitrate: source.bitrate,
      duration: candidate.duration,
      score: scoreOfficialFallbackCandidate(song, candidate, source.bitrate, parseCandidatePlayCount(raw)),
    });
  }

  ranked.sort((left, right) => {
    const leftDegraded = Number(isCdnHostDegraded(left.url));
    const rightDegraded = Number(isCdnHostDegraded(right.url));
    if (leftDegraded !== rightDegraded) return leftDegraded - rightDegraded;
    return right.score - left.score;
  });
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
  if (results.length > 0) {
    if (recentDirectSearchCache.size >= 40) {
      recentDirectSearchCache.delete(recentDirectSearchCache.keys().next().value!);
    }
    recentDirectSearchCache.set(normalizedQuery, { results, cachedAt: Date.now() });
  }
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
): Promise<{ results: RawSaavnSongPayload[]; transientError: boolean }> {
  const normalizedQuery = query.trim().toLowerCase();
  if (useSharedSearchCache && normalizedQuery) {
    const cached = recentSearchResultsCache.get(normalizedQuery);
    if (cached && Date.now() - cached.cachedAt < SEARCH_RESULT_SHARE_TTL_MS) {
      return { results: cached.results, transientError: false };
    }
  }

  const primarySearchBase = buildAppApiUrl("/search/songs");
  const endpointCandidates = [primarySearchBase];
  if (allowProductionBackup && !primarySearchBase.includes(DEFAULT_API_HOST)) {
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
      if (normalizedQuery && results.length > 0) {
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
export async function verifyAndPlayJioSaavnForYouTube(
  song: Song,
  videoId: string,
  quality = "high",
  signal?: AbortSignal
): Promise<YouTubeStream | null> {
  if (signal?.aborted) return null;
  const queries = buildJioSaavnSearchQueries(song);
  if (!queries.length) return null;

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
    let anyCleanSearchSucceeded = false;

    const recordHit = (stream: YouTubeStream): YouTubeStream => {
      fallbackMissCache.delete(missKey);
      if (fallbackHitCache.size >= 60) fallbackHitCache.delete(fallbackHitCache.keys().next().value!);
      fallbackHitCache.set(missKey, { stream, cachedAt: Date.now() });
      recordVerifiedSaavnId(videoId, stream.resolutionId);
      return stream;
    };

    // Fast path: skip search completely if we already verified a JioSaavn ID for this videoId.
    await ensureVerifiedSaavnIdsLoaded();
    const rememberedId = verifiedSaavnIdMap.get(videoId);
    if (rememberedId && !controller.signal.aborted) {
      const hydrated = await hydrateJioSaavnSongIds([rememberedId], controller.signal);
      if (hydrated.length > 0 && !controller.signal.aborted) {
        const directStream = await pickVerifiedStreamFromResults(hydrated, song, videoId, resolvedQuality, controller.signal);
        if (directStream) return recordHit(directStream);
      }
      if (!controller.signal.aborted) {
        deleteVerifiedSaavnId(videoId);
      }
    }

    for (const query of queries) {
      if (controller.signal.aborted) return null;
      const matchedStream = await firstNonNullResult<YouTubeStream>(
        [
          async (taskSignal) => {
            const { results, transientError } = await fetchJioSaavnSearchResults(query, taskSignal, 15, true, true);
            if (!transientError && !controller.signal.aborted) anyCleanSearchSucceeded = true;
            if (!results.length || taskSignal.aborted) return null;
            return pickVerifiedStreamFromResults(results, song, videoId, resolvedQuality, taskSignal);
          },
          async (taskSignal) => {
            const directResult = await resolveDirectSingleQuery(query, song, videoId, resolvedQuality, taskSignal);
            if (directResult.cleanSearchCompleted && !controller.signal.aborted) anyCleanSearchSucceeded = true;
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

/** Single unified JioSaavn-first entry point (verified match + CDN check). */
export const fallbackToJioSaavnStream = verifyAndPlayJioSaavnForYouTube;
export const resolveBestJioSaavnStream = verifyAndPlayJioSaavnForYouTube;

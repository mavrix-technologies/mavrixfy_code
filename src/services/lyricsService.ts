import AsyncStorage from "@react-native-async-storage/async-storage";
import { isPrivateHost } from "@/lib/apiUrlPolicy";
import {
  getCoreTrackTitle,
  hasRomanizedLyrics,
  parseLrc,
  parsePlainText,
  parseTtml,
  sanitizeArtistName,
  sanitizeTrackTitle,
  type LyricLine,
  type LyricWord,
} from "./lyricsParser";

export {
  getCoreTrackTitle,
  parseLrc,
  parsePlainText,
  parseTtml,
  sanitizeArtistName,
  sanitizeTrackTitle,
  type LyricLine,
  type LyricWord,
};
export interface LyricsResult {
  synced: boolean;
  lines: LyricLine[];
  plainLyrics?: string;
  provider: "apple" | "lrclib" | "lyricsplus" | "none";
  trackName?: string;
  artistName?: string;
}

export interface FetchSongParams {
  id?: string;
  title: string;
  artist?: string;
  album?: string;
  duration?: number;
}

const STORAGE_KEY = "@mavrixfy_lyrics_cache_v7_romanized";
const MAX_PERSISTENT_ENTRIES = 120;
const NEGATIVE_CACHE_TTL_MS = 60_000;
const MAX_LOOKUP_DURATION_MS = 8_000;
const memoryCache = new Map<string, LyricsResult>();
const pendingRequests = new Map<string, Promise<LyricsResult>>();
const negativeCacheUntil = new Map<string, number>();
let persistentCacheLoad: Promise<void> | null = null;
let persistentCacheWrite: Promise<void> = Promise.resolve();

async function loadPersistentCache(): Promise<void> {
  if (!persistentCacheLoad) {
    persistentCacheLoad = (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed: Record<string, LyricsResult> = JSON.parse(raw);
          if (parsed && typeof parsed === "object") {
            for (const [k, v] of Object.entries(parsed).slice(-MAX_PERSISTENT_ENTRIES)) {
              if (v && Array.isArray(v.lines) && v.lines.length > 0) memoryCache.set(k, v);
            }
          }
        }
      } catch {}
    })();
  }
  await persistentCacheLoad;
}

function persistLyricsEntry(key: string, result: LyricsResult): Promise<void> {
  memoryCache.delete(key);
  memoryCache.set(key, result);
  while (memoryCache.size > MAX_PERSISTENT_ENTRIES) memoryCache.delete(memoryCache.keys().next().value!);
  // Concurrent lookups must not overwrite one another's persisted song entry.
  // Snapshot inside the queue, avoiding a storage read per completed lookup.
  persistentCacheWrite = persistentCacheWrite.then(async () => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(memoryCache)));
  }).catch(() => {});
  return persistentCacheWrite;
}

function lyricsCacheKey(song: FetchSongParams): string {
  const normalized = (value: string) => sanitizeTrackTitle(value).toLowerCase().replace(/\s+/g, " ").trim();
  const durationBucket = song.duration && song.duration > 0 ? Math.round(song.duration / 5) * 5 : 0;
  return [normalized(song.title), normalized(song.artist || ""), normalized(song.album || ""), durationBucket].join("|");
}


/**
 * Fetch word-synced Apple Music TTML lyrics via Bini catalogue + lrc.red.
 * Returns null if no match or TTML cannot be parsed.
 */
async function fetchFromBini(
  title: string,
  artist: string,
  durationSeconds?: number,
  timeoutMs = 4500
): Promise<LyricsResult | null> {
  if (!title) return null;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const params = new URLSearchParams({ track: title });
    if (artist) params.set("artist", sanitizeArtistName(artist));
    if (durationSeconds && durationSeconds > 0) params.set("duration", String(Math.round(durationSeconds)));

    const searchUrl = `https://lyrics-api.binimum.org/?${params.toString()}`;
    const searchRes = await fetch(searchUrl, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
      },
    });
    if (!searchRes.ok) return null;

    const searchData = await searchRes.json();
    const results: Record<string, unknown>[] = Array.isArray(searchData?.results) ? searchData.results : [];
    if (results.length === 0) return null;

    const ranked = results
      .filter((result) => typeof result.lyricsUrl === "string")
      .map((result) => ({
        result,
        score: scoreLyricsCandidate(
          String(result.track_name || ""),
          String(result.artist_name || ""),
          "",
          Number(result.duration) || 0,
          title,
          artist,
          "",
          durationSeconds
        ) + (result.timing_type === "word" ? 1 : 0),
      }))
      .filter((candidate) => candidate.score >= 7)
      .sort((a, b) => b.score - a.score);
    let original: LyricsResult | null = null;
    for (const { result: hit } of ranked.slice(0, 3)) {
      if (controller.signal.aborted) break;
      if (typeof hit.lyricsUrl !== "string") continue;
      try {
        const documentUrl = new URL(hit.lyricsUrl);
        if (documentUrl.protocol !== "https:" || documentUrl.username || documentUrl.password ||
            !documentUrl.hostname || isPrivateHost(documentUrl.hostname)) continue;
        const ttmlRes = await fetch(documentUrl.href, {
          signal: controller.signal,
          headers: { Accept: "text/xml, application/xml, */*" },
        });
        if (!ttmlRes.ok) continue;
        const lines = parseTtml(await ttmlRes.text());
        if (!lines.length) continue;
        const result: LyricsResult = {
          synced: true,
          lines,
          provider: "apple",
          trackName: String(hit.track_name || title),
          artistName: String(hit.artist_name || artist),
        };
        if (hasRomanizedLyrics(lines)) return result;
        original ||= result;
      } catch {
        if (controller.signal.aborted) break;
      }
    }
    return original;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }

}

function normalizeLyricsMatch(value: string): string {
  return sanitizeTrackTitle(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s'’.,!?:;()\[\]{}_/-]+/g, "");
}

function scoreLyricsCandidate(
  candidateTitle: string,
  candidateArtist: string,
  candidateAlbum: string,
  candidateDuration: number,
  title: string,
  artist: string,
  album: string,
  duration?: number
): number {
  const expectedTitle = normalizeLyricsMatch(title);
  const actualTitle = normalizeLyricsMatch(candidateTitle);
  if (!expectedTitle || !actualTitle) return Number.NEGATIVE_INFINITY;

  let score = 0;
  if (actualTitle === expectedTitle) score += 6;
  else if (
    (actualTitle.includes(expectedTitle) || expectedTitle.includes(actualTitle)) &&
    Math.min(actualTitle.length, expectedTitle.length) / Math.max(actualTitle.length, expectedTitle.length) >= 0.85
  ) score += 4;
  else return Number.NEGATIVE_INFINITY;

  const artists = (value: string) => value.split(/[,;&/|]/).map(normalizeLyricsMatch).filter(Boolean);
  const expectedArtists = artists(artist);
  const actualArtists = artists(candidateArtist);
  if (expectedArtists.length) {
    const actualArtistSet = new Set(actualArtists);
    const matching = expectedArtists.filter(expected => actualArtistSet.has(expected));
    if (!matching.length) return Number.NEGATIVE_INFINITY;
    // Retain collaborators: a compilation with only the lead artist must not
    // outrank the matching soundtrack recording with all credited performers.
    score += 2 + 2 * matching.length / expectedArtists.length;
    if (matching.length === expectedArtists.length && actualArtists.length === expectedArtists.length) score += 1;
  }

  const expectedAlbum = normalizeLyricsMatch(album);
  const actualAlbum = normalizeLyricsMatch(candidateAlbum);
  if (expectedAlbum && actualAlbum === expectedAlbum) score += 1;

  if (duration && duration > 0 && candidateDuration > 0) {
    const difference = Math.abs(duration - candidateDuration);
    if (difference > 12) return Number.NEGATIVE_INFINITY;
    if (difference <= 2) score += 2;
    else if (difference <= 8) score += 1;
  }
  return score;
}

async function queryLrclib(
  title: string,
  artist: string,
  album: string,
  timeoutMs = 3500
): Promise<Record<string, unknown>[] | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const params = new URLSearchParams({ track_name: title });
    if (artist) params.set("artist_name", sanitizeArtistName(artist));
    if (album) params.set("album_name", album);
    const response = await fetch(`https://lrclib.net/api/search?${params.toString()}`, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "Mavrixfy-App/1.0 (https://mavrixtechnologies.online)",
      },
    });
    if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return null;
    const data: unknown = await response.json();
    return Array.isArray(data) ? data.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object")) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

function processLrclibItem(item: Record<string, unknown>, allowOriginal = false): LyricsResult | null {
  if (item.instrumental === true) return null;

  const syncedLyrics = typeof item.syncedLyrics === "string" ? item.syncedLyrics : "";
  const lines = parseLrc(syncedLyrics);
  if (lines.length > 0 && (allowOriginal || hasRomanizedLyrics(lines))) {
    return {
      synced: true,
      lines,
      plainLyrics: typeof item.plainLyrics === "string" ? item.plainLyrics : undefined,
      provider: "lrclib",
      trackName: String(item.trackName || item.name || ""),
      artistName: String(item.artistName || ""),
    };
  }

  const plainLyrics = typeof item.plainLyrics === "string" ? item.plainLyrics : "";
  const plainLines = parsePlainText(plainLyrics);
  return plainLines.length > 0 && (allowOriginal || hasRomanizedLyrics(plainLines)) ? {
    synced: false,
    lines: plainLines,
    plainLyrics,
    provider: "lrclib",
    trackName: String(item.trackName || item.name || ""),
    artistName: String(item.artistName || ""),
  } : null;
}

async function fetchFromLrclib(
  title: string,
  artist: string,
  album: string,
  duration?: number,
  timeoutMs = 3500
): Promise<LyricsResult | null> {
  if (!title) return null;
  const items = await queryLrclib(title, artist, album, timeoutMs);
  if (!items?.length) return null;

  const ranked = items
    .map((item) => ({
      item,
      score: scoreLyricsCandidate(
        String(item.trackName || item.name || ""),
        String(item.artistName || ""),
        String(item.albumName || ""),
        Number(item.duration) || 0,
        title,
        artist,
        album,
        duration
      ),
    }))
    .filter((candidate) => candidate.score >= (artist ? 8 : 6))
    .sort((a, b) => {
      if (a.score !== b.score) return b.score - a.score;
      return Number(Boolean(b.item.syncedLyrics)) - Number(Boolean(a.item.syncedLyrics));
    });

  for (const candidate of ranked) {
    const result = processLrclibItem(candidate.item);
    if (result) return result;
  }
  return ranked.map(candidate => processLrclibItem(candidate.item, true)).find(Boolean) || null;
}
/** Extra word-timed source used when the matched providers only have another script. */
async function fetchRomanizationSource(song: FetchSongParams, timeoutMs: number): Promise<LyricsResult | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const params = new URLSearchParams({ title: song.title, artist: sanitizeArtistName(song.artist || "") });
    if (song.album) params.set("album", song.album);
    if (song.duration) params.set("duration", String(Math.round(song.duration)));
    const response = await fetch(`https://lyricsplus.binimum.org/v2/lyrics/get?${params}`, { signal: controller.signal });
    if (!response.ok) return null;
    const data = await response.json();
    const metadata = data?.metadata;
    if (!metadata || !Array.isArray(data.lyrics)) return null;
    const duration = String(metadata.totalDuration || "0").split(":").reduce((total, part) => total * 60 + Number(part), 0);
    if (scoreLyricsCandidate(String(metadata.title || ""), String(metadata.artist || ""), String(metadata.album || ""),
      duration, song.title, song.artist || "", song.album || "", song.duration) < (song.artist ? 8 : 6)) return null;
    const lines: LyricLine[] = [];
    for (const line of data.lyrics) {
      if (typeof line?.text !== "string" || !line.text.trim() || !Number.isFinite(line.time) || line.time < 0) continue;
      const words: LyricWord[] = [];
      let previousText = "";
      if (Array.isArray(line.syllabus)) for (const word of line.syllabus) {
        if (word?.isBackground || typeof word?.text !== "string" || !word.text.trim() ||
          !Number.isFinite(word.time) || !Number.isFinite(word.duration) || word.time < 0 || word.duration <= 0) continue;
        words.push({ text: word.text.trim(), start: word.time / 1000, end: (word.time + word.duration) / 1000,
          joinedWithPrev: words.length > 0 && !/\s$/.test(previousText) && !/^\s/.test(word.text) });
        previousText = word.text;
      }
      const completeWords = words.map(word => word.text).join("").replace(/\s/g, "") === line.text.replace(/\s/g, "");
      lines.push({ time: line.time / 1000, text: line.text.trim(),
        duration: Number.isFinite(line.duration) && line.duration > 0 ? line.duration / 1000 : undefined,
        words: words.length && completeWords ? words : undefined });
    }
    return lines.length ? { synced: true, lines, provider: "lyricsplus", trackName: metadata.title, artistName: metadata.artist } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/** Convert text only; never distribute line timing over newly generated words. */
async function romanizeLyrics(result: LyricsResult, timeoutMs: number): Promise<LyricsResult | null> {
  if (hasRomanizedLyrics(result.lines)) return result;
  const units: string[] = [];
  for (const line of result.lines) {
    if (line.isBreak) continue;
    if (line.words?.length) units.push(...line.words.map(word => word.text));
    else units.push(line.text);
  }
  if (!units.length || units.some(text => /[\r\n]/.test(text))) return null;
  // Repeated choruses/words need only one conversion and share exactly the same spelling.
  const unique = [...new Set(units)];
  const params = new URLSearchParams({ client: "gtx", sl: "auto", tl: "en", dt: "rm", q: unique.join("\n") });
  if (params.toString().length > 14000) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`https://translate.googleapis.com/translate_a/single?${params}`, { signal: controller.signal });
    if (!response.ok) return null;
    const data = await response.json();
    // dt=rm places source romanization in slot 3, never the English translation.
    if (!Array.isArray(data?.[0])) return null;
    const chunks = data[0].map((segment: unknown) => Array.isArray(segment) && typeof segment[3] === "string" ? segment[3] : null);
    if (chunks.some((chunk: string | null) => chunk === null)) return null;
    const converted: string[] = chunks.join("").trim().split(/\r?\n/).map((text: string) => text.trim());
    if (converted.length !== unique.length || converted.some(text => !text)) return null;
    const byText = new Map(unique.map((text, index) => [text, converted[index]]));
    const lines = result.lines.map(line => {
      if (line.isBreak) return line;
      if (!line.words?.length) return { ...line, text: byText.get(line.text)! };
      const words = line.words.map(word => ({ ...word, text: byText.get(word.text)! }));
      const text = words.map((word, index) => `${index && !word.joinedWithPrev ? " " : ""}${word.text}`).join("");
      return { ...line, words, text };
    });
    if (!hasRomanizedLyrics(lines)) return null;
    return { ...result, lines, plainLyrics: result.synced ? undefined : lines.map(line => line.text).join("\n") };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
// ─── Lyrics lookup ─────────────────────────────────────────────────────────────

async function fetchLyrics(song: FetchSongParams, cacheKey: string): Promise<LyricsResult> {
  await loadPersistentCache();
  const cached = memoryCache.get(cacheKey);
  if (cached) return cached;

  const negativeUntil = negativeCacheUntil.get(cacheKey) || 0;
  if (negativeUntil > Date.now()) return { synced: false, lines: [], provider: "none" };
  negativeCacheUntil.delete(cacheKey);

  const title = sanitizeTrackTitle(song.title) || song.title.trim();
  const coreTitle = getCoreTrackTitle(title);
  const artist = (song.artist || "").trim();
  const album = sanitizeTrackTitle(song.album || "");
  const deadline = Date.now() + MAX_LOOKUP_DURATION_MS;
  const remaining = () => Math.max(0, deadline - Date.now());
  // A line-only match must not prevent a real word-timed match from being tried.
  // Start both providers together so a failed TTML endpoint doesn't delay fallback.
  const [rich, fallback] = await Promise.all([
    fetchFromBini(title, artist, song.duration, Math.min(4500, remaining())),
    fetchFromLrclib(title, artist, album, song.duration, Math.min(3500, remaining())),
  ]);
  const hasWords = (value: LyricsResult | null) => value?.lines.some(line => line.words?.some(word => word.end > word.start));
  const romanRich = rich && hasRomanizedLyrics(rich.lines) ? rich : null;
  const romanFallback = fallback && hasRomanizedLyrics(fallback.lines) ? fallback : null;
  let original = rich || fallback;
  let result = hasWords(romanRich) ? romanRich : romanFallback?.synced ? romanFallback : romanRich || romanFallback;

  if (!hasWords(result) && coreTitle && coreTitle !== title && remaining() > 0) {
    const [coreRich, coreFallback] = await Promise.all([
      fetchFromBini(coreTitle, artist, song.duration, Math.min(4500, remaining())),
      result ? Promise.resolve(null) : fetchFromLrclib(coreTitle, artist, album, song.duration, Math.min(3500, remaining())),
    ]);
    const romanCoreRich = coreRich && hasRomanizedLyrics(coreRich.lines) ? coreRich : null;
    const romanCoreFallback = coreFallback && hasRomanizedLyrics(coreFallback.lines) ? coreFallback : null;
    if (hasWords(romanCoreRich)) result = romanCoreRich;
    else if (!result) result = romanCoreFallback?.synced ? romanCoreFallback : romanCoreRich || romanCoreFallback;
    original ||= coreRich || coreFallback;
  }

  if (!result && original && remaining() > 0) {
    const extra = await fetchRomanizationSource({ ...song, title, artist, album }, Math.min(2000, remaining()));
    const source = extra && (hasWords(extra) || !hasWords(original)) ? extra : original;
    if (remaining() > 0) result = await romanizeLyrics(source, Math.min(2500, remaining()));
  }

  if (result?.lines.length) {
    negativeCacheUntil.delete(cacheKey);
    void persistLyricsEntry(cacheKey, result);
    return result;
  }

  negativeCacheUntil.set(cacheKey, Date.now() + NEGATIVE_CACHE_TTL_MS);
  while (negativeCacheUntil.size > MAX_PERSISTENT_ENTRIES) negativeCacheUntil.delete(negativeCacheUntil.keys().next().value!);
  return { synced: false, lines: [], provider: "none" };
}

export async function getSongLyrics(song: FetchSongParams): Promise<LyricsResult> {
  if (!song?.title?.trim()) return { synced: false, lines: [], provider: "none" };

  const cacheKey = lyricsCacheKey(song);
  const cached = memoryCache.get(cacheKey);
  if (cached) return cached;
  if ((negativeCacheUntil.get(cacheKey) || 0) > Date.now()) {
    return { synced: false, lines: [], provider: "none" };
  }

  const pending = pendingRequests.get(cacheKey);
  if (pending) return pending;

  const request = fetchLyrics(song, cacheKey).finally(() => {
    pendingRequests.delete(cacheKey);
  });
  pendingRequests.set(cacheKey, request);
  return request;
}

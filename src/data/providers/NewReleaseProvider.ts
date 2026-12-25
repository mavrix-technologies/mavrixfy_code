import { decodeHtmlEntities } from "@/utils/stringUtils";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { buildAppApiUrl } from "@/lib/api-config";
import { sortedCopy } from "@/lib/arrayUtils";
import { getBestAudioUrl,getBestImageUrl,type JioSaavnImage,type Song } from "@/lib/musicData";
import { INDIA_COUNTRY_CODE, normalizeMusicLanguages, type MusicLanguageId } from "@/lib/musicLanguages";
import { getSettings } from "@/lib/storage";
import { fetchJsonStrict } from "@/utils/asyncUtils";
import { getCurrentYear, isCompilationAlbum, isLikelyNewReleaseSong } from "./homeFreshness";

const DAILY_NEW_RELEASE_CACHE_KEY = "@mavrixfy_daily_new_release_songs_v7";
const DEFAULT_LIMIT = 24;

const LANGUAGE_NEW_RELEASE_QUERIES: Record<MusicLanguageId, (year: number) => readonly string[]> = {
  hindi: (year) => [
    `latest bollywood songs ${year}`,
    `new hindi movie songs ${year}`,
    `t-series new songs ${year}`,
    `zee music company new songs ${year}`,
    `yrf new songs ${year}`,
    `trending hindi songs ${year}`,
    `saregama new songs ${year}`,
    `sony music india new songs ${year}`,
  ],
  punjabi: (year) => [
    `latest punjabi songs ${year}`,
    `new punjabi hits ${year}`,
    `trending punjabi songs ${year}`,
    `speed records new songs ${year}`,
  ],
  english: (year) => [
    `latest english pop songs ${year}`,
    `top english hits india ${year}`,
    `new international hits ${year}`,
  ],
  tamil: (year) => [
    `latest tamil movie songs ${year}`,
    `new tamil songs ${year}`,
    `trending tamil hits ${year}`,
  ],
  telugu: (year) => [
    `latest telugu movie songs ${year}`,
    `new telugu songs ${year}`,
    `trending telugu hits ${year}`,
  ],
  marathi: (year) => [`latest marathi songs ${year}`, `new marathi hits ${year}`],
  bengali: (year) => [`latest bengali songs ${year}`, `new bangla hits ${year}`],
  malayalam: (year) => [`latest malayalam movie songs ${year}`, `new malayalam hits ${year}`],
  kannada: (year) => [`latest kannada movie songs ${year}`, `new kannada hits ${year}`],
  gujarati: (year) => [`latest gujarati songs ${year}`, `new gujarati hits ${year}`],
  bhojpuri: (year) => [`latest bhojpuri songs ${year}`, `new bhojpuri hits ${year}`],
};

const getNewReleaseQueries = (year: number, preferredLanguages: readonly MusicLanguageId[]): string[] => {
  const out: string[] = [];
  const seen = new Set<string>();
  const buckets = preferredLanguages.map((lang) => LANGUAGE_NEW_RELEASE_QUERIES[lang]?.(year) ?? []);
  const maxLen = Math.max(1, ...buckets.map((bucket) => bucket.length));
  for (let i = 0; i < maxLen; i += 1) {
    for (const bucket of buckets) {
      const q = bucket[i];
      if (!q || seen.has(q)) continue;
      seen.add(q);
      out.push(q);
    }
  }
  return out;
};

const getNewReleaseAlbumQueries = (year: number, preferredLanguages: readonly MusicLanguageId[]): string[] =>
  preferredLanguages.slice(0, 4).flatMap((lang) => [
    `new ${lang} songs ${year}`,
    `latest ${lang} album ${year}`,
  ]);

const OFFICIAL_LABEL_TERMS = [
  "t-series",
  "tseries",
  "yrf",
  "yash raj",
  "zee music",
  "saregama",
  "sony music",
  "tips",
  "panorama music",
  "universal music",
  "warner music",
  "times music",
  "hitz music",
  "venus",
  "eros music",
  "eros now",
  "jjust music",
  "maddock",
  "desi music factory",
  "white hill",
  "speed records",
  "dharma",
  "excel entertainment",
  "svf",
] as const;

const NON_MOVIE_RELEASE_PATTERN =
  /\b(devotional|bhakti|bhajan|chalisa|hanuman|ram|shri|siya|ayodhya|shivratri|shiv|aarti|mantra|stotra|stuti|laxmi|mahalaxmi|alakh|niranjan|classical|learn|practice|web series|series|season|episode|tv|event song|insta mix|remix|cover|slowed|nightcore|8d|instrumental|karaoke|lofi)\b/i;

type DailySongCache = {
  dateKey: string;
  songs: Song[];
};

type NewReleaseSongCandidate = {
  song: Song;
  albumKey: string;
  officialScore: number;
  movieScore: number;
  resultRank: number;
};

type NewReleaseAlbumCandidate = {
  id: string;
  name: string;
  year: number;
  language: string;
  resultRank: number;
};

export type DailyNewReleaseSongOptions = {
  forceRefresh?: boolean;
  limit?: number;
  signal?: AbortSignal;
  preferredLanguages?: readonly string[];
};

export async function clearDailyNewReleaseSongCache(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const targetKeys = keys.filter((key) => key.startsWith(DAILY_NEW_RELEASE_CACHE_KEY));
    if (targetKeys.length > 0) {
      await AsyncStorage.multiRemove(targetKeys);
    }
  } catch {
    await AsyncStorage.removeItem(DAILY_NEW_RELEASE_CACHE_KEY).catch(() => undefined);
  }
}

function getTodayKey(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function cleanText(value: unknown): string {
  return decodeHtmlEntities(String(value || "")).trim();
}

function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/&quot;/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

type RawRecord = Record<string, unknown>;

function asRecord(value: unknown): RawRecord | null {
  return value && typeof value === "object" ? (value as RawRecord) : null;
}

function unwrapSongResults(payload: unknown): RawRecord[] {
  const root = asRecord(payload);
  const data = asRecord(root?.data);
  const dataSongs = asRecord(data?.songs);
  const rootSongs = asRecord(root?.songs);
  const candidates = [
    data?.results,
    dataSongs?.results,
    data?.songs,
    root?.results,
    rootSongs?.results,
    root?.songs,
    root?.data,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate as RawRecord[];
  }
  return [];
}

function unwrapAlbumResults(payload: unknown): RawRecord[] {
  const root = asRecord(payload);
  const data = asRecord(root?.data);
  const dataAlbums = asRecord(data?.albums);
  const rootAlbums = asRecord(root?.albums);
  const candidates = [
    data?.results,
    dataAlbums?.results,
    data?.albums,
    root?.results,
    rootAlbums?.results,
    root?.albums,
    root?.data,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate as RawRecord[];
  }
  return [];
}

function getImageList(value: unknown): JioSaavnImage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item as { quality?: unknown; url?: unknown; link?: unknown };
    const url = cleanText(record.url || record.link);
    if (!url) return [];
    return [
      {
        quality: cleanText(record.quality),
        url,
      },
    ];
  });
}


function getArtistName(raw: RawRecord | null | undefined): string {
  const primaryArtists = cleanText(raw?.primaryArtists || raw?.primary_artists);
  if (primaryArtists) return primaryArtists;

  const artistsObj = asRecord(raw?.artists);
  const primary = Array.isArray(artistsObj?.primary) ? artistsObj.primary : [];
  const primaryNames = primary.flatMap((artist) => {
    const name = cleanText(asRecord(artist)?.name);
    return name ? [name] : [];
  });
  if (primaryNames.length > 0) return primaryNames.join(", ");

  const all = Array.isArray(artistsObj?.all) ? artistsObj.all : [];
  const allNames = all.flatMap((artist) => {
    const name = cleanText(asRecord(artist)?.name);
    return name ? [name] : [];
  });
  return allNames.length > 0 ? Array.from(new Set(allNames)).slice(0, 3).join(", ") : "Unknown Artist";
}

function getOfficialScore(label: string, copyright: string): number {
  const text = `${label} ${copyright}`.toLowerCase();
  let score = label ? 18 : 0;
  if (copyright.includes("℗") || copyright.includes("©")) score += 18;
  for (const term of OFFICIAL_LABEL_TERMS) {
    if (text.includes(term)) score += 70;
  }
  return score;
}

function getMovieScore(title: string, album: string): number {
  const titleKey = normalizeKey(title);
  const albumKey = normalizeKey(album);
  if (!albumKey || albumKey === titleKey || /^\d{4}$/.test(albumKey)) return 0;

  const titleHasMovieSource = /\bfrom\s+["“(]?/i.test(title);
  if (isCompilationAlbum(album) && !titleHasMovieSource) return 0;

  const wordCount = albumKey.split(/\s+/).filter(Boolean).length;
  let score = wordCount >= 2 ? 58 : 24;
  if (titleHasMovieSource || /\b(movie|film|soundtrack|ost)\b/i.test(album)) score += 30;
  return score;
}

function normalizeAlbumCandidate(
  raw: RawRecord | null | undefined,
  resultRank: number,
  allowedLanguages: ReadonlySet<string>
): NewReleaseAlbumCandidate | null {
  const id = cleanText(raw?.id || raw?.albumId || raw?.albumid || raw?._id);
  const name = cleanText(raw?.name || raw?.title);
  if (!id || !name) return null;

  const language = cleanText(raw?.language || raw?.lang).toLowerCase();
  if (language && !allowedLanguages.has(language)) return null;

  const year = Number.parseInt(cleanText(raw?.year), 10);
  if (year !== getCurrentYear() && year !== getCurrentYear() - 1) return null;
  if (isCompilationAlbum(name) || NON_MOVIE_RELEASE_PATTERN.test(name)) return null;

  return {
    id,
    name,
    year,
    language,
    resultRank,
  };
}

function normalizeNewReleaseCandidate(
  raw: RawRecord | null | undefined,
  resultRank: number,
  allowedLanguages: ReadonlySet<string>
): NewReleaseSongCandidate | null {
  const type = cleanText(raw?.type).toLowerCase();
  if (type && type !== "song") return null;

  const id = cleanText(raw?.id || raw?.songid || raw?.songId || raw?._id);
  const title = cleanText(raw?.name || raw?.title || raw?.song);
  if (!id || !title) return null;

  const downloadUrl = raw?.downloadUrl ?? raw?.download_url ?? raw?.audioUrl ?? raw?.audio_url ?? raw?.media_url;
  const audioUrl = getBestAudioUrl(downloadUrl);
  if (!audioUrl) return null;

  const images = getImageList(raw?.image || raw?.images);
  const albumObj = asRecord(raw?.album);
  const moreInfo = asRecord(raw?.more_info);
  const album = typeof raw?.album === "string"
    ? cleanText(raw.album)
    : cleanText(albumObj?.name || moreInfo?.album);
  const language = cleanText(raw?.language || raw?.lang).toLowerCase();
  if (language && !allowedLanguages.has(language)) return null;

  const label = cleanText(raw?.label || moreInfo?.label);
  const copyright = cleanText(raw?.copyright || moreInfo?.copyright);
  const officialScore = getOfficialScore(label, copyright);
  const movieScore = getMovieScore(title, album);

  const song: Song = {
    id,
    title,
    artist: getArtistName(raw),
    album,
    duration: Number(raw?.duration || moreInfo?.duration || 0) || 0,
    coverUrl: images.length > 0 ? getBestImageUrl(images) : cleanText(raw?.imageUrl || raw?.image_url),
    genre: language,
    audioUrl,
    year: cleanText(raw?.year || raw?.releaseDate || raw?.release_date),
    language,
    source: "jiosaavn",
    playCount: Number(raw?.playCount || raw?.play_count || 0) || 0,
  };

  return {
    song,
    albumKey: normalizeKey(album),
    officialScore,
    movieScore,
    resultRank,
  };
}

function getSongKey(song: Song): string {
  return song.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function scoreNewReleaseCandidate(
  candidate: NewReleaseSongCandidate,
  preferredLanguages: readonly MusicLanguageId[]
): number {
  const { song } = candidate;
  const text = `${song.title} ${song.artist} ${song.album} ${song.genre} ${song.language}`.toLowerCase();
  const year = Number.parseInt(String(song.year || ""), 10);
  let score = 0;

  if (year === getCurrentYear()) score += 520;
  else if (year === getCurrentYear() - 1) score += 140;
  else if (Number.isFinite(year)) score -= 300;

  score += candidate.officialScore * 0.8;
  score += candidate.movieScore >= 40 ? 180 : candidate.movieScore;
  const songLang = String(song.language || "").trim().toLowerCase();
  const langIndex = preferredLanguages.indexOf(songLang as MusicLanguageId);
  if (langIndex >= 0) score += Math.max(30, 85 - langIndex * 12);
  if (preferredLanguages.includes("hindi") && text.includes("bollywood")) score += 42;
  if (text.includes("movie") || text.includes("film")) score += 34;
  if (text.includes("latest") || text.includes("new")) score += 58;
  if (text.includes("trending") || text.includes("viral") || text.includes("popular") || text.includes("hit")) score += 80;
  if (song.playCount && song.playCount > 0) score += Math.min(Math.log10(song.playCount) * 3, 28);
  if (/\b(remix|cover|slowed|nightcore|8d|instrumental|karaoke)\b/.test(text)) score -= 70;
  score += Math.max(0, 44 - candidate.resultRank);

  return score;
}

function isCleanNewRelease(candidate: NewReleaseSongCandidate): boolean {
  const song = candidate.song;
  const text = `${song.title} ${song.album} ${song.artist} ${song.genre} ${song.language}`;

  return (
    isLikelyNewReleaseSong(song) &&
    !NON_MOVIE_RELEASE_PATTERN.test(text)
  );
}

function dedupeAndRankSongs(
  candidates: NewReleaseSongCandidate[],
  limit: number,
  preferredLanguages: readonly MusicLanguageId[]
): Song[] {
  const bestBySongKey = new Map<string, NewReleaseSongCandidate>();
  for (const candidate of candidates.filter(isCleanNewRelease)) {
    const key = getSongKey(candidate.song);
    const previous = bestBySongKey.get(key);
    if (
      !previous ||
      scoreNewReleaseCandidate(candidate, preferredLanguages) > scoreNewReleaseCandidate(previous, preferredLanguages)
    ) {
      bestBySongKey.set(key, candidate);
    }
  }

  const sorted = sortedCopy(
    Array.from(bestBySongKey.values()),
    (left, right) => scoreNewReleaseCandidate(right, preferredLanguages) - scoreNewReleaseCandidate(left, preferredLanguages)
  );
  const selected: NewReleaseSongCandidate[] = [];
  const usedAlbums = new Set<string>();
  const selectedKeys = new Set<string>();

  for (const candidate of sorted) {
    if (candidate.albumKey && usedAlbums.has(candidate.albumKey)) continue;
    if (candidate.albumKey) usedAlbums.add(candidate.albumKey);
    selected.push(candidate);
    selectedKeys.add(getSongKey(candidate.song));
    if (selected.length >= limit) break;
  }

  for (const candidate of sorted) {
    if (selected.length >= limit) break;
    const key = getSongKey(candidate.song);
    if (selectedKeys.has(key)) continue;
    selected.push(candidate);
    selectedKeys.add(key);
  }

  return selected.map((candidate) => candidate.song);
}

function getDailySongsCacheKey(langKey: string): string {
  return `${DAILY_NEW_RELEASE_CACHE_KEY}:${langKey}`;
}

async function readCachedDailySongs(limit: number, langKey: string): Promise<Song[] | null> {
  const raw = await AsyncStorage.getItem(getDailySongsCacheKey(langKey)).catch(() => null);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as DailySongCache;
    if (parsed.dateKey !== getTodayKey() || !Array.isArray(parsed.songs)) return null;
    return parsed.songs.slice(0, limit);
  } catch {
    return null;
  }
}

async function writeCachedDailySongs(songs: Song[], langKey: string): Promise<void> {
  const payload: DailySongCache = {
    dateKey: getTodayKey(),
    songs,
  };
  await AsyncStorage.setItem(getDailySongsCacheKey(langKey), JSON.stringify(payload)).catch(() => undefined);
}



async function searchSongs(
  query: string,
  limit: number,
  forceRefresh: boolean,
  allowedLanguages: ReadonlySet<string>,
  signal?: AbortSignal
): Promise<NewReleaseSongCandidate[]> {
  const params = [
    `query=${encodeURIComponent(query)}`,
    `limit=${Math.max(limit * 4, 40)}`,
    "page=1",
    `country=${INDIA_COUNTRY_CODE}`,
  ];
  if (forceRefresh) {
    params.push("refresh=1", `ts=${Date.now()}`);
  }

  const payload = await fetchJsonStrict<any>(`${buildAppApiUrl("/search/songs")}?${params.join("&")}`, signal, 6500).catch(() => null);
  return unwrapSongResults(payload).flatMap((raw, index) => {
    const song = normalizeNewReleaseCandidate(raw, index, allowedLanguages);
    return song ? [song] : [];
  });
}

async function searchAlbums(
  query: string,
  limit: number,
  forceRefresh: boolean,
  allowedLanguages: ReadonlySet<string>,
  signal?: AbortSignal
): Promise<NewReleaseAlbumCandidate[]> {
  const params = [
    `query=${encodeURIComponent(query)}`,
    `limit=${Math.max(limit, 8)}`,
    "page=1",
    `country=${INDIA_COUNTRY_CODE}`,
  ];
  if (forceRefresh) {
    params.push("refresh=1", `ts=${Date.now()}`);
  }

  const payload = await fetchJsonStrict<any>(`${buildAppApiUrl("/search/albums")}?${params.join("&")}`, signal, 6500).catch(() => null);
  return unwrapAlbumResults(payload).flatMap((raw, index) => {
    const album = normalizeAlbumCandidate(raw, index, allowedLanguages);
    return album ? [album] : [];
  });
}

async function fetchAlbumSongs(
  album: NewReleaseAlbumCandidate,
  albumRank: number,
  forceRefresh: boolean,
  allowedLanguages: ReadonlySet<string>,
  signal?: AbortSignal
): Promise<NewReleaseSongCandidate[]> {
  const params = [`id=${encodeURIComponent(album.id)}`, `country=${INDIA_COUNTRY_CODE}`];
  if (forceRefresh) {
    params.push("refresh=1", `ts=${Date.now()}`);
  }

  const payload = await fetchJsonStrict<any>(`${buildAppApiUrl("/albums")}?${params.join("&")}`, signal, 6500).catch(() => null);
  const albumData = payload?.data || {};
  return unwrapSongResults(payload).flatMap((raw, index) => {
    const song = normalizeNewReleaseCandidate(
      {
        ...raw,
        album: raw?.album || {
          id: album.id,
          name: albumData?.name || album.name,
        },
        language: raw?.language || albumData?.language || album.language,
        year: raw?.year || albumData?.year || album.year,
      },
      albumRank * 50 + index,
      allowedLanguages
    );
    return song ? [song] : [];
  });
}

async function fetchAlbumNewReleaseSongs(
  limit: number,
  forceRefresh: boolean,
  preferredLanguages: readonly MusicLanguageId[],
  allowedLanguages: ReadonlySet<string>,
  signal?: AbortSignal
): Promise<NewReleaseSongCandidate[]> {
  // Focus on top queries aligned to India & user's selected languages
  const primaryAlbumQueries = getNewReleaseAlbumQueries(getCurrentYear(), preferredLanguages).slice(
    0,
    forceRefresh ? 4 : 2
  );
  const albumResults = await Promise.all(
    primaryAlbumQueries.map((query) => searchAlbums(query, 6, forceRefresh, allowedLanguages, signal))
  );
  const seen = new Set<string>();
  const albums: NewReleaseAlbumCandidate[] = [];

  for (const album of albumResults.flat()) {
    if (seen.has(album.id)) continue;
    seen.add(album.id);
    albums.push(album);
  }

  const rankedAlbums = sortedCopy(albums, (left, right) => {
    if (left.year !== right.year) return right.year - left.year;
    return left.resultRank - right.resultRank;
  }).slice(0, Math.min(limit, 3));

  const songResults = await Promise.all(
    rankedAlbums.map((album, index) => fetchAlbumSongs(album, index, forceRefresh, allowedLanguages, signal))
  );
  return songResults.flat();
}

export async function getDailyNewReleaseSongs(options?: DailyNewReleaseSongOptions): Promise<Song[]> {
  const limit = options?.limit ?? DEFAULT_LIMIT;
  const forceRefresh = options?.forceRefresh ?? false;
  const signal = options?.signal;
  const preferredLanguages = normalizeMusicLanguages(
    options?.preferredLanguages ?? (await getSettings().catch(() => null))?.preferredLanguages
  );
  const langKey = preferredLanguages.join(",");
  const allowedLanguages = new Set<string>(preferredLanguages);

  if (!forceRefresh) {
    const cached = await readCachedDailySongs(limit, langKey);
    if (cached && cached.length > 0) return cached;
  }

  // Interleave queries across selected Indian languages
  const queryBudget = Math.max(preferredLanguages.length, forceRefresh ? 5 : 3);
  const activeQueries = getNewReleaseQueries(getCurrentYear(), preferredLanguages).slice(0, queryBudget);

  const [albumSongs, searchSongResults] = await Promise.all([
    fetchAlbumNewReleaseSongs(limit, forceRefresh, preferredLanguages, allowedLanguages, signal),
    Promise.all(activeQueries.map((query) => searchSongs(query, limit, forceRefresh, allowedLanguages, signal))),
  ]);
  const songs = dedupeAndRankSongs([...albumSongs, ...searchSongResults.flat()], limit, preferredLanguages);
  if (songs.length > 0) {
    await writeCachedDailySongs(songs, langKey);
  }
  return songs;
}

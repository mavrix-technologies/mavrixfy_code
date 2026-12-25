import {
  searchLiveITunesSongs,
  searchLiveITunesAlbums,
  searchLiveITunesArtists,
  searchSpotifyPlaylists,
  enrichSpotifyPlaylistArtwork,
} from "@/services/spotify/SpotifyCatalogService";
import { fetchAppApi } from "@/lib/api-config";
import { convertJioSaavnSong } from "@/lib/musicData";
import { getPlayableRemoteAudioUrl, type Song } from "@/lib/musicData";
import { searchYouTubeMusic } from "@/services/youtube/YouTubeMusic";
import { toDurationSeconds } from "@/utils/timeFormatters";
import { normalizeQuery, rankSongs } from "@/lib/searchUtils";
import {
  buildAcceptLanguageHeader,
  INDIA_COUNTRY_CODE,
  rankItemsByIndiaAndLanguages,
} from "@/lib/musicLanguages";

import { EMPTY_RESULTS, type AlbumResult, type ArtistResult, type PlaylistResult, type ResultFilter, type SearchResults } from "./searchResults";
export * from "./searchResults";

export interface SearchRepositoryOptions {
  preferredLanguages?: readonly string[];
}

const searchCache = new Map<string, { at: number; results: SearchResults }>();
let searchCacheGeneration = 0;
export function clearSearchRepositoryCache(): void { searchCacheGeneration++; searchCache.clear(); }
const SEARCH_BUDGET_MS = 6000;

interface RawImageItem {
  quality?: string;
  url?: string;
  link?: string;
}

interface RawNamedItem {
  name?: string;
}

interface RawApiSong {
  id?: string | number;
  name?: string;
  title?: string;
  downloadUrl?: unknown;
  audioUrl?: unknown;
  streamUrl?: unknown;
  url?: unknown;
  image?: string | RawImageItem[];
  primaryArtists?: string;
  artist?: string;
  singers?: string;
  description?: string;
  artists?: { primary?: RawNamedItem[]; all?: RawNamedItem[] };
  album?: string | RawNamedItem;
  duration?: unknown;
  language?: string;
  genre?: string;
  year?: string | number;
  provider?: string;
  playCount?: string | number;
}

const VALID_SONG_SOURCES = new Set<NonNullable<Song["source"]>>(["jiosaavn", "gaana", "local", "youtube", "spotify"]);

export function parseApiSong(s: RawApiSong | null | undefined): Song | null {
  if (!s?.id) return null;

  const songId = String(s.id);
  const audioUrl = getPlayableRemoteAudioUrl(s.downloadUrl, s.audioUrl, s.streamUrl, s.url);

  let coverUrl = "";
  if (typeof s.image === "string") {
    coverUrl = s.image;
  } else if (Array.isArray(s.image)) {
    const imgs = s.image;
    coverUrl =
      imgs.find((i) => i.quality === "500x500")?.url ||
      imgs.find((i) => i.quality === "500x500")?.link ||
      imgs.find((i) => i.quality === "150x150")?.url ||
      imgs.find((i) => i.quality === "150x150")?.link ||
      imgs[imgs.length - 1]?.url ||
      imgs[imgs.length - 1]?.link ||
      "";
  }

  let artist = "Unknown Artist";
  if (typeof s.primaryArtists === "string" && s.primaryArtists.trim()) {
    artist = s.primaryArtists.trim();
  } else if (typeof s.artist === "string" && s.artist.trim()) {
    artist = s.artist.trim();
  } else if (Array.isArray(s.artists?.primary) && s.artists.primary.length > 0) {
    artist = s.artists.primary.map((a) => a.name).join(", ");
  } else if (typeof s.singers === "string" && s.singers.trim()) {
    artist = s.singers.trim();
  } else if (Array.isArray(s.artists?.all) && s.artists.all.length > 0) {
    artist = s.artists.all.map((a) => a.name).join(", ");
  } else if (typeof s.description === "string" && s.description.trim()) {
    artist = s.description.trim();
  }

  const title = String(s.name || s.title || "Unknown Song");

  let album = "";
  if (typeof s.album === "string") {
    album = s.album;
  } else if (s.album?.name) {
    album = s.album.name;
  }

  const rawSource = typeof s.provider === "string" ? s.provider : "spotify";
  const source: Song["source"] = VALID_SONG_SOURCES.has(rawSource as NonNullable<Song["source"]>)
    ? (rawSource as NonNullable<Song["source"]>)
    : "spotify";

  return {
    id: songId,
    title,
    artist,
    album,
    duration: toDurationSeconds(s.duration),
    coverUrl,
    genre: String(s.language || s.genre || ""),
    audioUrl,
    downloadUrl: typeof s.downloadUrl === "string" ? s.downloadUrl : audioUrl,
    year: s.year ? String(s.year) : "",
    source,
    playCount: Number(s.playCount) || 0,
  };
}

/**
 * Universal Multi-Source Search Repository
 * Connects iTunes India, JioSaavn, YouTube Music, and Spotify (Presets & Scraped Playlists)
 */
export async function searchRepository(
  query: string,
  filter: ResultFilter = "all",
  signal?: AbortSignal,
  onPartial?: (results: SearchResults) => void,
  options?: SearchRepositoryOptions
): Promise<SearchResults> {
  const trimmed = query.trim();
  if (!trimmed) return EMPTY_RESULTS;
  if (signal?.aborted) throw new Error("Search cancelled");

  const preferredLanguages = options?.preferredLanguages;
  const langCacheKey = preferredLanguages?.length
    ? preferredLanguages.map((lang) => lang.trim().toLowerCase()).filter(Boolean).join(",")
    : "default";
  const acceptLanguage = buildAcceptLanguageHeader(preferredLanguages);
  const cacheScope = `${INDIA_COUNTRY_CODE}:${langCacheKey}`;
  const cacheKey = `${filter}:${cacheScope}:${trimmed.toLowerCase()}`;
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 120_000) return cached.results;
  const cacheGeneration = searchCacheGeneration;
  const parentSignal = signal;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  parentSignal?.addEventListener("abort", cancel, { once: true });
  signal = controller.signal;
  let finished = false;


  const songs: Song[] = [];
  const playlists: PlaylistResult[] = [];
  const albums: AlbumResult[] = [];
  const artists: ArtistResult[] = [];

  function snapshot(): SearchResults {
    const localizedSongs = rankItemsByIndiaAndLanguages(songs, "", preferredLanguages, song => ({
      title: song.title,
      subtitle: `${song.artist || ""} ${song.album || ""}`,
      language: song.language || song.genre,
    }));
    // Rank before deduplicating so the first provider to reply cannot hide the better match.
    const seenSongKeys = new Set<string>();
    const dedupedSongs: Song[] = [];
    const rankedSongs = rankSongs(localizedSongs, trimmed);
    for (const s of rankedSongs) {
      const key = JSON.stringify([normalizeQuery(s.title) || s.title, normalizeQuery(s.artist) || s.artist]);
      if (!seenSongKeys.has(key)) {
        seenSongKeys.add(key);
        dedupedSongs.push(s);
      }
    }

    // Deduplicate playlists by id
    const seenPlaylistIds = new Set<string>();
    const dedupedPlaylists: PlaylistResult[] = [];
    for (const pl of playlists) {
      if (!seenPlaylistIds.has(pl.id)) {
        seenPlaylistIds.add(pl.id);
        dedupedPlaylists.push(pl);
      }
    }

    // Deduplicate albums by id
    const seenAlbumIds = new Set<string>();
    const dedupedAlbums: AlbumResult[] = [];
    for (const al of albums) {
      if (!seenAlbumIds.has(al.id)) {
        seenAlbumIds.add(al.id);
        dedupedAlbums.push(al);
      }
    }

    // Deduplicate artists by id
    const seenArtistIds = new Set<string>();
    const dedupedArtists: ArtistResult[] = [];
    for (const ar of artists) {
      if (!seenArtistIds.has(ar.id)) {
        seenArtistIds.add(ar.id);
        dedupedArtists.push(ar);
      }
    }

    return {
      songs: dedupedSongs,
      playlists: rankItemsByIndiaAndLanguages(dedupedPlaylists, trimmed, preferredLanguages, (pl) => ({
        title: pl.name,
        subtitle: pl.description,
        language: pl.language,
      })),
      albums: rankItemsByIndiaAndLanguages(dedupedAlbums, trimmed, preferredLanguages, (al) => ({
        title: al.name,
        subtitle: `${al.artist || ""} ${al.description || ""}`,
        language: al.language,
      })),
      artists: rankItemsByIndiaAndLanguages(dedupedArtists, trimmed, preferredLanguages, (ar) => ({
        title: ar.name,
        subtitle: ar.subtitle,
        language: ar.dominantLanguage || undefined,
      })),
    };
  }

  const tasks: Promise<void>[] = [];

  // 1. SPOTIFY SEARCH (iTunes India & Spotify API & Presets & Dynamic Playlists)

    // A. Live iTunes India Songs (100% Spotify Source)
    if (filter === "all" || filter === "songs") {
      tasks.push(
        (async () => {
          try {
            const itunesSongs = await searchLiveITunesSongs(trimmed, 25, signal);
            for (const s of itunesSongs) {
              const spTrack = { ...s, source: "spotify" as const };

                songs.push(spTrack);
            }
          } catch {}
        })()
      );

      // B. Spotify Search Endpoint (/api/spotify/search)
      tasks.push(
        (async () => {
          try {
            const resp = await fetchAppApi(`/spotify/search?query=${encodeURIComponent(trimmed)}&limit=25&country=${INDIA_COUNTRY_CODE}`, {
              signal,
              headers: { Accept: "application/json", "Accept-Language": acceptLanguage },
            });
            if (resp?.ok) {
              const payload = await resp.json();
              const rawList = payload?.data?.results || [];
              for (const raw of rawList) {
                if (!raw?.name && !raw?.title) continue;
                const rawId = String(raw.id || "");
                const cleanId = rawId.startsWith("sp_") ? rawId : `sp_${rawId}`;
                const artistStr = Array.isArray(raw.artists?.primary)
                  ? (raw.artists.primary as RawNamedItem[]).map((a) => a.name).join(", ")
                  : (typeof raw.artist === "string" ? raw.artist : "Unknown Artist");
                const albumStr = raw.album?.name || (typeof raw.album === "string" ? raw.album : "");
                const cover = raw.image?.[2]?.url || raw.image?.[1]?.url || raw.image?.[0]?.url || raw.coverUrl || "";
                const dur = Number(raw.duration) || 215;

                const spTrack: Song = {
                  id: cleanId,
                  title: raw.name || raw.title || "Unknown Title",
                  artist: artistStr,
                  album: albumStr,
                  duration: dur,
                  coverUrl: cover,
                  audioUrl: "",
                  source: "spotify",
                  genre: raw.language || "",
                  language: raw.language || undefined,
                };


                  songs.push(spTrack);
              }
            }
          } catch {}
        })()
      );
    }

    // C. Spotify Albums
    if (filter === "all" || filter === "albums") {
      tasks.push(
        (async () => {
          try {
            const itunesAlbums = await searchLiveITunesAlbums(trimmed, 12, signal);
            for (const a of itunesAlbums) {
              albums.push(a);
            }
          } catch {}
        })()
      );
      tasks.push(
        (async () => {
          try {
            const resp = await fetchAppApi(`/spotify/albums?query=${encodeURIComponent(trimmed)}&limit=15&country=${INDIA_COUNTRY_CODE}`, {
              signal,
              headers: { Accept: "application/json", "Accept-Language": acceptLanguage },
            });
            if (resp?.ok) {
              const payload = await resp.json();
              for (const raw of payload?.data?.results || []) {
                if (raw?.id) {
                  albums.push({
                    id: `sp_album_${raw.id}`,
                    name: raw.name || "Album",
                    image: raw.image || [],
                    songCount: Number(raw.songCount) || 0,
                    year: raw.year ? String(raw.year) : undefined,
                    language: raw.language,
                    url: raw.url,
                    artist: raw.primaryArtists || raw.artist,
                    description: `Spotify · ${raw.description || "Album"}`,
                  });
                }
              }
            }
          } catch {}
        })()
      );
    }

    // D. Spotify Artists
    if (filter === "all" || filter === "artists") {
      tasks.push(
        (async () => {
          try {
            const itunesArtists = await searchLiveITunesArtists(trimmed, 10, signal);
            for (const ar of itunesArtists) {
              artists.push(ar);
            }
          } catch {}
        })()
      );
    }

    // Only real identities: synthetic Mix/Radio cards reused unrelated artwork.
    if (filter === "all" || filter === "playlists") {
      const matches = searchSpotifyPlaylists(trimmed);
      tasks.push((async () => {
        const hydrated = await enrichSpotifyPlaylistArtwork(matches.slice(0, 8));
        playlists.push(...hydrated, ...matches.slice(8));
      })());
    }

  // 2. JIOSAAVN SEARCH (Bollywood, Hindi, Punjabi Catalog & Albums/Playlists)

    tasks.push(
      (async () => {
        try {
          const endpoints: Promise<void>[] = [];

          if (filter === "all" || filter === "songs") {
            endpoints.push(
              (async () => {
                const resp = await fetchAppApi(`/search/songs?query=${encodeURIComponent(trimmed)}&limit=25&country=${INDIA_COUNTRY_CODE}`, {
                  signal,
                  headers: { Accept: "application/json", "Accept-Language": acceptLanguage },
                });
                if (!resp?.ok) return;
                const payload = await resp.json();
                const rawList = [
                  payload?.data?.results,
                  payload?.data?.songs?.results,
                  payload?.data?.songs,
                  payload?.results,
                  payload?.songs,
                  payload?.data,
                ].find(Array.isArray) || [];

                for (const raw of rawList) {
                  const s = convertJioSaavnSong(raw);
                  if (s?.id) {
                    const playCount = Number(raw.playCount ?? raw.play_count);
                    songs.push(playCount > 0 && Number.isFinite(playCount) ? { ...s, playCount } : s);
                  }
                }
              })()
            );
          }

          if (filter === "all" || filter === "albums") {
            endpoints.push(
              (async () => {
                const resp = await fetchAppApi(`/search/albums?query=${encodeURIComponent(trimmed)}&limit=15&country=${INDIA_COUNTRY_CODE}`, {
                  signal,
                  headers: { Accept: "application/json", "Accept-Language": acceptLanguage },
                });
                if (!resp?.ok) return;
                const payload = await resp.json();
                const rawList = [
                  payload?.data?.results,
                  payload?.results,
                  payload?.data,
                ].find(Array.isArray) || [];

                for (const raw of rawList) {
                  if (raw?.id) {
                    albums.push({
                      id: String(raw.id),
                      name: raw.name || "Album",
                      image: raw.image || [],
                      songCount: Number(raw.songCount) || 0,
                      year: raw.year ? String(raw.year) : undefined,
                      language: raw.language,
                      url: raw.url,
                      artist: raw.primaryArtists || raw.artist,
                      description: raw.description,
                    });
                  }
                }
              })()
            );
          }

          if (filter === "all" || filter === "playlists") {
            endpoints.push(
              (async () => {
                const resp = await fetchAppApi(`/search/playlists?query=${encodeURIComponent(trimmed)}&limit=15&country=${INDIA_COUNTRY_CODE}`, {
                  signal,
                  headers: { Accept: "application/json", "Accept-Language": acceptLanguage },
                });
                if (!resp?.ok) return;
                const payload = await resp.json();
                const rawList = [
                  payload?.data?.results,
                  payload?.results,
                  payload?.data,
                ].find(Array.isArray) || [];

                for (const raw of rawList) {
                  if (raw?.id) {
                    playlists.push({
                      id: String(raw.id),
                      name: raw.name || "Playlist",
                      image: raw.image || [],
                      songCount: Number(raw.songCount) || 0,
                      url: raw.url,
                      description: raw.description || "JioSaavn Playlist",
                      language: raw.language,
                    });
                  }
                }
              })()
            );
          }

          await Promise.allSettled(endpoints.map(endpoint => endpoint.finally(() => publish())));
        } catch {}
      })()
    );

  // 3. YOUTUBE MUSIC SEARCH

    tasks.push(
      (async () => {
        try {
          const ytResults = await searchYouTubeMusic(trimmed, filter, signal);
          if (ytResults) {
            for (const s of ytResults.songs || []) {
              songs.push(s);
            }
            for (const p of ytResults.playlists || []) {
              playlists.push(p);
            }
            for (const a of ytResults.albums || []) {
              albums.push(a);
            }
            for (const ar of ytResults.artists || []) {
              artists.push(ar);
            }
          }
        } catch {}
      })()
    );

  const publish = () => {
    if (finished || signal?.aborted) return;
    const next = snapshot();
    if (Object.values(next).some(items => items.length)) onPartial?.(next);
  };
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let stopWaiting: (() => void) | undefined;
  const stopped = new Promise<void>(resolve => { stopWaiting = resolve; });
  signal.addEventListener("abort", () => stopWaiting?.(), { once: true });
  timeout = setTimeout(() => controller.abort(), SEARCH_BUDGET_MS);
  try {
    publish();
    await Promise.race([Promise.allSettled(tasks.map(task => task.finally(publish))), stopped]);
    if (parentSignal?.aborted) throw new Error("Search cancelled");
    const result = snapshot();
    const hasResults = Object.values(result).some(items => items.length);
    if (!hasResults && signal.aborted) throw new Error("Search timed out");
    if (hasResults && cacheGeneration === searchCacheGeneration) {
      const cachedAt = Date.now() - (signal.aborted ? 105_000 : 0);
      searchCache.delete(cacheKey);
      searchCache.set(cacheKey, { at: cachedAt, results: result });
      if (filter === "all" && !signal.aborted) {
        const lowerQuery = trimmed.toLowerCase();
        const subFilters = ["songs", "artists", "albums", "playlists"] as const;
        for (const subFilter of subFilters) {
          if (result[subFilter].length === 0) continue;
          const subKey = `${subFilter}:${cacheScope}:${lowerQuery}`;
          searchCache.delete(subKey);
          searchCache.set(subKey, {
            at: cachedAt,
            results: {
              songs: subFilter === "songs" ? result.songs : [],
              albums: subFilter === "albums" ? result.albums : [],
              artists: subFilter === "artists" ? result.artists : [],
              playlists: subFilter === "playlists" ? result.playlists : [],
            },
          });
        }
      }
      while (searchCache.size > 40) searchCache.delete(searchCache.keys().next().value!);
    }
    return result;
  } finally {
    finished = true;
    clearTimeout(timeout);
    parentSignal?.removeEventListener("abort", cancel);
    controller.abort();
  }


}

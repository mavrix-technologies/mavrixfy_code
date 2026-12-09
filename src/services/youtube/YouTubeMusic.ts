import { Platform } from "react-native";
import type { Song } from "@/lib/musicData";
import type { PlaylistResult, ResultFilter, SearchResults } from "@/lib/searchRepository";
import { youTubeArtworkUrl } from "./YouTubeArtwork";
import { playbackDuration, playbackStreamMetadata } from "../audio/audioTimeline";
import { artistChannelId, validArtistChannelId, type NativeArtist, type NativeArtistDetails, type ArtistCard, type ArtistDetails } from "./YouTubeArtists";
import type { OfficialMusicVideoQuery } from "./officialMusicVideo";

export interface NativeTrack { videoId: string; title: string; artist: string; coverUrl: string; duration: number; artists?: { id: string; name: string }[] }
export interface NativePlaylist { id: string; name: string; coverUrl: string; songCount: number; url: string; description: string; ownerChannelId?: string; ownerName?: string; kind?: "album" | "playlist" }
export interface NativeHomeSection { id: string; title: string; songs: NativeTrack[]; playlists: NativePlaylist[]; category?: "new-releases" | "trending" | "discover" }
export interface PlaylistPage { songs: NativeTrack[]; cursor: string; name?: string; coverUrl?: string; songCount?: number }
export interface YouTubeStream {
  videoId: string; url: string; headers: Record<string, string>; expiresAt: number;
  bitrate: number; mimeType: string; codec: string; clientProfile: string; resolutionId: string;
  requestedQuality?: string;
  preferJioSaavn?: boolean;
  durationSeconds?: number;
  isFallback?: boolean;
}
export interface YouTubeVideoStream extends YouTubeStream { height: number }
// Transport contract retained for callers; implementation is shared TypeScript.
export type NativeHomeFeed = { songs: NativeTrack[]; playlists: NativePlaylist[]; sections?: NativeHomeSection[] };
export interface YouTubeNative {
  home(requestId: string, onFirstPage?: (feed: NativeHomeFeed) => void): Promise<NativeHomeFeed>;
  explore(requestId: string): Promise<{ songs: NativeTrack[]; playlists: NativePlaylist[]; sections?: NativeHomeSection[] }>;
  search(query: string, filter: string, requestId: string): Promise<{ songs: NativeTrack[]; playlists: NativePlaylist[]; artists?: NativeArtist[]; albums?: NativePlaylist[] }>;
  artist?(channelId: string, requestId: string): Promise<NativeArtistDetails>;
  artistSongs?(channelId: string, cursor: string, requestId: string): Promise<PlaylistPage>;
  playlist(playlistId: string, cursor: string, requestId: string): Promise<PlaylistPage>;
  discardPlaylistCursor?(cursor: string): void;
  resolveStream(videoId: string, quality: string, requestId: string): Promise<YouTubeStream>;
  resolveVideoStream(videoId: string, quality: string, requestId: string): Promise<YouTubeVideoStream>;
  resolveOfficialMusicVideo(query: OfficialMusicVideoQuery, requestId: string): Promise<string | null>;
  cancel(requestId: string): void;
  related(videoId: string, requestId: string): Promise<NativeTrack[]>;
  rejectStream(resolutionId: string): void;
  resetVerification?(): void;
}
let transport: YouTubeNative | undefined;
let sequence = 0;
export function isYouTubeSong(song: Pick<Song, "source" | "id">): boolean { return song.source === "youtube" || song.id.startsWith("youtube_"); }
export function youTubeAvailable(): boolean { return Platform.OS === "android" || Platform.OS === "ios"; }
function getTransport(): YouTubeNative {
  if (!youTubeAvailable()) throw new Error("Mavrixfy Music is unavailable on this platform.");
  // Load extractor only when YouTube is used, keeping JioSaavn startup light.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return transport ??= require("./SharedYouTubeTransport").sharedYouTubeTransport;
}
async function invoke<T>(operation: (module: YouTubeNative, id: string) => Promise<T>, signal?: AbortSignal): Promise<T> {
  const module = getTransport();
  const id = `yt-${++sequence}`;
  if (signal?.aborted) throw new Error("YouTube request cancelled");
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: () => void = () => {};
  const cancelled = new Promise<never>((_, reject) => {
    abort = () => { module.cancel(id); reject(new Error("YouTube request cancelled")); };
    signal?.addEventListener("abort", abort, { once: true });
    timer = setTimeout(() => { module.cancel(id); reject(new Error("Mavrixfy Music request timed out. Please retry.")); }, 26000);
  });
  try { return await Promise.race([operation(module, id), cancelled]); }
  finally { clearTimeout(timer); signal?.removeEventListener("abort", abort); }
}
export function normalizeYouTubeTrack(track: NativeTrack): Song {
  if (!/^[\w-]{11}$/.test(track.videoId)) throw new Error("Invalid YouTube video ID");
  return { id: `youtube_${track.videoId}`, source: "youtube", youtubeVideoId: track.videoId, videoId: track.videoId,
    title: track.title || "Mavrixfy Music track", artist: track.artist || "Mavrixfy Music", album: "", genre: "", duration: Number.isFinite(track.duration) ? Math.max(0, track.duration) : 0,
    coverUrl: youTubeArtworkUrl(track.coverUrl) || `https://i.ytimg.com/vi/${track.videoId}/hqdefault.jpg`, audioUrl: "",
    artistRefs: track.artists?.filter(artist => validArtistChannelId(artist.id)).map(artist => ({ ...artist, id: `youtube_artist_${artistChannelId(artist.id)}` })) };
}
function normalizeTracks(tracks: NativeTrack[]): Song[] {
  const unique = new Map<string, Song>();
  for (const track of tracks) if (/^[\w-]{11}$/.test(track.videoId)) unique.set(track.videoId, normalizeYouTubeTrack(track));
  return [...unique.values()];
}
let searchCacheGeneration = 0;
export function clearYouTubeSearchCache() { searchCacheGeneration++; searchCache.clear(); }
const searchCache = new Map<string, { at: number; results: SearchResults }>();
export async function searchYouTubeMusic(query: string, filter: ResultFilter, signal?: AbortSignal): Promise<SearchResults> {
  if (signal?.aborted) throw new Error("YouTube request cancelled");
  if (!query.trim()) return { songs: [], playlists: [], albums: [], artists: [] };
  const key = `${filter}:${query.trim().toLowerCase()}`;
  const cached = searchCache.get(key);
  if (cached && Date.now() - cached.at < 180000) return cached.results;
  const generation = searchCacheGeneration;
  const data = await invoke((module, id) => module.search(query.trim(), filter, id), signal);
  const playlists: PlaylistResult[] = data.playlists.map((item) => ({
    id: `youtube_playlist_${item.id}`, name: item.name, songCount: item.songCount,
    image: item.coverUrl ? [{ quality: "1200x1200", url: youTubeArtworkUrl(item.coverUrl) }] : [], url: item.url, description: item.description,
  }));
  const results: SearchResults = { songs: normalizeTracks(data.songs), playlists, albums: (data.albums || []).map(item => ({ id: `youtube_album_${item.id}`, name: item.name, songCount: item.songCount, url: item.url, image: item.coverUrl ? [{ quality: "1200x1200", url: youTubeArtworkUrl(item.coverUrl) }] : [], description: item.description })), artists: (data.artists || []).filter(item => validArtistChannelId(item.id)).map(normalizeYouTubeArtist) };
  if (generation === searchCacheGeneration && !signal?.aborted) {
    if (searchCache.size >= 40) searchCache.delete(searchCache.keys().next().value!);
    searchCache.set(key, { at: Date.now(), results });
  }
  return results;
}
export function normalizeYouTubeArtist(item: NativeArtist): ArtistCard {
  return { id: `youtube_artist_${artistChannelId(item.id)}`, name: item.name,
    image: item.coverUrl ? [{ quality: "1200x1200", url: youTubeArtworkUrl(item.coverUrl) }] : [],
    url: `https://music.youtube.com/channel/${artistChannelId(item.id)}` };
}
export async function loadYouTubeArtist(id: string): Promise<ArtistDetails> {
  if (!validArtistChannelId(id)) throw new Error("Invalid artist channel");
  const data = await invoke((module, requestId) => {
    if (!module.artist) throw new Error("Artist browsing is unavailable");
    return module.artist(artistChannelId(id), requestId);
  });
  return { ...normalizeYouTubeArtist(data), url: `https://music.youtube.com/channel/${artistChannelId(id)}`,
    bio: data.description ? [{ title: "About", text: data.description }] : [],
    topSongs: normalizeTracks(data.songs), hasMoreSongs: data.hasMoreSongs,
    topAlbums: data.albums.map(item => ({ id: `youtube_album_${item.id}`, name: item.name, url: item.url,
      image: item.coverUrl ? [{ quality: "1200x1200", url: youTubeArtworkUrl(item.coverUrl) }] : [] })),
    similarArtists: data.artists.filter(item => validArtistChannelId(item.id)).map(normalizeYouTubeArtist) };
}
export async function loadYouTubeArtistSongs(id: string, cursor = "") {
  if (!validArtistChannelId(id)) throw new Error("Invalid artist channel");
  const page = await invoke((module, requestId) => {
    if (!module.artistSongs) throw new Error("Artist songs are unavailable");
    return module.artistSongs(artistChannelId(id), cursor, requestId);
  });
  return { songs: normalizeTracks(page.songs), cursor: page.cursor };
}
export type YouTubeHomePlaylist = NativePlaylist & { source: "youtube" };
export interface YouTubeHomeSection { id: string; title: string; songs: Song[]; playlists: YouTubeHomePlaylist[]; category?: NativeHomeSection["category"] }
type YouTubeHome = { songs: Song[]; playlists: YouTubeHomePlaylist[]; sections: YouTubeHomeSection[] };
function normalizeHomePlaylists(items: NativePlaylist[]): YouTubeHomePlaylist[] {
  return [...new Map(items.map(item => [item.id, {
    ...item, coverUrl: youTubeArtworkUrl(item.coverUrl), id: `youtube_${item.kind === "album" ? "album" : "playlist"}_${item.id.replace(/^youtube_(?:playlist|album)_/, "")}`, source: "youtube" as const,
  }])).values()];
}
let exploreCache: { at: number; data: YouTubeHome } | undefined;
let homeCache: { at: number; data: YouTubeHome } | undefined;
let homeCacheGeneration = 0;
/** Stable within a fetch. Surface another catalog window on explicit refresh. */
export function rotateHomeItems<T>(items: T[], refresh: number): T[] {
  if (items.length < 2) return items;
  const offset = Math.max(0, Math.floor(refresh)) % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}
const previewCache = new Map<string, { at: number; songs: Song[] }>();
export function clearYouTubeHomeCache() { homeCacheGeneration++; homeCache = undefined; exploreCache = undefined; previewCache.clear(); }
export async function loadYouTubeHome(signal?: AbortSignal, onFirstPage?: (feed: YouTubeHome) => void): Promise<YouTubeHome> {
  if (signal?.aborted) throw new Error("YouTube request cancelled");
  if (homeCache && Date.now() - homeCache.at < 1200000) { onFirstPage?.(homeCache.data); return homeCache.data; }
  const generation = homeCacheGeneration;
  const data = await invoke((module, id) => module.home(id, onFirstPage ? page => { if (!signal?.aborted && generation === homeCacheGeneration) onFirstPage(normalizeHome(page, generation)); } : undefined), signal);
  const result = normalizeHome(data, generation);
  if (generation === homeCacheGeneration && !signal?.aborted && (result.songs.length || result.playlists.length)) homeCache = { at: Date.now(), data: result };
  return result;
}
function normalizeHome(data: { songs: NativeTrack[]; playlists: NativePlaylist[]; sections?: NativeHomeSection[] }, refresh = 0): YouTubeHome {
  return {
    songs: rotateHomeItems(normalizeTracks(data.songs), refresh), playlists: rotateHomeItems(normalizeHomePlaylists(data.playlists), refresh).slice(0, 60),
    sections: (data.sections || []).map(section => ({ ...section,
      songs: rotateHomeItems(normalizeTracks(section.songs), refresh).slice(0, 20), playlists: rotateHomeItems(normalizeHomePlaylists(section.playlists), refresh).slice(0, 24),
    })).filter(section => section.songs.length || section.playlists.length).slice(0, 12),
  };
}
export async function loadYouTubeExplore(signal?: AbortSignal): Promise<YouTubeHome> {
  if (signal?.aborted) throw new Error("YouTube request cancelled");
  if (exploreCache && Date.now() - exploreCache.at < 1200000) return exploreCache.data;
  const generation = homeCacheGeneration;
  const data = normalizeHome(await invoke((module, id) => module.explore(id), signal));
  if (generation === homeCacheGeneration && !signal?.aborted && data.sections.length) exploreCache = { at: Date.now(), data };
  return data;
}
export interface YouTubePlaylistResult { name: string; coverUrl: string; songCount: number; songs: Song[] }
export async function loadYouTubePlaylist(id: string, signal?: AbortSignal, onFirstPage?: (page: YouTubePlaylistResult) => void) {
  const playlistId = id.replace(/^youtube_(?:playlist|album)_/, "");
  let cursor = "";
  let name = "Mavrixfy Music playlist", coverUrl = "", songCount = 0;
  const all: NativeTrack[] = [];
  const seen = new Set<string>();
  try {
    for (let pageIndex = 0; pageIndex < 200; pageIndex++) {
      const page = await invoke((module, requestId) => module.playlist(playlistId, cursor, requestId), signal);
      name = page.name || name; coverUrl = youTubeArtworkUrl(page.coverUrl) || coverUrl; songCount = page.songCount || songCount;
      all.push(...page.songs);
      cursor = page.cursor;
      if (pageIndex === 0 && cursor && onFirstPage && !signal?.aborted) {
        const songs = normalizeTracks(all);
        if (songs.length) onFirstPage({ name, coverUrl, songCount: songCount || songs.length, songs });
      }
      if (!cursor) { const songs = normalizeTracks(all); return { name, coverUrl, songCount: songCount || songs.length, songs }; }
      if (seen.has(cursor)) throw new Error("YouTube playlist returned a repeated page.");
      seen.add(cursor);
    }
    throw new Error("YouTube playlist is too large to load completely.");
  } finally { if (cursor) transport?.discardPlaylistCursor?.(cursor); }
}
export async function previewYouTubePlaylist(id: string, signal?: AbortSignal): Promise<Song[]> {
  if (signal?.aborted) throw new Error("YouTube request cancelled");
  const cached = previewCache.get(id);
  if (cached && Date.now() - cached.at < 1200000) return cached.songs;
  const generation = homeCacheGeneration;
  const page = await invoke(async (module, requestId) => {
    const result = await module.playlist(id.replace(/^youtube_(?:playlist|album)_/, ""), "", requestId);
    if (result.cursor) module.discardPlaylistCursor?.(result.cursor);
    return result;
  }, signal);
  const songs = normalizeTracks(page.songs).slice(0, 6);
  if (songs.length && !signal?.aborted && generation === homeCacheGeneration) {
    if (previewCache.size >= 16) previewCache.delete(previewCache.keys().next().value!);
    previewCache.set(id, { at: Date.now(), songs });
  }
  return songs;
}
export async function relatedYouTubeSongs(song: Song, signal?: AbortSignal): Promise<Song[]> {
  const id = song.youtubeVideoId || song.videoId || song.id.replace(/^youtube_/, "");
  return normalizeTracks(await invoke((module, requestId) => module.related(id, requestId), signal)).filter((item) => item.id !== song.id);
}
const YOUTUBE_EXTRACTION_FALLBACK_BUDGET_MS = 15_000;
const streams = new Map<string, YouTubeStream>();
const pending = new Map<string, Promise<YouTubeStream>>();
const latest = new Map<string, Promise<YouTubeStream>>();
const rejectedAlternates = new Map<string, number>();
const rejectedYouTubeStreams = new Map<string, number>();
// A signed URL can be bound to the old connection. This does not stop audio
// already handed to the player or clear catalog/library caches.
export function clearYouTubeConnectionStreams(): void {
  streams.clear();
  pending.clear();
  latest.clear();
  rejectedAlternates.clear();
  rejectedYouTubeStreams.clear();
  transport?.resetVerification?.();
}
export function peekYouTubeStream(song: Song, quality?: string, includeExpired = false): YouTubeStream | undefined {
  const stream = streams.get(song.id);
  // Error handling may identify an expired source; playback resolution never reuses it.
  return stream && (includeExpired || stream.expiresAt - Date.now() > 120000) && (!quality || stream.requestedQuality === quality) ? stream : undefined;
}
function invokeYouTubeStreamWithBudget(
  videoId: string,
  requestedQuality: string,
  signal: AbortSignal | undefined
): Promise<YouTubeStream> {
  if (typeof AbortController !== "function") {
    return invoke((module, id) => module.resolveStream(videoId, requestedQuality, id), signal);
  }
  const controller = new AbortController();
  let timedOut = false;
  const onParentAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener("abort", onParentAbort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, YOUTUBE_EXTRACTION_FALLBACK_BUDGET_MS);
  (timer as { unref?: () => void }).unref?.();
  return invoke((module, id) => module.resolveStream(videoId, requestedQuality, id), controller.signal)
    .catch((err) => {
      if (timedOut && !signal?.aborted) {
        throw new Error("Mavrixfy Music stream timed out.");
      }
      throw err;
    })
    .finally(() => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onParentAbort);
    });
}
export async function resolveYouTubeStream(
  song: Song,
  quality?: string,
  preferJioSaavn = false,
  signal?: AbortSignal
): Promise<YouTubeStream> {
  if (signal?.aborted) throw new Error("YouTube request cancelled");
  const requestedQuality = quality || "medium";
  const cached = peekYouTubeStream(song, requestedQuality);
  if (cached && Boolean(cached.preferJioSaavn) === preferJioSaavn) { latest.delete(song.id); return cached; }
  const key = `${song.id}:${requestedQuality}:${preferJioSaavn}`;
  const inFlight = pending.get(key);
  if (inFlight) { latest.set(song.id, inFlight); return inFlight; }
  const videoId = song.youtubeVideoId || song.videoId || song.id.replace(/^youtube_/, "");
  let fallbackTriedThisCall = false;
  const tryJioSaavnFallback = async (): Promise<YouTubeStream | null> => {
    if (signal?.aborted) throw new Error("YouTube request cancelled");
    if (fallbackTriedThisCall) return null;
    fallbackTriedThisCall = true;
    if (Date.now() - (rejectedAlternates.get(`${song.id}:JIOSAAVN`) || 0) < 60_000) return null;
    try {
      const mod = await import("../audio/preferredJioSaavnStream");
      if (typeof mod.fallbackToJioSaavnStream !== "function") return null;
      const fallback = await mod.fallbackToJioSaavnStream(song, videoId, requestedQuality, signal);
      if (signal?.aborted) throw new Error("YouTube request cancelled");
      return fallback;
    } catch (err) {
      if (signal?.aborted || (err instanceof Error && err.message === "YouTube request cancelled")) throw err;
      return null;
    }
  };
  const promise = (async () => {
    // If a YouTube stream for this song just failed in native playback, recover via JioSaavn first.
    if (Date.now() - (rejectedYouTubeStreams.get(song.id) || 0) < 60_000) {
      const recovery = await tryJioSaavnFallback();
      if (recovery) return recovery;
    }
    if (preferJioSaavn) {
      try {
        if (Date.now() - (rejectedAlternates.get(`${song.id}:JIOSAAVN`) || 0) < 60_000)
          return invokeYouTubeStreamWithBudget(videoId, requestedQuality, signal);
        const mod = await import("../audio/preferredJioSaavnStream");
        if (typeof (mod as { resolveBestJioSaavnStream?: unknown }).resolveBestJioSaavnStream === "function") {
          fallbackTriedThisCall = true;
          const unified = await (mod as {
            resolveBestJioSaavnStream: (s: Song, v: string, q: string, sig?: AbortSignal) => Promise<YouTubeStream | null>;
          }).resolveBestJioSaavnStream(song, videoId, requestedQuality, signal);
          if (signal?.aborted) throw new Error("YouTube request cancelled");
          if (unified) return unified;
        } else {
          const alternate = await mod.preferredJioSaavnStream(song, videoId, signal);
          if (signal?.aborted) throw new Error("YouTube request cancelled");
          if (alternate) return alternate;
          // First priority JioSaavn: follow strict check with resilient official matcher before touching YouTube.
          const saavnPrimary = await tryJioSaavnFallback();
          if (saavnPrimary) return saavnPrimary;
        }
      } catch (err) {
        if (signal?.aborted || (err instanceof Error && err.message === "YouTube request cancelled")) throw err;
        // Optional source availability must not prevent original playback.
      }
    }
    try {
      return await invokeYouTubeStreamWithBudget(videoId, requestedQuality, signal);
    } catch (ytError) {
      if (signal?.aborted || (ytError instanceof Error && ytError.message === "YouTube request cancelled")) throw ytError;
      const fallback = await tryJioSaavnFallback();
      if (fallback) return fallback;
      throw ytError;
    }
  })().then((stream) => {
    if (!stream.url.startsWith("https://") || stream.expiresAt <= Date.now()) throw new Error("Audio stream expired");
    if (pending.get(key) !== promise) throw new Error("Audio stream request superseded");
    stream.requestedQuality = requestedQuality;
    stream.preferJioSaavn = preferJioSaavn;
    if (latest.get(song.id) === promise) {
      if (streams.size >= 60) streams.delete(streams.keys().next().value!);
      streams.set(song.id, stream);
    }
    return stream;
  }).finally(() => {
    if (pending.get(key) === promise) pending.delete(key);
    if (latest.get(song.id) === promise) latest.delete(song.id);
  });
  pending.set(key, promise);
  latest.set(song.id, promise);
  return promise;
}
export function invalidateYouTubeStream(song: Pick<Song, "id">, rejectProfile = false): void {
  const previous = streams.get(song.id);
  if (rejectProfile && previous?.clientProfile === "JIOSAAVN") {
    if (rejectedAlternates.size >= 60) rejectedAlternates.delete(rejectedAlternates.keys().next().value!);
    rejectedAlternates.set(`${song.id}:${previous.clientProfile}`, Date.now());
  } else if (rejectProfile && previous) {
    transport?.rejectStream(previous.resolutionId);
    if (rejectedYouTubeStreams.size >= 60) rejectedYouTubeStreams.delete(rejectedYouTubeStreams.keys().next().value!);
    rejectedYouTubeStreams.set(song.id, Date.now());
    void import("../audio/preferredJioSaavnStream")
      .then((mod) => mod.clearJioSaavnMissCacheForSong?.(song.id))
      .catch(() => {});
  }
  streams.delete(song.id);
  latest.delete(song.id);
  for (const key of pending.keys()) if (key.startsWith(`${song.id}:`)) pending.delete(key);
}
export function rejectYouTubeStream(song: Song): void { invalidateYouTubeStream(song, true); }
export function youTubeSongWithStream(song: Song, stream = peekYouTubeStream(song)): Song {
  return stream ? { ...song, ...playbackStreamMetadata(stream), audioUrl: stream.url, youtubeAudioExpiresAt: stream.expiresAt,
    duration: playbackDuration(song.duration, stream.durationSeconds) } : song;
}
export function youTubePlaybackErrorDetails(error: unknown): string {
  return (error instanceof Error ? `${error.name}: ${error.message}` : String(error))
    .replace(/https?:\/\/[^\s"']+/g, "[URL]")
    .replace(/(authorization|cookie|token|signature)\s*[:=]\s*[^\s,;]+/gi, "$1=[redacted]")
    .slice(0, 2000);
}
/** A provider verification rejection cannot be repaired by a short network retry. */
export function isYouTubeVerificationError(error: unknown): boolean {
  return /LOGIN_REQUIRED|SIGN_IN_REQUIRED|confirm.*not a bot/i.test(youTubePlaybackErrorDetails(error));
}
export function youTubePlaybackErrorMessage(error: unknown): string {
  const message = youTubePlaybackErrorDetails(error);
  if (/allow audio in this browser/i.test(message)) return "Tap Play to allow audio in this browser.";
  if (isYouTubeVerificationError(error))
    return "This track requires verification. Try again later or choose another track.";
  if (/INVALID_VIDEO_ID/i.test(message)) return "This song has an invalid playback link. Choose another track.";
  if (/NO_DIRECT_AUDIO_URL|UNSUPPORTED_FORMAT/i.test(message)) return "No supported audio stream is available for this track.";
  if (/RATE_LIMITED|HTTP 429/i.test(message)) return "The music service is busy. Please try again later.";
  if (/MEDIA_FORBIDDEN/i.test(message)) return "Could not access this song's audio stream. Tap Play to retry.";
  if (/sign in/i.test(message))
    return "This track needs sign-in outside Mavrixfy. Try another version.";
  if (/timed out|timeout|aborterror/i.test(message)) return "Mavrixfy Music playback timed out. Tap Play to retry.";
  if (/network request failed|failed to fetch|audio (?:GET )?HTTP/i.test(message))
    return "Could not connect to this song's audio stream. Tap Play to retry.";
  if (/private|removed|not available|video unavailable|restricted/i.test(message))
    return "This Mavrixfy Music track is unavailable right now. Tap Play to retry.";
  return "Could not play this Mavrixfy Music track. Tap Play to retry.";
}

/** Resolve a separate visual-only video stream; it never enters the audio cache. */
export function resolveYouTubeVideoStream(videoId: string, quality: string, signal?: AbortSignal): Promise<YouTubeVideoStream> {
  return invoke((module, id) => module.resolveVideoStream(videoId, quality, id), signal);
}

export function resolveOfficialYouTubeMusicVideo(song: Pick<Song, "title" | "artist" | "duration" | "artistRefs">,
  signal?: AbortSignal): Promise<string | null> {
  const query: OfficialMusicVideoQuery = {
    title: song.title,
    artist: song.artist,
    durationSeconds: song.duration,
    artistChannelIds: song.artistRefs?.map(artist => artist.id) || [],
  };
  return invoke((module, id) => module.resolveOfficialMusicVideo(query, id), signal);
}

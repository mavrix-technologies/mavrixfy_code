import type { LossyQuality, Song } from "@/lib/musicData";
import type { PlaylistResult } from "@/lib/searchRepository";
import { fetchAppApi } from "@/lib/api-config";
import {
  SPOTIFY_PODCASTS,
  SPOTIFY_PRESETS,
  type SpotifyPodcast,
  type SpotifyPreset,
} from "./spotifyPresets";
import {
  enhanceCover,
  searchLiveITunesAlbums,
  searchLiveITunesArtists,
  searchLiveITunesSongs,
} from "./itunesCatalog";

export {
  enhanceCover,
  searchLiveITunesAlbums,
  searchLiveITunesArtists,
  searchLiveITunesSongs,
  SPOTIFY_PODCASTS,
  SPOTIFY_PRESETS,
  type SpotifyPodcast,
  type SpotifyPreset,
};
export function isAudioPreviewUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  const l = url.toLowerCase();
  return (
    l.includes("preview.m4a") ||
    l.includes("audiopreview") ||
    l.includes("p.scdn.co/mp3-preview") ||
    l.includes("/preview/") ||
    (l.includes("itunes.apple.com") && l.includes("preview"))
  );
}

const spotifyPlaylistCache = new Map<string, { at: number; songs: Song[] }>();
const trackCoverCache = new Map<string, string>();

async function resolveTrackCover(tid: string | null, fallback: string): Promise<string> {
  if (!tid) return fallback;
  if (trackCoverCache.has(tid)) return trackCoverCache.get(tid)!;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(`https://open.spotify.com/oembed?url=https://open.spotify.com/track/${tid}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (data?.thumbnail_url) {
        const hd = data.thumbnail_url.replace("ab67616d00001e02", "ab67616d0000b273");
        trackCoverCache.set(tid, hd);
        return hd;
      }
    }
  } catch { }
  return fallback;
}

/**
 * Scrapes real authentic Spotify tracks directly from Spotify's embed page
 * Resolves each track's authentic 640x640 album artwork via Spotify oEmbed in parallel.
 */
export async function fetchLiveSpotifyPlaylistTracks(spotifyIdOrPresetId: string, options: { forceRefresh?: boolean; signal?: AbortSignal } = {}): Promise<Song[]> {
  const preset = SPOTIFY_PRESETS.find((p) => p.id === spotifyIdOrPresetId || p.spotifyId === spotifyIdOrPresetId);
  const cleanId = spotifyPlaylistId(spotifyIdOrPresetId);
  if (!cleanId) return [];

  const cached = spotifyPlaylistCache.get(cleanId);
  if (!options.forceRefresh && cached && Date.now() - cached.at < 10 * 60_000) return cached.songs;
  if (options.signal?.aborted) return [];
  const controller = new AbortController();
  const cancel = () => controller.abort();
  options.signal?.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(cancel, 4500);

  try {
    const url = `https://open.spotify.com/embed/playlist/${cleanId}`;
    const res = await fetch(url, {
      signal: controller.signal,
      cache: options.forceRefresh ? "no-store" : "default",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]+?)<\/script>/);
    if (!match) return [];

    const data = JSON.parse(match[1]);
    const entity = data.props?.pageProps?.state?.data?.entity;
    if (!entity || !Array.isArray(entity.trackList)) return [];

    const tracks: Song[] = await Promise.all(
      entity.trackList
        .filter((t: any) => t && t.title && t.title.trim() !== "")
        .map(async (t: any) => {
          const durSec = Math.round((t.duration || 180000) / 1000);
          const tid = t.uri ? t.uri.split(":")[2] : null;
          const cleanTid = tid || Math.random().toString(36).slice(2);
          const ownCover = t.coverArt?.sources?.[0]?.url || t.album?.images?.[0]?.url || "";
          const trackCover = ownCover || await resolveTrackCover(tid, "");
          return {
            id: `sp_${cleanTid}`,
            title: t.title,
            artist: String(t.subtitle || "Unknown Artist").replace(/\u00a0/g, " "),
            album: `Spotify · ${entity.name || preset?.name || "Playlist"}`,
            coverUrl: trackCover,
            audioUrl: "", // Never put preview in audioUrl so full-length 320kbps song is resolved
            previewUrl: t.audioPreview?.url || "",
            duration: durSec,
            genre: "Indian Music",
            source: "spotify" as const,
          };
        })
    );

    if (tracks.length > 0) {
      spotifyPlaylistCache.set(cleanId, { at: Date.now(), songs: tracks });
      if (spotifyPlaylistCache.size > 30) spotifyPlaylistCache.delete(spotifyPlaylistCache.keys().next().value!);
    }
    return tracks;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", cancel);
  }
}

export function spotifyPlaylistId(value: string): string | null {
  const preset = SPOTIFY_PRESETS.find(p => p.id === value);
  if (preset) return preset.spotifyId || null;
  const raw = value.match(/open\.spotify\.com\/(?:intl-[^/]+\/)?playlist\/([a-zA-Z0-9]{22})(?:[?/#]|$)/)?.[1]
    || value.replace(/^sp_/, "");
  return /^[a-zA-Z0-9]{22}$/.test(raw) ? raw : null;
}

const playlistMetadataCache = new Map<string, { at: number; name: string; cover: string }>();
export async function fetchSpotifyPlaylistMetadata(value: string, forceRefresh = false): Promise<{ name: string; cover: string } | null> {
  const id = spotifyPlaylistId(value);
  if (!id) return null;
  const cached = playlistMetadataCache.get(id);
  if (!forceRefresh && cached && Date.now() - cached.at < 10 * 60_000) return cached;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const response = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/playlist/${id}`)}`, { signal: controller.signal });
    if (!response.ok) return null;
    const data = await response.json();
    if (typeof data.thumbnail_url !== "string" || !data.thumbnail_url.startsWith("https://")) return null;
    const result = { at: Date.now(), name: typeof data.title === "string" ? data.title.trim() : "", cover: data.thumbnail_url };
    playlistMetadataCache.set(id, result);
    if (playlistMetadataCache.size > 60) playlistMetadataCache.delete(playlistMetadataCache.keys().next().value!);
    return result;
  } catch { return null; }
  finally { clearTimeout(timer); }
}

export async function enrichSpotifyPlaylistArtwork<T extends { id: string; name: string; image: PlaylistResult["image"]; url?: string }>(items: T[], forceRefresh = false): Promise<T[]> {
  const seen = new Set<string>();
  const result = items.filter(item => {
    const key = spotifyPlaylistId(item.url || "") || spotifyPlaylistId(item.id) || item.id;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, result.length) }, async () => {
    while (next < result.length) {
      const index = next++;
      const item = result[index];
      const metadata = await fetchSpotifyPlaylistMetadata(item.url || item.id, forceRefresh);
      if (metadata) result[index] = {
        ...item, name: metadata.name || item.name,
        image: [{ quality: "500x500", url: metadata.cover }]
      };
    }
  }));
  return result;
}

export function searchSpotifyPlaylists(query: string): PlaylistResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const isGenericSpotify = q.includes("spot") || q === "playlist";

  const words = q.split(/\s+/).filter(Boolean);

  const matched = SPOTIFY_PRESETS.filter((item) => {
    if (!item.spotifyId) return false;
    if (isGenericSpotify) return true;
    const name = item.name.toLowerCase();
    const desc = item.description.toLowerCase();
    const qStr = item.query.toLowerCase();
    return words.some((w) => name.includes(w) || desc.includes(w) || qStr.includes(w));
  }).map((item) => ({
    id: item.id,
    name: item.name,
    songCount: item.songCount || 50,
    image: [
      { quality: "50x50", url: item.coverUrl },
      { quality: "150x150", url: item.coverUrl },
      { quality: "500x500", url: item.coverUrl },
    ],
    description: `Spotify · ${item.description}`,
    url: `https://open.spotify.com/playlist/${item.spotifyId}`,
  }));

  // Also include podcasts if matching
  const matchedPodcasts: PlaylistResult[] = SPOTIFY_PODCASTS.filter((p) => {
    if (isGenericSpotify) return false;
    const title = p.title.toLowerCase();
    const pub = p.publisher.toLowerCase();
    const desc = p.description.toLowerCase();
    return words.some((w) => title.includes(w) || pub.includes(w) || desc.includes(w));
  }).map((p) => ({
    id: p.id,
    name: p.title,
    songCount: 100,
    image: [
      { quality: "50x50", url: p.coverUrl },
      { quality: "150x150", url: p.coverUrl },
      { quality: "500x500", url: p.coverUrl },
    ],
    description: `Podcast · ${p.publisher} · ${p.description}`,
  }));

  const seen = new Set<string>();
  return [...matched, ...matchedPodcasts].filter(item => {
    const key = item.url || item.id;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}

/**
 * Generates dynamic playlists matching search query.
 */
export function generateDynamicSpotifyPlaylists(
  query: string,
  topCoverUrl?: string
): PlaylistResult[] {
  const cleanQ = query.trim().toLowerCase();
  if (!cleanQ || cleanQ.length < 2) return [];

  const capQuery = query
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  const fallbackCover =
    topCoverUrl || "https://i.scdn.co/image/ab67706f00000002b30d7e201b1c0085357deb4a";

  const imgObj = [
    { quality: "50x50", url: fallbackCover },
    { quality: "150x150", url: fallbackCover },
    { quality: "500x500", url: fallbackCover },
  ];

  return [
    {
      id: `pl_dyn_this_is_${encodeURIComponent(cleanQ)}`,
      name: `This Is ${capQuery}`,
      description: `This is ${capQuery}. The essential tracks, all in one playlist.`,
      songCount: 30,
      image: imgObj,
    },
    {
      id: `pl_dyn_radio_${encodeURIComponent(cleanQ)}`,
      name: `${capQuery} Radio`,
      description: `With songs by ${capQuery} and related popular hits.`,
      songCount: 40,
      image: imgObj,
    },
    {
      id: `pl_dyn_mix_${encodeURIComponent(cleanQ)}`,
      name: `${capQuery} Mix`,
      description: `A personalized mix of ${capQuery} and today's trending songs.`,
      songCount: 35,
      image: imgObj,
    },
    {
      id: `pl_dyn_chill_${encodeURIComponent(cleanQ)}`,
      name: `${capQuery} Chill & Acoustic`,
      description: `Soothing, unplugged and mellow tracks for ${capQuery}.`,
      songCount: 25,
      image: imgObj,
    },
  ];
}

type MatchedAudio = { url: string; bitrate: number; codec?: string };
const IN_FLIGHT_FULL_SONG = new Map<string, Promise<MatchedAudio | null>>();

/** Resolve a matching recording at the caller's effective lossy quality. */
export async function resolveFullSongAudio(
  song: Song,
  quality: LossyQuality,
  signal?: AbortSignal
): Promise<MatchedAudio | null> {
  if (signal?.aborted) return null;
  // A caller's cancellation must not cancel a match another caller is using.
  if (signal) return resolveFullSongAudioUncached(song, quality, signal);
  const key = JSON.stringify([song.id || `${song.title}:${song.artist}`, quality]);
  const existing = IN_FLIGHT_FULL_SONG.get(key);
  if (existing) return existing;

  const task = resolveFullSongAudioUncached(song, quality).finally(() => {
    if (IN_FLIGHT_FULL_SONG.get(key) === task) {
      IN_FLIGHT_FULL_SONG.delete(key);
    }
  });
  IN_FLIGHT_FULL_SONG.set(key, task);
  return task;
}

async function resolveFullSongAudioUncached(
  song: Song,
  quality: LossyQuality,
  signal?: AbortSignal
): Promise<MatchedAudio | null> {
  const cleanTitle = song.title.trim();
  const primaryArtist = (song.artist || "").split(/[,&]/)[0].trim();
  const searchQ = `${cleanTitle} ${primaryArtist}`.trim();

  const [
    saavnStreamMod,
    { AUDIO_BITRATE_TARGETS, resolveAudioStreamWithQuality },
    { toDurationSeconds },
  ] = await Promise.all([
    import("@/services/audio/preferredJioSaavnStream"),
    import("@/lib/musicData"),
    import("@/utils/timeFormatters"),
  ]);
  const { matchesJioSaavnRecording } = saavnStreamMod;
  const targetBitrate = quality === "high" ? 256 : AUDIO_BITRATE_TARGETS[quality];

  const queries = [searchQ, ...(cleanTitle && cleanTitle !== searchQ ? [cleanTitle] : [])].filter(Boolean);
  for (let qIdx = 0; qIdx < queries.length; qIdx += 1) {
    if (signal?.aborted) return null;
    const q = queries[qIdx];
    try {
      const resp = await Promise.race([
        fetchAppApi(`/search/songs?query=${encodeURIComponent(q)}&limit=6&country=IN`, { signal }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 4500)),
      ]);
      if (resp?.ok) {
        const payload = await resp.json();
        const results = [
          payload?.data?.results,
          payload?.data?.songs?.results,
          payload?.data?.songs,
          payload?.results,
          payload?.songs,
          payload?.data,
        ].find(Array.isArray) || [];

        for (const raw of results) {
          if (!raw?.downloadUrl) continue;
          const candidate = {
            title: String(raw.name || raw.title || ""),
            artist: typeof raw.primaryArtists === "string"
              ? raw.primaryArtists
              : Array.isArray(raw.artists)
              ? raw.artists.map((artist: { name?: string }) => artist?.name || "").filter(Boolean).join(", ")
              : raw.artists?.primary?.map((artist: { name: string }) => artist.name).join(", ") || String(raw.artist || ""),
            duration: toDurationSeconds(raw.duration),
          } as Song;
          if (!matchesJioSaavnRecording(song, candidate)) continue;
          const best = resolveAudioStreamWithQuality(raw.downloadUrl, quality);
          const streamUrl = best?.url;
          if (streamUrl && best.bitrate > 0 && (quality === "high" ? best.bitrate >= targetBitrate : best.bitrate <= targetBitrate) &&
            streamUrl.startsWith("https://") && !isAudioPreviewUrl(streamUrl)) {
            return { url: streamUrl, bitrate: best.bitrate, codec: best.codec };
          }
        }
        // Only try secondary fallback query when the first query returned zero rows
        if (qIdx === 0 && results.length > 0) break;
      }
    } catch { }
  }

  if (signal?.aborted) return null;

  const fallback = await saavnStreamMod.fallbackToJioSaavnStream(song, song.id, quality, signal);
  if (fallback?.url && !isAudioPreviewUrl(fallback.url)) {
    return { url: fallback.url, bitrate: Math.round(fallback.bitrate / 1000), codec: fallback.codec };
  }

  if (signal?.aborted) return null;

  // Only consider candidates whose recording metadata matches the requested song.
  // A first search result, bare video ID or unlabelled server URL is not proof
  // of the same recording and must never silently replace the requested version.
  try {
    const { searchYouTubeMusic, resolveYouTubeStream } = await import("@/services/youtube/YouTubeMusic");
    const results = await searchYouTubeMusic(searchQ, "songs", signal);
    const candidates = results.songs.filter(candidate => matchesJioSaavnRecording(song, candidate)).slice(0, 2);
    for (const candidate of candidates) {
      if (signal?.aborted) return null;
      try {
        const stream = await resolveYouTubeStream(candidate, quality, false, signal);
        if (stream?.url && !isAudioPreviewUrl(stream.url)) {
          const kbps = Number.isFinite(stream.bitrate) ? Math.round(stream.bitrate / 1000) : 0;
          return { url: stream.url, bitrate: Math.max(0, kbps), codec: stream.codec };
        }
      } catch { /* Another verified match may still be available. */ }
    }
  } catch { }

  return null;
}

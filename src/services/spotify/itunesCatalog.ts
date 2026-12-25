import { FALLBACK_CONTENT_COUNTRY, getActiveContentCountry } from "@/lib/countryPreferences";
import type { Song } from "@/lib/musicData";
import type { AlbumResult, ArtistResult } from "@/lib/searchRepository";

function getITunesCountryCode(): string {
  const active = getActiveContentCountry();
  return active === "ZZ" ? FALLBACK_CONTENT_COUNTRY : active;
}

/**
 * Helper: Enhances iTunes image resolution to 600x600 HD artwork.
 */
export function enhanceCover(url: string): string {
  if (!url) return "";
  return url.replace(/100x100bb/g, "600x600bb").replace(/60x60bb/g, "600x600bb");
}

/**
 * Live Music Search via iTunes Store API scoped to the active content country.
 */
export async function searchLiveITunesSongs(query: string, limit = 25, signal?: AbortSignal): Promise<Song[]> {
  if (!query || query.trim() === "") return [];
  try {
    const country = getITunesCountryCode();
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query.trim())}&entity=song&country=${country}&limit=${limit}`;
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || [])
      .filter((t: any) => t && t.trackName)
      .map((t: any) => ({
        id: `itunes_${t.trackId}`,
        title: t.trackName || "Unknown Title",
        artist: t.artistName || "Unknown Artist",
        album: t.collectionName || t.trackName || "Single",
        coverUrl: enhanceCover(t.artworkUrl100),
        audioUrl: "", // Never put preview in audioUrl so full-length 320kbps song is resolved
        previewUrl: t.previewUrl || "",
        duration: Math.round((t.trackTimeMillis || 215000) / 1000),
        year: typeof t.releaseDate === "string" ? /^\d{4}(?=-)/.exec(t.releaseDate)?.[0] : undefined,
        genre: t.primaryGenreName || "Music",
        source: "spotify" as const,
      }));
  } catch {
    return [];
  }
}

/**
 * Live Album Search via iTunes Store API scoped to the active content country.
 */
export async function searchLiveITunesAlbums(query: string, limit = 12, signal?: AbortSignal): Promise<AlbumResult[]> {
  if (!query || query.trim() === "") return [];
  try {
    const country = getITunesCountryCode();
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query.trim())}&entity=album&country=${country}&limit=${limit}`;
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || [])
      .filter((a: any) => a && a.collectionName)
      .map((a: any) => ({
        id: `album_${a.collectionId}`,
        name: a.collectionName,
        artist: a.artistName,
        year: a.releaseDate ? String(new Date(a.releaseDate).getFullYear()) : "Recent",
        songCount: Number(a.trackCount) || 0,
        image: [
          { quality: "50x50", url: enhanceCover(a.artworkUrl100) },
          { quality: "150x150", url: enhanceCover(a.artworkUrl100) },
          { quality: "500x500", url: enhanceCover(a.artworkUrl100) },
        ],
        description: `Album · ${a.artistName}`,
      }));
  } catch {
    return [];
  }
}

/**
 * Live Artist Search via iTunes Store API scoped to the active content country.
 */
export async function searchLiveITunesArtists(query: string, limit = 10, signal?: AbortSignal): Promise<ArtistResult[]> {
  if (!query || query.trim() === "") return [];
  try {
    const country = getITunesCountryCode();
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query.trim())}&entity=musicArtist&country=${country}&limit=${limit}`;
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || [])
      .filter((ar: any) => ar && ar.artistName)
      .map((ar: any) => ({
        id: `artist_${ar.artistId}`,
        name: ar.artistName,
        subtitle: ar.primaryGenreName || "Artist",
        image: [
          { quality: "50x50", url: "https://i.scdn.co/image/ab6761610000e5ebcb6926f44f620555ba444fca" },
          { quality: "150x150", url: "https://i.scdn.co/image/ab6761610000e5ebcb6926f44f620555ba444fca" },
          { quality: "500x500", url: "https://i.scdn.co/image/ab6761610000e5ebcb6926f44f620555ba444fca" },
        ],
      }));
  } catch {
    return [];
  }
}

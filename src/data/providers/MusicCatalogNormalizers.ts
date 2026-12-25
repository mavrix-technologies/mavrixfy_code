import { getApiUrl } from "@/lib/api-config";
import { getApiCandidateBaseUrls } from "@/lib/apiUrlPolicy";
import { compactMap, mapFilter } from "@/lib/arrayUtils";
import type { JioSaavnImage, JioSaavnSong } from "@/lib/musicData";
import { toTrimmedString } from "@/utils/stringUtils";
import type {
  CatalogAlbumResult,
  CatalogPlaylistDetailsData,
  CatalogPlaylistResult,
} from "./MusicCatalogTypes";

export function getCatalogSearchBaseUrls(): string[] {
  return getApiCandidateBaseUrls(getApiUrl());
}

export const getJioSaavnSearchBaseUrls = getCatalogSearchBaseUrls;

export async function consumeResponseBody(response: Response): Promise<void> {
  try {
    await response.text();
  } catch {
    // Best effort only
  }
}

export function dedupeByPlaylistId(playlists: CatalogPlaylistResult[]): CatalogPlaylistResult[] {
  const seen = new Set<string>();
  return playlists.filter((playlist) => {
    if (!playlist?.id || seen.has(playlist.id)) return false;
    seen.add(playlist.id);
    return true;
  });
}

export function parseBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value > 0;
  const normalized = toTrimmedString(value).toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes";
}

export function normalizeImageList(raw: unknown): JioSaavnImage[] {
  if (Array.isArray(raw)) {
    const normalized = mapFilter(
      raw,
      (item) => {
        if (typeof item === "string") {
          const url = item.trim();
          return url ? { quality: "", url } : null;
        }

        if (!item || typeof item !== "object") return null;
        const image = item as { quality?: unknown; url?: unknown; link?: unknown; width?: unknown; height?: unknown };
        const url = toTrimmedString(image.url) || toTrimmedString(image.link);
        if (!url) return null;
        return {
          quality: toTrimmedString(image.quality) || imageDimensions(image.width, image.height),
          url,
        };
      },
      (item): item is JioSaavnImage => Boolean(item)
    );

    if (normalized.length > 0) return normalized;
  }

  if (raw && typeof raw === "object" && !Array.isArray(raw)) return normalizeImageList([raw]);
  const direct = toTrimmedString(raw);
  if (!direct) return [];
  return [{ quality: "", url: direct }];
}

function imageDimensions(rawWidth: unknown, rawHeight: unknown): string {
  const width = Number(rawWidth), height = Number(rawHeight);
  return Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0
    ? `${Math.round(width)}x${Math.round(height)}` : "";
}

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" ? (value as JsonRecord) : null;
}

export function parseSongCountValue(raw: unknown): number {
  const rec = asRecord(raw);
  const candidates = [
    rec?.songCount,
    rec?.song_count,
    rec?.listCount,
    rec?.list_count,
    rec?.count,
    rec?.total,
    rec?.totalSongs,
  ];

  for (const candidate of candidates) {
    const parsed = Number(candidate);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }

  if (typeof rec?.songIds === "string") {
    let count = 0;
    for (const id of rec.songIds.split(",")) {
      if (id.trim()) count += 1;
    }
    return count;
  }

  return 0;
}

export function normalizeArtistList(
  raw: unknown
): { id: string; name: string; image: JioSaavnImage[]; url: string; role: string }[] {
  if (!Array.isArray(raw)) return [];

  return mapFilter(
    raw,
    (artist: unknown, index) => {
      const rec = asRecord(artist);
      const name = toTrimmedString(rec?.name);
      if (!name) return null;

      const id = toTrimmedString(rec?.id) || `artist_${index}_${name.replace(/\s+/g, "_").toLowerCase()}`;
      return {
        id,
        name,
        image: normalizeImageList(rec?.image),
        url: toTrimmedString(rec?.url),
        role: toTrimmedString(rec?.role),
      };
    },
    (artist): artist is { id: string; name: string; image: JioSaavnImage[]; url: string; role: string } =>
      Boolean(artist)
  );
}

export function getArtistNames(artists: ReturnType<typeof normalizeArtistList>): string[] {
  return compactMap(artists, (artist) => artist.name || null);
}

export function normalizeArtists(raw: unknown): JioSaavnSong["artists"] {
  const rec = asRecord(raw);
  const primary = normalizeArtistList(rec?.primary).map(({ id, name, image, url }) => ({
    id,
    name,
    image,
    url,
  }));
  const featured = normalizeArtistList(rec?.featured).map(({ id, name, image, url }) => ({
    id,
    name,
    image,
    url,
  }));
  const all = normalizeArtistList(rec?.all).map(({ id, name, image, url, role }) => ({
    id,
    name,
    role: role || "",
    image,
    url,
  }));

  if (primary.length > 0 || featured.length > 0 || all.length > 0) {
    return {
      primary,
      featured,
      all:
        all.length > 0
          ? all
          : [...primary, ...featured].map(({ id, name, image, url }) => ({
              id,
              name,
              role: "",
              image,
              url,
            })),
    };
  }

  const fallbackNames = [
    ...compactMap(toTrimmedString(rec?.primaryArtists).split(","), (entry) => entry.trim()),
    ...compactMap(toTrimmedString(rec?.primary_artists).split(","), (entry) => entry.trim()),
    ...compactMap(toTrimmedString(rec?.artist).split(","), (entry) => entry.trim()),
    ...compactMap(toTrimmedString(rec?.singers).split(","), (entry) => entry.trim()),
  ];

  const fallbackUnique = Array.from(new Set(fallbackNames));
  const fallbackPrimary = fallbackUnique.map((name, index) => ({
    id: `artist_${index}_${name.replace(/\s+/g, "_").toLowerCase()}`,
    name,
    image: [],
    url: "",
  }));

  return {
    primary: fallbackPrimary,
    featured: [],
    all: fallbackPrimary.map(({ id, name, image, url }) => ({
      id,
      name,
      role: "",
      image,
      url,
    })),
  };
}

export function normalizePlaylistList(raw: unknown): CatalogPlaylistResult[] {
  if (!Array.isArray(raw)) return [];

  return mapFilter(
    raw,
    (playlist: unknown) => {
      const rec = asRecord(playlist);
      const moreInfo = asRecord(rec?.more_info);
      const id =
        toTrimmedString(rec?.id) ||
        toTrimmedString(rec?.listid) ||
        toTrimmedString(rec?.playlistid);
      const name = toTrimmedString(rec?.name) || toTrimmedString(rec?.title);
      const image = normalizeImageList(
        rec?.image ?? rec?.images ?? rec?.imageUrl ?? rec?.image_url
      );
      let songCount = parseSongCountValue(rec);
      if (songCount === 0 && name) {
        const topMatch = name.match(/top\s*(\d+)/i);
        if (topMatch) {
          songCount = parseInt(topMatch[1], 10);
        }
      }

      const language =
        toTrimmedString(rec?.language) ||
        toTrimmedString(rec?.lang) ||
        toTrimmedString(moreInfo?.language) ||
        toTrimmedString(moreInfo?.lang);

      return {
        id,
        name,
        image,
        songCount,
        language: language || undefined,
      };
    },
    (playlist) => {
      if (!playlist.id || !playlist.name) return false;
      const lowerName = playlist.name.toLowerCase();
      const lowerLang = playlist.language?.toLowerCase() || "";

      if (
        lowerLang === "urdu" ||
        lowerName.includes("urdu") ||
        lowerName.includes("pakistani") ||
        lowerName.includes("peshawar") ||
        lowerName.includes("karachi")
      ) {
        return false;
      }

      const unwantedLangs = ["arabic", "spanish", "french", "portuguese", "turkish", "persian", "farsi"];
      if (unwantedLangs.includes(lowerLang)) {
        return false;
      }

      if (
        lowerName.includes("recommended for you") ||
        lowerName.includes("fresh discoveries")
      ) {
        return false;
      }
      return true;
    }
  );
}

export function parsePlaylistSearchResponse(json: unknown): CatalogPlaylistResult[] {
  const root = asRecord(json);
  if (!root) return [];
  const data = asRecord(root.data);
  const playlists = asRecord(root.playlists);

  const candidates = [
    data?.results,
    asRecord(data?.playlists)?.results,
    data?.playlists,
    root.results,
    playlists?.results,
    root.playlists,
    root.data,
  ];

  for (const candidate of candidates) {
    const normalized = normalizePlaylistList(candidate);
    if (normalized.length > 0) {
      return normalized;
    }
  }

  return [];
}

export function getAlbumArtistLabel(raw: unknown): string {
  const rec = asRecord(raw);
  const artistsObj = asRecord(rec?.artists);
  const direct = [
    toTrimmedString(rec?.primaryArtists),
    toTrimmedString(rec?.primary_artists),
    toTrimmedString(rec?.artist),
    toTrimmedString(rec?.subtitle),
  ].find(Boolean);
  if (direct) return direct;

  const primary = normalizeArtistList(artistsObj?.primary);
  const primaryNames = getArtistNames(primary);
  if (primaryNames.length > 0) return primaryNames.join(", ");

  const all = normalizeArtistList(artistsObj?.all);
  const allNames = Array.from(new Set(getArtistNames(all)));
  return allNames.slice(0, 3).join(", ");
}

export function normalizeAlbumList(raw: unknown): CatalogAlbumResult[] {
  if (!Array.isArray(raw)) return [];

  return mapFilter(
    raw,
    (album: unknown) => {
      const rec = asRecord(album);
      const id =
        toTrimmedString(rec?.id) ||
        toTrimmedString(rec?.albumId) ||
        toTrimmedString(rec?.albumid) ||
        toTrimmedString(rec?._id);
      const name = toTrimmedString(rec?.name) || toTrimmedString(rec?.title);
      const image = normalizeImageList(
        rec?.image ?? rec?.images ?? rec?.imageUrl ?? rec?.image_url
      );

      return {
        id,
        name,
        image,
        songCount: parseSongCountValue(rec),
        year: toTrimmedString(rec?.year) || undefined,
        language: toTrimmedString(rec?.language) || toTrimmedString(rec?.lang) || undefined,
        url: toTrimmedString(rec?.url) || toTrimmedString(rec?.perma_url) || undefined,
        artist: getAlbumArtistLabel(rec) || undefined,
        description: toTrimmedString(rec?.description) || undefined,
      };
    },
    (album) => Boolean(album.id && album.name)
  );
}

export function parseAlbumSearchResponse(json: unknown): CatalogAlbumResult[] {
  const root = asRecord(json);
  if (!root) return [];
  const data = asRecord(root.data);
  const albums = asRecord(root.albums);

  const candidates = [
    data?.results,
    asRecord(data?.albums)?.results,
    data?.albums,
    root.results,
    albums?.results,
    root.albums,
    root.data,
  ];

  for (const candidate of candidates) {
    const normalized = normalizeAlbumList(candidate);
    if (normalized.length > 0) {
      return normalized;
    }
  }

  return [];
}

export function normalizePlaylistSong(raw: unknown): JioSaavnSong | null {
  const rec = asRecord(raw);
  if (!rec) return null;
  const moreInfo = asRecord(rec.more_info);

  const id =
    toTrimmedString(rec.id) ||
    toTrimmedString(rec.songid) ||
    toTrimmedString(rec.songId) ||
    toTrimmedString(rec._id);
  const name = toTrimmedString(rec.name) || toTrimmedString(rec.title) || toTrimmedString(rec.song);
  if (!id || !name) return null;

  const albumRaw = rec.album;
  const albumObj = asRecord(albumRaw);
  const albumName =
    typeof albumRaw === "string"
      ? toTrimmedString(albumRaw)
      : toTrimmedString(albumObj?.name) || toTrimmedString(moreInfo?.album);
  const albumId =
    typeof albumRaw === "string"
      ? ""
      : toTrimmedString(albumObj?.id) || toTrimmedString(moreInfo?.album_id);
  const albumUrl =
    typeof albumRaw === "string"
      ? ""
      : toTrimmedString(albumObj?.url) || toTrimmedString(moreInfo?.album_url);

  const downloadUrlCandidate =
    rec.downloadUrl ??
    rec.download_url ??
    moreInfo?.downloadUrl ??
    moreInfo?.download_url;
  const audioUrlCandidate =
    rec.audioUrl ??
    rec.audio_url ??
    rec.media_url ??
    moreInfo?.media_url ??
    moreInfo?.preview_url;

  const durationValue = Number(rec.duration ?? moreInfo?.duration ?? 0);

  return {
    id,
    name,
    type: toTrimmedString(rec.type) || "song",
    year: toTrimmedString(rec.year) || toTrimmedString(rec.release_date),
    duration: Number.isFinite(durationValue) ? Math.max(0, durationValue) : 0,
    language: toTrimmedString(rec.language) || toTrimmedString(rec.lang),
    album: {
      id: albumId,
      name: albumName,
      url: albumUrl,
    },
    artists: normalizeArtists(rec.artists ?? rec.artistMap ?? rec),
    image: normalizeImageList(
      rec.image ??
        rec.images ??
        rec.image_url ??
        rec.imageUrl ??
        moreInfo?.image ??
        moreInfo?.albumArt
    ),
    downloadUrl: (downloadUrlCandidate ?? audioUrlCandidate) as JioSaavnSong["downloadUrl"],
    audioUrl: (audioUrlCandidate ?? downloadUrlCandidate) as JioSaavnSong["audioUrl"],
    url: toTrimmedString(rec.url) || toTrimmedString(rec.perma_url),
  };
}

export function normalizePlaylistDetailsData(raw: unknown): CatalogPlaylistDetailsData | null {
  const rec = asRecord(raw);
  if (!rec) return null;
  const data = asRecord(rec.data);
  const id =
    toTrimmedString(rec.id) ||
    toTrimmedString(rec.listid) ||
    toTrimmedString(rec.playlistid);
  const name = toTrimmedString(rec.name) || toTrimmedString(rec.title);
  if (!id || !name) return null;

  const songArrays = [
    rec.songs,
    rec.list,
    rec.results,
    rec.tracks,
    data?.songs,
    data?.results,
  ];
  let selectedSongArray: unknown[] = [];
  for (const candidate of songArrays) {
    if (Array.isArray(candidate) && candidate.length > 0) {
      selectedSongArray = candidate;
      break;
    }
  }

  const songs = mapFilter(
    selectedSongArray,
    (song) => normalizePlaylistSong(song),
    (song): song is JioSaavnSong => Boolean(song)
  );
  const songCount = parseSongCountValue(rec) || songs.length;
  const imageValue = rec.image ?? rec.images ?? rec.imageUrl ?? rec.image_url;
  const normalizedImage = normalizeImageList(imageValue);

  return {
    id,
    name,
    description: toTrimmedString(rec.description) || toTrimmedString(rec.subtitle) || undefined,
    type: toTrimmedString(rec.type) || undefined,
    year: toTrimmedString(rec.year) || undefined,
    playCount: Number(rec.playCount || rec.play_count || 0) || undefined,
    language: toTrimmedString(rec.language) || toTrimmedString(rec.lang) || undefined,
    explicitContent: parseBoolean(rec.explicitContent ?? rec.explicit_content),
    songCount,
    url: toTrimmedString(rec.url) || toTrimmedString(rec.perma_url) || undefined,
    image: normalizedImage.length > 0 ? normalizedImage : toTrimmedString(imageValue),
    songs,
  };
}

export function parsePlaylistDetailsResponse(json: unknown): CatalogPlaylistDetailsData | null {
  const root = asRecord(json);
  if (!root) return null;
  const data = asRecord(root.data);
  const dataResults = Array.isArray(data?.results) ? data.results : undefined;
  const rootResults = Array.isArray(root.results) ? root.results : undefined;

  const candidates: unknown[] = [
    data?.playlist,
    dataResults?.[0],
    data?.results,
    root.data,
    root.playlist,
    rootResults?.[0],
    root.results,
    root.result,
    root,
  ];

  for (const candidate of candidates) {
    const normalized = normalizePlaylistDetailsData(candidate);
    if (normalized) {
      return normalized;
    }
  }

  return null;
}

export function buildImagesFromSingleUrl(imageUrl: string): JioSaavnImage[] {
  if (!imageUrl) return [];
  const match = imageUrl.match(/([-_])(50x50|150x150|500x500)\.jpg/);
  if (match) {
    const sep = match[1];
    const cleanUrl = imageUrl.replace(/[-_](50x50|150x150|500x500)\.jpg/, ".jpg");
    const urlWithoutParams = cleanUrl.split("?")[0];
    const params = cleanUrl.includes("?") ? "?" + cleanUrl.split("?")[1] : "";
    const base = urlWithoutParams.replace(/\.jpg$/, "");
    return [
      { quality: "50x50", url: `${base}${sep}50x50.jpg${params}` },
      { quality: "150x150", url: `${base}${sep}150x150.jpg${params}` },
      { quality: "500x500", url: `${base}${sep}500x500.jpg${params}` },
    ];
  }
  return [
    { quality: "50x50", url: imageUrl },
    { quality: "150x150", url: imageUrl },
    { quality: "500x500", url: imageUrl },
  ];
}

export function mapHomepageItemToPlaylistResult(itemInput: unknown): CatalogPlaylistResult {
  const item = asRecord(itemInput) ?? {};
  const isSong = item.type === "song";
  const isAlbum = item.type === "album" || item.type === "album_playlist";
  const titleObj = asRecord(item.title);

  const name =
    (typeof item.title === "string" ? item.title : toTrimmedString(titleObj?.text)) ||
    toTrimmedString(item.name) ||
    "Untitled";

  const rawPath =
    toTrimmedString(item.perma_url) ||
    toTrimmedString(item.url) ||
    toTrimmedString(titleObj?.action) ||
    toTrimmedString(item.action) ||
    "";
  const url = rawPath.startsWith("/") ? `https://www.jiosaavn.com${rawPath}` : rawPath;

  let imageList: JioSaavnImage[];
  if (Array.isArray(item.image) && item.image.length > 0) {
    const first = item.image[0];
    const firstObj = asRecord(first);
    if (firstObj && (firstObj.url || firstObj.link)) {
      imageList = item.image.map((img: unknown) => {
        const imgRec = asRecord(img);
        return {
          quality: toTrimmedString(imgRec?.quality) || "500x500",
          url: toTrimmedString(imgRec?.url) || toTrimmedString(imgRec?.link) || "",
        };
      });
    } else {
      imageList = buildImagesFromSingleUrl(typeof first === "string" ? first : "");
    }
  } else {
    imageList = buildImagesFromSingleUrl(
      typeof item.image === "string" ? item.image : ""
    );
  }

  // Calculate accurate song count: NEVER default to a fake "5"
  let songCount = 0;
  if (isSong) {
    songCount = 1;
  } else {
    const parsed = parseSongCountValue(item);
    if (parsed > 0) {
      songCount = parsed;
    } else {
      const topMatch = name.match(/top\s*(\d+)/i);
      if (topMatch) {
        songCount = parseInt(topMatch[1], 10);
      }
    }
  }

  let description = "";
  if (typeof item.subtitle === "string" && item.subtitle.trim()) {
    description = item.subtitle.trim();
  } else if (Array.isArray(item.be_subtitle) && item.be_subtitle.length > 0) {
    description = item.be_subtitle.flatMap((s: unknown) => {
      const text = toTrimmedString(asRecord(s)?.text);
      return text ? [text] : [];
    }).join(", ");
  } else if (Array.isArray(item.subtitle) && item.subtitle.length > 0) {
    description = item.subtitle.flatMap((s: unknown) => {
      const text = toTrimmedString(asRecord(s)?.text);
      return text ? [text] : [];
    }).join(", ");
  }

  // If description is empty, provide a clean, descriptive label
  if (!description) {
    if (songCount > 0) {
      description = `${songCount} ${songCount === 1 ? "song" : "songs"}`;
    } else if (isSong) {
      description = "Song";
    } else if (isAlbum) {
      description = "Album";
    } else {
      description = "Playlist";
    }
  }

  return {
    id: toTrimmedString(item.id),
    name,
    image: imageList,
    songCount,
    url,
    description,
    language: toTrimmedString(item.language) || "hindi",
    type: isSong ? "song" : isAlbum ? "album" : "playlist",
  };
}

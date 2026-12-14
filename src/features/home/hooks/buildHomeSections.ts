import { shouldIncludeRegionalSection } from "@/lib/musicLanguages";
import type { HomeSectionItem } from "./useHomeSectionData";
import type { YouTubeHomeSection } from "@/services/youtube/YouTubeMusic";
import type { MavrixfyCategory } from "../constants/homeNavConstants";

const minimumShelfSize = 7;

export type HomeListItem = HomeSectionItem
  | { id: "youtube-quick-picks"; type: "youtube-quick-picks" }
  | { id: "youtube-status"; type: "youtube-status"; emptyMessage?: string }
  | { id: "releases-status"; type: "releases-status" }
  | { id: "trending-status"; type: "trending-status" }
  | { id: "playlist-region"; type: "playlist-region"; hasPlaylists: boolean }
  | { id: string; type: "youtube-section"; section: YouTubeHomeSection };

function rows(sections: YouTubeHomeSection[]): HomeListItem[] {
  return sections.map(section => ({ id: section.id, type: "youtube-section", section }));
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter(item => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function withoutPlaylists(section: YouTubeHomeSection): YouTubeHomeSection {
  const albums = section.playlists.filter(item => item.kind === "album");
  return albums.length === section.playlists.length ? section : { ...section, playlists: albums };
}

export function buildHomeSections(
  category: MavrixfyCategory,
  youtubeEnabled: boolean,
  home: YouTubeHomeSection[],
  localSections: HomeSectionItem[],
  explore: YouTubeHomeSection[] = [],
  preferredLanguages?: readonly string[],
  playlistSuggestions?: YouTubeHomeSection[],
  hindiEditorial: YouTubeHomeSection[] = [],
): HomeListItem[] {
  if (!youtubeEnabled || category === "Recently Played") return localSections;
  if (category === "Spotify") {
    return localSections.filter(item => item.type === "category" && item.category?.id.startsWith("spotify"));
  }

  const visible = (sections: YouTubeHomeSection[]) => sections.filter(section =>
    (section.songs.length || section.playlists.length) &&
    shouldIncludeRegionalSection(section.title, preferredLanguages));
  const homeSections = visible(home);
  const exploreSections = visible(explore);
  function editorial(kind: "new-releases" | "trending") {
    const fromExplore = exploreSections.filter(section => section.category === kind);
    return fromExplore.length ? fromExplore : homeSections.filter(section => section.category === kind);
  }

  const releaseShelves = editorial("new-releases");
  const trending = editorial("trending");
  const hindiReleases = hindiEditorial.filter(section => section.category === "new-releases");
  const hindiSongs = hindiEditorial.filter(section => section.category === "trending");
  const releases: YouTubeHomeSection = {
    id: "youtube-new-releases",
    title: "New Releases",
    category: "new-releases",
    songs: uniqueById(releaseShelves.flatMap(section => section.songs)),
    playlists: uniqueById(releaseShelves.flatMap(section => section.playlists).filter(item => item.kind === "album")),
  };
  const selectedReleases = [...hindiReleases, ...(shelfSize(releases) ? [releases] : [])];
  const releaseRows: HomeListItem[] = selectedReleases.length
    ? rows(packShortShelves(selectedReleases, "new-releases", "New Releases", "new-releases"))
    : [{ id: "releases-status", type: "releases-status" }];
  if (category === "New Releases") return releaseRows;
  const trendingMusic = trending.map(withoutPlaylists).filter(shelfSize);
  const fullTrending = trendingMusic.filter(section => shelfSize(section) >= minimumShelfSize);
  const trendingRows = fullTrending.length ? fullTrending : hindiSongs;
  if (category === "Trending") {
    const available = trendingRows.length ? trendingRows : packShortShelves(trendingMusic, "trending", "Trending");
    return available.length ? rows(available) : [{ id: "trending-status", type: "trending-status" }];
  }

  const discovery = uniqueById([...homeSections, ...exploreSections])
    .filter(section => section.category !== "new-releases" && section.category !== "trending");
  const catalog = uniqueById([...selectedReleases, ...trendingRows, ...discovery]);
  const quickPicks: HomeListItem = { id: "youtube-quick-picks", type: "youtube-quick-picks" };
  const status: HomeListItem = { id: "youtube-status", type: "youtube-status" };
  if (category === "Songs" || category === "Albums") {
    const filtered = catalog
      .map(section => ({
        ...section,
        songs: category === "Songs" ? section.songs : [],
        playlists: category === "Songs" ? [] : section.playlists.filter(item => item.kind === "album"),
      }))
      .filter(section => section.songs.length || section.playlists.length);
    return [
      ...(category === "Songs" ? [quickPicks] : []),
      ...rows(packShortShelves(filtered, category.toLowerCase(), `More ${category.toLowerCase()}`)),
      { ...status, emptyMessage: filtered.length === 0 && category !== "Songs" ? `No ${category.toLowerCase()} available right now.` : undefined },
    ];
  }

  const regionalPlaylists = playlistShelves(playlistSuggestions ?? []);
  const preferredPlaylists = regionalPlaylists.length ? regionalPlaylists : playlistShelves([...releaseShelves, ...trending, ...discovery]);
  const suggestions = preferredPlaylists.length ? preferredPlaylists : playlistShelves([...home, ...explore]);
  const playlistRegion: HomeListItem = { id: "playlist-region", type: "playlist-region", hasPlaylists: suggestions.length > 0 };
  if (category === "Playlists") return [playlistRegion, ...rows(suggestions)];

  return uniqueById([
    quickPicks,
    ...localSections.filter(item => item.type === "recently-played"),
    ...releaseRows,
    ...rows(trendingRows),
    ...localSections.filter(item => item.type === "artists"),
    ...rows(packShortShelves(discovery.map(withoutPlaylists).filter(shelfSize), "discover", "More music")),
    status,
    playlistRegion,
    ...rows(suggestions),
  ]);
}

function playlistShelves(sections: YouTubeHomeSection[]): YouTubeHomeSection[] {
  const seen = new Set<string>();
  const shelves = sections.flatMap(section => {
    const playlists = section.playlists.filter(item => {
      if (item.kind === "album" || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
    return playlists.length ? [{
      id: `playlists-${section.id}`, title: section.title, songs: [], playlists,
    }] : [];
  });
  return packShortShelves(shelves, "playlists", "More playlists");
}

function shelfSize(section: YouTubeHomeSection) {
  return section.songs.length + section.playlists.length;
}

function packShortShelves(sections: YouTubeHomeSection[], id: string, title: string, category?: YouTubeHomeSection["category"]) {
  const full = sections.filter(section => shelfSize(section) >= minimumShelfSize);
  const short = sections.filter(section => shelfSize(section) < minimumShelfSize);
  if (!short.length) return full;
  const pooled = {
    id: `youtube-more-${id}`, title, category,
    songs: uniqueById(short.flatMap(section => section.songs)),
    playlists: uniqueById(short.flatMap(section => section.playlists)),
  };
  if (full.length && shelfSize(pooled) < minimumShelfSize) return full;
  return [...full, short.length === 1 ? short[0] : pooled];
}

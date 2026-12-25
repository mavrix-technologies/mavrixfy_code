import type { HomeSectionItem } from "./useHomeSectionData";
import type { YouTubeHomeSection } from "@/services/youtube/YouTubeMusic";
import type { MavrixfyCategory } from "../constants/homeNavConstants";

export type HomeListItem = HomeSectionItem
  | { id: "youtube-quick-picks"; type: "youtube-quick-picks" }
  | { id: "youtube-status"; type: "youtube-status"; emptyMessage?: string }
  | { id: "releases-status"; type: "releases-status" }
  | { id: "trending-status"; type: "trending-status" }
  | { id: "playlist-region"; type: "playlist-region"; hasPlaylists: boolean }
  | { id: "home-ad-native"; type: "ad-native" }
  | { id: "home-ad-banner"; type: "ad-banner" }
  | { id: string; type: "youtube-section"; section: YouTubeHomeSection };

function rows(sections: YouTubeHomeSection[]): HomeListItem[] {
  return sections
    .filter(section => section.songs.length > 0 || section.playlists.length > 0)
    .map(section => ({ id: section.id, type: "youtube-section", section }));
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter(item => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function playlistOnlyShelves(sections: YouTubeHomeSection[]): YouTubeHomeSection[] {
  const seen = new Set<string>();
  return sections.flatMap(section => {
    const playlists = section.playlists.filter(item => {
      if (item.kind === "album" || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
    return playlists.length
      ? [{ id: `playlists-${section.id}`, title: section.title, songs: [], playlists }]
      : [];
  });
}

/**
 * Exact Youtify-style Home display layout driven uniformly by the selected
 * country's FEmusic_charts response (Trending, Top Music Videos, Top Artists,
 * Video Charts, Genres, and any additional chart shelves).
 * No hardcoded India/language filtering, no short-shelf hiding, no stripping.
 */
export function buildHomeSections(
  category: MavrixfyCategory,
  youtubeEnabled: boolean,
  home: YouTubeHomeSection[],
  localSections: HomeSectionItem[],
  _explore: YouTubeHomeSection[] = [],
  _preferredLanguages?: readonly string[],
  playlistSuggestions?: YouTubeHomeSection[],
): HomeListItem[] {
  if (!youtubeEnabled || category === "Recently Played") return localSections;
  if (category === "Spotify") {
    return localSections.filter(item => item.type === "category" && item.category?.id.startsWith("spotify"));
  }

  const allSections = uniqueById(home.filter(s => s.songs.length > 0 || s.playlists.length > 0));
  const songSections = allSections.filter(s => s.songs.length > 0);
  const trendingSongSections = songSections.filter(s => s.id !== "youtube-for-you");
  const playlistSections = allSections.filter(s => s.songs.length === 0 && s.playlists.length > 0);

  const quickPicks: HomeListItem = { id: "youtube-quick-picks", type: "youtube-quick-picks" };
  const status: HomeListItem = { id: "youtube-status", type: "youtube-status" };

  if (category === "Trending") {
    return trendingSongSections.length
      ? rows(trendingSongSections)
      : [{ id: "trending-status", type: "trending-status" }];
  }

  if (category === "New Releases") {
    const releaseSections = allSections.filter(s => s.category === "new-releases");
    if (releaseSections.length) return rows(releaseSections);
    return trendingSongSections.length
      ? rows(trendingSongSections)
      : [{ id: "releases-status", type: "releases-status" }];
  }

  if (category === "Songs") {
    const onlySongs = songSections.map(s => ({ ...s, playlists: [] }));
    return [quickPicks, ...rows(onlySongs), status];
  }

  if (category === "Albums") {
    const albumSections = allSections
      .map(s => ({ ...s, songs: [], playlists: s.playlists.filter(p => p.kind === "album") }))
      .filter(s => s.playlists.length > 0);
    return [
      ...rows(albumSections),
      { ...status, emptyMessage: albumSections.length === 0 ? "No albums available right now." : undefined },
    ];
  }

  const chartPlaylistShelves = playlistOnlyShelves(
    playlistSections.length ? playlistSections : (playlistSuggestions ?? [])
  );

  if (category === "Playlists") {
    return chartPlaylistShelves.length
      ? rows(chartPlaylistShelves)
      : [{ ...status, emptyMessage: "No playlists available right now." }];
  }

  // Pure official FEmusic_charts Home order:
  // Quick Picks (only song section) → Recently Played → first chart playlists
  // → Top Artists (center) → Native Ad → remaining chart playlists → Inline Banner.
  const playlistRows = rows(chartPlaylistShelves);
  const artistRows = localSections.filter(item => item.type === "artists");
  const splitIndex = Math.ceil(playlistRows.length / 2);
  const firstHalf = playlistRows.slice(0, splitIndex);
  const secondHalf = playlistRows.slice(splitIndex);
  const adNativeRow: HomeListItem[] = playlistRows.length >= 2 ? [{ id: "home-ad-native", type: "ad-native" }] : [];
  const adBannerRow: HomeListItem[] = playlistRows.length >= 4 ? [{ id: "home-ad-banner", type: "ad-banner" }] : [];
  return uniqueById([
    quickPicks,
    ...localSections.filter(item => item.type === "recently-played"),
    ...firstHalf,
    ...artistRows,
    ...adNativeRow,
    ...secondHalf,
    ...adBannerRow,
    status,
  ]);
}

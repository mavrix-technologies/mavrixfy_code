export interface MusicCategoryItem {
  id: MavrixfyCategory;
  label: string;
}

export const MAVRIXFY_MUSIC_CATEGORIES: readonly MusicCategoryItem[] = [
  { id: "All", label: "All" },
  { id: "Spotify", label: "Featured" },
  { id: "Songs", label: "Songs" },
  { id: "Playlists", label: "Playlists" },
  { id: "Albums", label: "Albums" },
  { id: "New Releases", label: "New Releases" },
  { id: "Trending", label: "Trending" },
  { id: "Recently Played", label: "Recent" },
] as const;

export type MavrixfyCategory = "All" | "Spotify" | "Songs" | "Playlists" | "Albums" | "New Releases" | "Trending" | "Recently Played";

export const UNIFIED_HEADER_TOP_BAR_HEIGHT = 48;
export const UNIFIED_HEADER_MENU_HEIGHT = 50;

import { getCountryDisplayName, normalizeIsoCountryCode } from "@/lib/countryPreferences";
import type { Song } from "@/lib/musicData";
import type { ResultFilter } from "@/lib/searchResults";
import type { SearchHistoryItem } from "@/lib/storage";
import type Ionicons from "@expo/vector-icons/Ionicons";

export interface RecentSearchItem {
  id: string;
  label: string;
  subtitle?: string;
  imageUrl?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  type?: "song" | "playlist" | "artist" | "query";
  song?: Song;
}

export interface BrowseCategory {
  id: string;
  title: string;
  color: string;
  imageUrl: string;
  icon?: keyof typeof Ionicons.glyphMap;
  isHero?: boolean;
}

export const RESULT_FILTERS: { key: ResultFilter; label: string }[] = [
  { key: "songs", label: "Songs" },
  { key: "artists", label: "Artists" },
  { key: "playlists", label: "Playlists" },
];

export const CARD_ROTATION_PATTERN = [-11, 8, -7, 10, -5, 6] as const;

export function getRouteSearchQuery(params: { q?: string | string[]; name?: string | string[] }): string {
  const incomingQuery = Array.isArray(params.q)
    ? params.q[0]
    : params.q || (Array.isArray(params.name) ? params.name[0] : params.name);
  return String(incomingQuery || "").trim();
}

export function normalizeRecentSearchLabel(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function toRecentSearchItem(item: SearchHistoryItem): RecentSearchItem {
  if (item.type === "song" && item.song) {
    return {
      id: item.id,
      label: item.label,
      subtitle: item.subtitle,
      imageUrl: item.imageUrl || item.song.coverUrl,
      type: "song",
      song: item.song,
    };
  }

  return {
    id: item.id,
    label: item.label,
    type: "query",
    icon: "search",
  };
}

export function toRecentSearchItems(items: SearchHistoryItem[]): RecentSearchItem[] {
  return items.map(toRecentSearchItem);
}

const CARD_COLORS = [
  "#8400e7",
  "#e91429",
  "#006450",
  "#148a08",
  "#bc5900",
  "#e1118c",
  "#dc148c",
  "#503750",
  "#27856a",
  "#777777",
] as const;

const COUNTRY_BROWSE_TITLES: Record<string, readonly string[]> = {
  IN: ["Bollywood", "Punjabi", "Indian Pop", "South Cinema", "Desi Hip-Hop", "Romance", "Lo-Fi Chill", "Devotional", "Workout"],
  US: ["Pop Hits", "Hip-Hop & Rap", "Country", "R&B & Soul", "Rock", "Dance & Electronic", "Latin", "Lo-Fi Chill", "Workout"],
  GB: ["UK Charts", "Grime & Rap", "Indie Rock", "Pop Hits", "Dance & Electronic", "R&B & Soul", "Acoustic", "Lo-Fi Chill", "Workout"],
  JP: ["J-Pop", "Anime", "City Pop", "J-Rock", "Hip-Hop", "Electronic", "Ballads", "Lo-Fi Chill", "Workout"],
  KR: ["K-Pop", "K-Hip-Hop", "K-R&B", "K-Indie", "OST & Ballads", "Dance", "Pop", "Lo-Fi Chill", "Workout"],
  BR: ["Sertanejo", "Funk Brasil", "MPB", "Pop Brasil", "Pagode & Samba", "Rap Nacional", "Rock", "Lo-Fi Chill", "Workout"],
  MX: ["Regional Mexicano", "Reggaeton", "Latin Pop", "Corridos", "Rock en Español", "Cumbia", "Trap Latino", "Lo-Fi Chill", "Workout"],
  ES: ["Latin Pop", "Reggaeton", "Flamenco Pop", "Urbano", "Rock en Español", "Indie", "Dance", "Lo-Fi Chill", "Workout"],
  DE: ["Deutschrap", "Schlager", "Pop", "Techno & House", "Rock", "Indie", "Hip-Hop", "Lo-Fi Chill", "Workout"],
  FR: ["French Pop", "Rap Français", "Chanson", "Electro", "R&B", "Afrobeats", "Rock", "Lo-Fi Chill", "Workout"],
  PK: ["Coke Studio", "Punjabi", "Urdu Pop", "Qawwali", "Ghazals", "Hip-Hop", "Romance", "Lo-Fi Chill", "Workout"],
};

const CARD_ICONS: readonly (keyof typeof Ionicons.glyphMap)[] = [
  "flame-outline",
  "musical-notes-outline",
  "radio-outline",
  "disc-outline",
  "headset-outline",
  "sparkles-outline",
  "heart-outline",
  "pulse-outline",
  "barbell-outline",
];

export function getBrowseCategoriesForCountry(country?: string | null): BrowseCategory[] {
  const code = normalizeIsoCountryCode(country) ?? "US";
  const countryName = getCountryDisplayName(code);
  const titles = COUNTRY_BROWSE_TITLES[code] ?? [
    `Top Hits ${countryName}`,
    "Pop",
    "Hip-Hop",
    "Dance & Electronic",
    "Rock",
    "R&B & Soul",
    "Indie",
    "Chill Vibes",
    "Workout",
  ];
  return titles.map((title, index) => ({
    id: `${code.toLowerCase()}_${title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
    title,
    color: CARD_COLORS[index % CARD_COLORS.length],
    isHero: index === 0,
    imageUrl: "",
    icon: CARD_ICONS[index % CARD_ICONS.length],
  }));
}

export const STITCH_BROWSE_CATEGORIES: BrowseCategory[] = getBrowseCategoriesForCountry("US");

export function stableHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

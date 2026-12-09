import type { ArtistCard } from "@/data/providers/ArtistProvider";
import type { FirestorePlaylist } from "@/lib/firestore";
import type { Song } from "@/lib/musicData";
import type { MavrixfyCategory } from "../constants/homeNavConstants";
import type { HomeListItem } from "./buildHomeSections";
import { HOME_CATEGORY_TITLES } from "./useHomeSectionData";

const MAX_GROUPS = 32;
const MAX_CANDIDATES = 8;

type GroupKind = "songs" | "collections" | "artists";
type CandidateGroup = { title: string; kind: GroupKind; items: string[] };
type Rank = { group: number; picks: number[] };

type HomeContent = {
  rows: HomeListItem[];
  quickPicks: Song[];
  artists: ArtistCard[];
  publicPlaylists: FirestorePlaylist[];
  suggestedIds?: ReadonlySet<string>;
};

export function buildHomeCuration(category: MavrixfyCategory, content: HomeContent) {
  const groups: CandidateGroup[] = [];
  const groupIds = new Map<string, number>();
  function add(key: string, title: string, kind: GroupKind, labels: string[]) {
    if (!labels.length || groups.length >= MAX_GROUPS) return;
    groupIds.set(key, groups.length);
    groups.push({ title: title.slice(0, 80), kind, items: labels.slice(0, MAX_CANDIDATES).map(label => label.slice(0, 100)) });
  }
  const songLabel = (song: Song) => [song.title, song.artist, song.language].filter(Boolean).join(" · ");
  const quickPicks = content.quickPicks.slice(0, MAX_CANDIDATES).map(songLabel);
  for (const row of content.rows) {
    switch (row.type) {
      case "youtube-quick-picks":
      case "quick-picks":
        add(row.id, "Quick Picks", "songs", quickPicks);
        break;
      case "youtube-section":
        add(`${row.id}:songs`, row.section.title, "songs", row.section.songs.slice(0, MAX_CANDIDATES).map(songLabel));
        add(`${row.id}:collections`, row.section.title, "collections", row.section.playlists.slice(0, MAX_CANDIDATES).map(item => `${item.name} · ${item.kind ?? "playlist"}`));
        break;
      case "category":
        add(row.id, HOME_CATEGORY_TITLES[row.category.id] ?? row.category.title, "collections",
          row.category.results.slice(0, MAX_CANDIDATES).map(item => [item.name, item.language].filter(Boolean).join(" · ")));
        break;
      case "artists":
        add(row.id, "Featured Artists", "artists", content.artists.slice(0, MAX_CANDIDATES).map(item => [item.name, item.dominantLanguage].filter(Boolean).join(" · ")));
        break;
      case "public-playlists":
        add(row.id, "Featured Playlists", "collections", content.publicPlaylists.slice(0, MAX_CANDIDATES).map(item => item.name));
        break;
    }
  }
  const canCurate = category !== "Recently Played" && (groups.length > 1 || (groups[0]?.items.length ?? 0) > 1);
  return { body: canCurate ? JSON.stringify({ category, groups }) : null, groupIds };
}

function validRanks(value: unknown): Rank[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is Rank => entry && Number.isSafeInteger(entry.group) && Array.isArray(entry.picks));
}

export function applyHomeCuration(content: HomeContent, groupIds: Map<string, number>, value: unknown): HomeContent {
  const ranks = new Map<number, { picks: number[]; priority: number }>();
  const groupCount = groupIds.size;
  for (const { group, picks } of validRanks(value)) {
    if (group >= 0 && group < groupCount && !ranks.has(group)) {
      ranks.set(group, { picks, priority: ranks.size });
    }
  }
  if (!ranks.size) return content;
  const suggestedIds = new Set<string>();
  function rankFor(key: string) {
    return ranks.get(groupIds.get(key) ?? -1);
  }
  function reorder<T extends { id: string }>(items: T[], key: string): T[] {
    const rank = rankFor(key);
    if (!rank) return items;
    const picks = new Set(rank.picks.filter(index =>
      Number.isSafeInteger(index) && index >= 0 && index < Math.min(MAX_CANDIDATES, items.length)));
    const selected = Array.from(picks, index => items[index]);
    selected.forEach(item => suggestedIds.add(item.id));
    return [...selected, ...items.filter((_, index) => !picks.has(index))];
  }

  const eligible: { row: HomeListItem; priority: number }[] = [];
  const rows = content.rows.map(row => {
    if (row.type === "youtube-section") {
      const songs = `${row.id}:songs`;
      const collections = `${row.id}:collections`;
      const priority = Math.min(rankFor(songs)?.priority ?? Infinity, rankFor(collections)?.priority ?? Infinity);
      if (Number.isFinite(priority)) eligible.push({ row: { ...row, section: {
        ...row.section, songs: reorder(row.section.songs, songs), playlists: reorder(row.section.playlists, collections),
      } }, priority });
      return Number.isFinite(priority) ? null : row;
    }
    const rank = rankFor(row.id);
    if (!rank) return row;
    const ranked = row.type === "category"
      ? { ...row, category: { ...row.category, results: reorder(row.category.results, row.id) } }
      : row;
    eligible.push({ row: ranked, priority: rank.priority });
    return null;
  });
  eligible.sort((a, b) => a.priority - b.priority);
  let rankedRow = 0;
  return {
    rows: rows.map(row => row ?? eligible[rankedRow++].row),
    quickPicks: reorder(content.quickPicks, groupIds.has("youtube-quick-picks") ? "youtube-quick-picks" : "quick-picks"),
    artists: reorder(content.artists, "artists"),
    publicPlaylists: reorder(content.publicPlaylists, "public-playlists"),
    suggestedIds,
  };
}

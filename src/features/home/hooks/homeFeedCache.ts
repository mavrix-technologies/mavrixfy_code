import AsyncStorage from "@react-native-async-storage/async-storage";
import type { YouTubeHomeSection } from "@/services/youtube/YouTubeMusic";
import type { Song } from "@/lib/musicData";
import { accountStorageKey } from "@/lib/accountScope";

export const exploreCacheKey = (country = "US") => `@mavrixfy_explore_${country.toUpperCase()}_en_editorial_v1`;
export const recommendationsCacheKey = (account: string, country = "US") =>
  accountStorageKey(`home-recommendations-v4-${country.toUpperCase()}`, account);

export async function clearSavedYouTubeHomeCache(account: string, country = "US"): Promise<void> {
  const staticKeys = new Set([
    recommendationsCacheKey(account, country),
    accountStorageKey(`home-recommendations-v3-${country.toUpperCase()}`, account),
    accountStorageKey("home-recommendations-v2", account),
    accountStorageKey("home-recommendations-v1", account),
    exploreCacheKey(country),
    "@mavrixfy_explore_IN_en_editorial_v1",
    "@mavrixfy_explore_IN_en_regional_v3",
    "@mavrixfy_explore_IN_en_regional_v2",
  ]);
  const recPrefix = accountStorageKey("home-recommendations-", account);
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    for (const key of allKeys) {
      if (key.startsWith(recPrefix) || key.startsWith("@mavrixfy_explore_")) {
        staticKeys.add(key);
      }
    }
  } catch {
    // Fall back to removing the known keys below.
  }
  await AsyncStorage.multiRemove(Array.from(staticKeys));
}

type CatalogFeed = { songs: Song[]; sections: YouTubeHomeSection[] };
const MAX_AGE = 24 * 60 * 60 * 1000;
const MAX_BYTES = 180000;
function record(value: unknown): value is Record<string, unknown> { return !!value && typeof value === "object" && !Array.isArray(value); }
function validSong(value: unknown) {
  return record(value) && typeof value.id === "string" && value.id.startsWith("youtube_") &&
    typeof value.title === "string" && typeof value.artist === "string" && typeof value.coverUrl === "string";
}
function validCollection(value: unknown) {
  return record(value) && typeof value.id === "string" && /^youtube_(playlist|album)_/.test(value.id) &&
    typeof value.name === "string" && typeof value.coverUrl === "string";
}
export function decodeHomeFeedCache<T extends CatalogFeed>(raw: string | null, now = Date.now()): { data: T; at: number } | undefined {
  if (!raw || raw.length > MAX_BYTES) return;
  try {
    const snapshot = JSON.parse(raw);
    if (!record(snapshot) || snapshot.version !== 1 || typeof snapshot.at !== "number" ||
      !Number.isFinite(snapshot.at) || snapshot.at > now || now - snapshot.at > MAX_AGE || !record(snapshot.data)) return;
    const data = snapshot.data;
    if (!Array.isArray(data.songs) || !data.songs.every(validSong) || !Array.isArray(data.sections) || !Array.isArray(data.playlists) ||
      !data.playlists.every(validCollection) || data.sections.length > 24 || !data.sections.every(section =>
        record(section) && typeof section.id === "string" && typeof section.title === "string" &&
        Array.isArray(section.songs) && section.songs.every(validSong) && Array.isArray(section.playlists) && section.playlists.every(validCollection))) return;
    return { data: data as unknown as T, at: snapshot.at };
  } catch { return; }
}
export async function readHomeFeedCache<T extends CatalogFeed>(key: string) {
  try { return decodeHomeFeedCache<T>(await AsyncStorage.getItem(key)); } catch { return; }
}
export async function writeHomeFeedCache<T extends CatalogFeed>(key: string, data: T, at: number) {
  try {
    const raw = JSON.stringify({ version: 1, at, data });
    if (raw.length <= MAX_BYTES) await AsyncStorage.setItem(key, raw);
  } catch { /* A cache write cannot interrupt playback or feed rendering. */ }
}

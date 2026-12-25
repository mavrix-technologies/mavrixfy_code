import { FLAT_EQUALIZER, normalizeEqualizer } from "@/services/audio/equalizerConfig";
import { logger } from "@/lib/logger";
import { normalizeSmartAutoplayMode,type SmartAutoplayMode } from "@/lib/smartAutoplayConfig";
import { runAfterIdle } from "@/utils/idleTask";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect,useState } from "react";
import { AppState } from "react-native";
import { accountStorageKey,getAccountScope,isCurrentAccount } from "./accountScope";
import type { Song, StreamingQuality } from "./musicData";
import type { DownloadQuality } from "@/types/downloads";

const KEYS = {
  LIKED_SONGS: "@mavrixfy_liked_songs",
  LIKED_SONGS_DATA: "@mavrixfy_liked_songs_data",
  USER_PLAYLISTS: "@mavrixfy_user_playlists",
  RECENTLY_PLAYED: "@mavrixfy_recently_played",
  SEARCH_HISTORY: "@mavrixfy_search_history",
  SETTINGS: "@mavrixfy_settings",
  PLAYER_STATE: "@mavrixfy_player_state",
  NEW_FEATURES_SEEN: "@mavrixfy_new_features_seen_v1",
  AI_CHAT_HISTORY: "@mavrixfy_ai_chat_history_v1",
} as const;

// Memory cache for frequently accessed data
const memoryCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 30000; // 30 seconds

export interface RecentlyPlayedItem {
  id: string;
  name: string;
  imageUrl: string;
  type: "playlist" | "jiosaavn-playlist" | "song";
  lastPlayed: number;
  data?: any;
}

export interface SearchHistoryItem {
  id: string;
  label: string;
  type: "query" | "song";
  subtitle?: string;
  imageUrl?: string;
  song?: Song;
  lastSearched: number;
}

export interface UserPlaylist {
  id: string;
  name: string;
  description: string;
  coverUrl: string;
  songs: Song[];
  createdAt: number;
  updatedAt: number;
}

export type YouTubeVideoQualityPreference = "auto" | "low" | "medium" | "high";

function normalizeYouTubeVideoQuality(value: unknown): YouTubeVideoQualityPreference {
  return value === "low" || value === "medium" || value === "high" || value === "auto"
    ? value
    : "auto";
}

export type MiniPlayerSecondaryControl = "queue" | "next" | "prev" | "more";

export interface AppSettings {
  streamingQuality: StreamingQuality;
  highQualityUnlocked: boolean;
  highQualityExpiresAt?: number | null;
  videoBackgroundQuality: YouTubeVideoQualityPreference;
  smartAutoplayEnabled: boolean;
  smartAutoplayMode: SmartAutoplayMode;
  downloadQuality: DownloadQuality;
  downloadWifiOnly: boolean;
  dataSaverEnabled: boolean;
  equalizer: Record<string, number>;
  equalizerEnabled: boolean;
  hapticsEnabled: boolean;
  miniPlayerSecondaryControl: MiniPlayerSecondaryControl;
  crossfade: number;
  gapless: boolean;
  normalizeVolume: boolean;
  originalSoundEnabled?: boolean;
  ambientBackdropEnabled: boolean;
  aiPersonalizationEnabled?: boolean;
  preferredLanguages: string[];
  /** Explicit ISO 3166-1 alpha-2 country code (e.g. "US", "IN"), or "" for Auto (device region). */
  contentCountry?: string;
}

const VALID_PREFERRED_LANGUAGES = new Set([
  "hindi",
  "punjabi",
  "english",
  "tamil",
  "telugu",
  "marathi",
  "bengali",
  "malayalam",
  "kannada",
  "gujarati",
  "bhojpuri",
]);
function normalizePreferredLanguageList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return ["hindi", "punjabi"];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const lower = String(item || "").trim().toLowerCase();
    const mapped = lower === "international" ? "english" : lower;
    if (!VALID_PREFERRED_LANGUAGES.has(mapped) || seen.has(mapped)) continue;
    seen.add(mapped);
    out.push(mapped);
  }
  return out.length > 0 ? out : ["hindi", "punjabi"];
}

const DEFAULT_SETTINGS: AppSettings = {
  streamingQuality: "high",
  highQualityUnlocked: true,
  highQualityExpiresAt: null,
  videoBackgroundQuality: "auto",
  smartAutoplayEnabled: true,
  smartAutoplayMode: "similar-trending",
  downloadQuality: "high",
  downloadWifiOnly: false,
  dataSaverEnabled: false,
  equalizer: { ...FLAT_EQUALIZER },
  equalizerEnabled: false,
  hapticsEnabled: false,
  miniPlayerSecondaryControl: "queue",
  crossfade: 0,
  gapless: true,
  normalizeVolume: false,
  originalSoundEnabled: false,
  ambientBackdropEnabled: false,
  preferredLanguages: ["hindi", "punjabi"],
  contentCountry: "",
};

const SEARCH_HISTORY_LIMIT = 12;

function normalizeSearchLabel(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function getSearchHistoryId(label: string): string {
  return `q_${encodeURIComponent(label.toLowerCase()).slice(0, 100)}`;
}

function getSongSearchHistoryId(song: Pick<Song, "id">): string {
  return `song_${encodeURIComponent(song.id).slice(0, 120)}`;
}

function getSearchHistoryKey(item: Pick<SearchHistoryItem, "label" | "type" | "song">): string {
  if (item.type === "song" && item.song?.id) {
    return `song:${item.song.id}`;
  }

  return `query:${item.label.toLowerCase()}`;
}

function normalizeSearchHistoryItems(items: Partial<SearchHistoryItem>[]): SearchHistoryItem[] {
  const seen = new Set<string>();
  const normalized: SearchHistoryItem[] = [];

  for (const item of items) {
    const song = item.type === "song" && item.song?.id && item.song?.title ? item.song : undefined;
    const type = song ? "song" : "query";
    const label = normalizeSearchLabel(type === "song" ? song?.title || item.label : item.label);
    if (label.length < 2) continue;

    const key = getSearchHistoryKey({ label, type, song });
    if (seen.has(key)) continue;
    seen.add(key);

    normalized.push({
      id: typeof item.id === "string" && item.id
        ? item.id
        : song
          ? getSongSearchHistoryId(song)
          : getSearchHistoryId(label),
      label,
      type,
      subtitle: type === "song"
        ? normalizeSearchLabel(item.subtitle || (song?.artist ? `Song • ${song.artist}` : "Song"))
        : undefined,
      imageUrl: type === "song" ? item.imageUrl || song?.coverUrl || "" : undefined,
      song,
      lastSearched: typeof item.lastSearched === "number" ? item.lastSearched : Date.now(),
    });

    if (normalized.length >= SEARCH_HISTORY_LIMIT) break;
  }

  return normalized;
}

async function getJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    // Check memory cache first
    const cached = memoryCache.get(key);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return cached.data;
    }

    const data = await AsyncStorage.getItem(key);
    const updated = memoryCache.get(key);
    if (updated && updated !== cached) return updated.data;
    const parsed = data ? JSON.parse(data) : fallback;

    // Store in memory cache
    memoryCache.set(key, { data: parsed, timestamp: Date.now() });

    return parsed;
  } catch {
    return fallback;
  }
}

export async function pruneNonEssentialStorageCaches(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const keysToRemove = keys.filter(key => {
      // Always prune rate limit keys — they are ephemeral and non-critical
      if (key.startsWith("ratelimit:")) return true;

      if (key.startsWith("@mavrixfy_account:")) return false;
      if (!key.startsWith("@mavrixfy_")) return false;

      const isCritical =
        key === "@mavrixfy_downloads" ||
        key === "@mavrixfy_downloads_index" ||
        key === "@mavrixfy_download_prefs" ||
        key.startsWith("@mavrixfy_download_") ||
        key === "@mavrixfy_liked_songs" ||
        key === "@mavrixfy_liked_songs_data" ||
        key === "@mavrixfy_user_playlists" ||
        key === "@mavrixfy_recently_played" ||
        key === "@mavrixfy_search_history" ||
        key === "@mavrixfy_settings" ||
        key === "@mavrixfy_player_state" ||
        key === "@mavrixfy_followed_artists_v1" ||
        key === "@mavrixfy_device_id" ||
        key.startsWith("@mavrixfy_promotion_modal_dismissed") ||
        key === "@mavrixfy_last_shown_playlists_v1";

      return !isCritical;
    });

    if (keysToRemove.length > 0) {
      await AsyncStorage.multiRemove(keysToRemove);
    }
  } catch (err) {
    logger.error("[Storage] Failed to prune storage caches:", err);
  }
}

/**
 * One-time migration: clears accumulated ratelimit:auth:login:* keys that
 * filled SQLite on devices where users retried login many times.
 * Runs once on first app launch after this update, then never again.
 */
const MIGRATION_KEY = "@mavrixfy_migration_ratelimit_login_cleared_v1";
export async function runOneTimeMigrations(): Promise<void> {
  try {
    const done = await AsyncStorage.getItem(MIGRATION_KEY);
    if (done === "1") return;

    const keys = await AsyncStorage.getAllKeys();
    const staleKeys = keys.filter((k) => k.startsWith("ratelimit:auth:login:"));
    if (staleKeys.length > 0) {
      await AsyncStorage.multiRemove(staleKeys);
    }
    await AsyncStorage.setItem(MIGRATION_KEY, "1");
  } catch {
    // Best-effort — never block app startup
  }
}

async function setJSON(key: string, value: unknown): Promise<void> {
  try {
    // Update memory cache immediately
    memoryCache.set(key, { data: value, timestamp: Date.now() });

    // Persist to AsyncStorage
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (err: any) {
    const errMsg = String(err?.message || "").toLowerCase();
    if (errMsg.includes("full") || err?.code === 13 || err?.code === "SQLITE_FULL") {
      await pruneNonEssentialStorageCaches();
      try {
        await AsyncStorage.setItem(key, JSON.stringify(value));
      } catch (retryError) {
        memoryCache.delete(key);
        logger.error("[Storage] Could not persist data", retryError);
        throw retryError;
      }
    } else {
      memoryCache.delete(key);
      logger.error("[Storage] Could not persist data", err);
      throw err;
    }
  }
}

export { setJSON };

export function getUserPlaylists(): Promise<UserPlaylist[]> {
  return getJSON<UserPlaylist[]>(accountStorageKey(KEYS.USER_PLAYLISTS), []);
}

export async function createUserPlaylist(name: string, description?: string, coverUrl = ""): Promise<UserPlaylist> {
  const storageKey = accountStorageKey(KEYS.USER_PLAYLISTS);
  const playlists = await getUserPlaylists();
  const newPlaylist: UserPlaylist = {
    id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    name,
    description: description || "",
    coverUrl,
    songs: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  playlists.unshift(newPlaylist);
  await setJSON(storageKey, playlists);
  return newPlaylist;
}

export async function deleteUserPlaylist(playlistId: string): Promise<void> {
  const storageKey = accountStorageKey(KEYS.USER_PLAYLISTS);
  const playlists = await getUserPlaylists();
  return setJSON(storageKey, playlists.filter(p => p.id !== playlistId));
}

export async function addSongToPlaylist(playlistId: string, song: Song): Promise<boolean> {
  const storageKey = accountStorageKey(KEYS.USER_PLAYLISTS);
  const playlists = await getUserPlaylists();
  const idx = playlists.findIndex(p => p.id === playlistId);
  if (idx === -1) return false;
  if (playlists[idx].songs.some(s => s.id === song.id)) return false; // Duplicate
  playlists[idx].songs.push(song);
  playlists[idx].updatedAt = Date.now();
  if (!playlists[idx].coverUrl && song.coverUrl) {
    playlists[idx].coverUrl = song.coverUrl;
  }
  await setJSON(storageKey, playlists);
  return true;
}

export async function updateUserPlaylist(
  playlistId: string,
  updates: Partial<{ name: string; description: string; coverUrl: string }>
): Promise<void> {
  const storageKey = accountStorageKey(KEYS.USER_PLAYLISTS);
  const playlists = await getUserPlaylists();
  const idx = playlists.findIndex(p => p.id === playlistId);
  if (idx === -1) return;

  playlists[idx] = {
    ...playlists[idx],
    ...updates,
    updatedAt: Date.now(),
  };

  await setJSON(storageKey, playlists);
}

export async function removeSongFromPlaylist(playlistId: string, songId: string): Promise<void> {
  const storageKey = accountStorageKey(KEYS.USER_PLAYLISTS);
  const playlists = await getUserPlaylists();
  const idx = playlists.findIndex(p => p.id === playlistId);
  if (idx === -1) return;
  playlists[idx].songs = playlists[idx].songs.filter(s => s.id !== songId);
  playlists[idx].updatedAt = Date.now();
  await setJSON(storageKey, playlists);
}

async function readSearchHistory(storageKey: string): Promise<SearchHistoryItem[]> {
  const items = await getJSON<Partial<SearchHistoryItem>[]>(storageKey, []);
  return normalizeSearchHistoryItems(items);
}

const searchHistoryWrites = new Map<string, Promise<SearchHistoryItem[]>>();
const recentlyPlayedWrites = new Map<string, Promise<RecentlyPlayedItem[]>>();
const historyClearListeners = new Set<(history: "search" | "listening") => void>();

export function subscribeHistoryClear(listener: (history: "search" | "listening") => void) {
  historyClearListeners.add(listener);
  return () => { historyClearListeners.delete(listener); };
}

function updateHistory<T>(
  key: string,
  writes: Map<string, Promise<T[]>>,
  read: () => Promise<T[]>,
  patch: (items: T[]) => T[],
): Promise<T[]> {
  const previous = writes.get(key);
  const write = (previous?.catch(() => undefined) ?? Promise.resolve()).then(async () => {
    const next = patch(await read());
    await setJSON(key, next);
    return next;
  }).finally(() => {
    if (writes.get(key) === write) writes.delete(key);
  });
  writes.set(key, write);
  return write;
}

export async function getRecentlyPlayed(): Promise<RecentlyPlayedItem[]> {
  const key = accountStorageKey(KEYS.RECENTLY_PLAYED);
  await recentlyPlayedWrites.get(key)?.catch(() => undefined);
  return getJSON<RecentlyPlayedItem[]>(key, []);
}

export async function addRecentlyPlayed(item: Omit<RecentlyPlayedItem, "lastPlayed">): Promise<void> {
  const key = accountStorageKey(KEYS.RECENTLY_PLAYED);
  const next = { ...item, lastPlayed: Date.now() };
  await updateHistory(key, recentlyPlayedWrites, () => getJSON<RecentlyPlayedItem[]>(key, []), items =>
    [next, ...items.filter(i => i.id !== item.id)].slice(0, 30));
}

export async function clearRecentlyPlayed(): Promise<void> {
  const scope = getAccountScope();
  const key = accountStorageKey(KEYS.RECENTLY_PLAYED);
  await updateHistory(key, recentlyPlayedWrites, () => getJSON<RecentlyPlayedItem[]>(key, []), () => []);
  if (isCurrentAccount(scope)) historyClearListeners.forEach(listener => listener("listening"));
}

export async function getSearchHistory(): Promise<SearchHistoryItem[]> {
  const key = accountStorageKey(KEYS.SEARCH_HISTORY);
  await searchHistoryWrites.get(key)?.catch(() => undefined);
  return readSearchHistory(key);
}

function updateSearchHistory(patch: (items: SearchHistoryItem[]) => SearchHistoryItem[]): Promise<SearchHistoryItem[]> {
  const key = accountStorageKey(KEYS.SEARCH_HISTORY);
  return updateHistory(key, searchHistoryWrites, () => readSearchHistory(key), patch);
}

export async function clearSearchHistory(): Promise<SearchHistoryItem[]> {
  const scope = getAccountScope();
  const items = await updateSearchHistory(() => []);
  if (isCurrentAccount(scope)) historyClearListeners.forEach(listener => listener("search"));
  return items;
}

export async function addSearchHistoryItem(labelValue: string): Promise<SearchHistoryItem[]> {
  const label = normalizeSearchLabel(labelValue);
  if (label.length < 2) {
    return getSearchHistory();
  }

  const nextItem: SearchHistoryItem = {
    id: getSearchHistoryId(label),
    label,
    type: "query",
    lastSearched: Date.now(),
  };
  const nextKey = getSearchHistoryKey(nextItem);
  return updateSearchHistory(items => [nextItem, ...items.filter(item => getSearchHistoryKey(item) !== nextKey)].slice(0, SEARCH_HISTORY_LIMIT));
}

export async function addSongSearchHistoryItem(song: Song): Promise<SearchHistoryItem[]> {
  const label = normalizeSearchLabel(song.title);
  if (!song.id || label.length < 2) {
    return getSearchHistory();
  }

  const nextItem: SearchHistoryItem = {
    id: getSongSearchHistoryId(song),
    label,
    type: "song",
    subtitle: normalizeSearchLabel(song.artist) ? `Song • ${normalizeSearchLabel(song.artist)}` : "Song",
    imageUrl: song.coverUrl || "",
    song,
    lastSearched: Date.now(),
  };
  const nextKey = getSearchHistoryKey(nextItem);
  return updateSearchHistory(items => [nextItem, ...items.filter(item => getSearchHistoryKey(item) !== nextKey)].slice(0, SEARCH_HISTORY_LIMIT));
}

export async function removeSearchHistoryItem(id: string): Promise<SearchHistoryItem[]> {
  return updateSearchHistory(items => items.filter(item => item.id !== id));
}

function normalizeMiniPlayerSecondaryControl(value: unknown): MiniPlayerSecondaryControl {
  if (value === "queue" || value === "next" || value === "prev" || value === "more") {
    return value;
  }
  return DEFAULT_SETTINGS.miniPlayerSecondaryControl;
}

export async function getSettings(): Promise<AppSettings> {
  const saved = { ...await getJSON<Partial<AppSettings>>(KEYS.SETTINGS, DEFAULT_SETTINGS) } as Partial<AppSettings> & Record<string, unknown>;
  // Ignore removed effect settings and provider switches from older builds.
  for (const key of ["surroundSoundEnabled", "surroundStrength", "surroundSpeed", "reverbPreset", "rotating8DEnabled", "preferJioSaavnAudio", "enableJioSaavn", "enableSpotify", "enableYouTubeMusic"]) {
    delete saved[key];
  }
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    equalizer: normalizeEqualizer(saved.equalizer),
    hapticsEnabled: Boolean(saved.hapticsEnabled),
    streamingQuality: saved.streamingQuality === "auto" || saved.streamingQuality === "low" || saved.streamingQuality === "medium" ||
      saved.streamingQuality === "high" ? saved.streamingQuality : DEFAULT_SETTINGS.streamingQuality,

    highQualityUnlocked: saved.highQualityUnlocked !== undefined ? Boolean(saved.highQualityUnlocked) : DEFAULT_SETTINGS.highQualityUnlocked,
    videoBackgroundQuality: normalizeYouTubeVideoQuality(saved.videoBackgroundQuality),
    smartAutoplayEnabled: saved.smartAutoplayEnabled !== undefined ? Boolean(saved.smartAutoplayEnabled) : DEFAULT_SETTINGS.smartAutoplayEnabled,
    smartAutoplayMode: normalizeSmartAutoplayMode(saved.smartAutoplayMode),
    miniPlayerSecondaryControl: normalizeMiniPlayerSecondaryControl(saved.miniPlayerSecondaryControl),
    downloadQuality: (saved.downloadQuality === "low" || saved.downloadQuality === "medium" || saved.downloadQuality === "high") ? saved.downloadQuality : DEFAULT_SETTINGS.downloadQuality,
    downloadWifiOnly: saved.downloadWifiOnly !== undefined ? Boolean(saved.downloadWifiOnly) : DEFAULT_SETTINGS.downloadWifiOnly,
    dataSaverEnabled: Boolean(saved.dataSaverEnabled),
    crossfade: typeof saved.crossfade === "number" ? Math.max(0, Math.min(12, saved.crossfade)) : DEFAULT_SETTINGS.crossfade,
    gapless: saved.gapless !== undefined ? Boolean(saved.gapless) : DEFAULT_SETTINGS.gapless,
    normalizeVolume: saved.normalizeVolume !== undefined ? Boolean(saved.normalizeVolume) : DEFAULT_SETTINGS.normalizeVolume,
    originalSoundEnabled: false,
    ambientBackdropEnabled: saved.ambientBackdropEnabled !== undefined ? Boolean(saved.ambientBackdropEnabled) : DEFAULT_SETTINGS.ambientBackdropEnabled,
    aiPersonalizationEnabled: saved.aiPersonalizationEnabled === true,
    preferredLanguages: normalizePreferredLanguageList(saved.preferredLanguages),
    contentCountry: typeof saved.contentCountry === "string" && /^[a-z]{2}$/i.test(saved.contentCountry.trim())
      ? saved.contentCountry.trim().toUpperCase()
      : "",

  };
}

let settingsWriteQueue: Promise<void> = Promise.resolve();
const settingsListeners = new Set<(settings: AppSettings) => void>();
export function subscribeSettings(listener: (settings: AppSettings) => void): () => void {
  settingsListeners.add(listener);
  return () => { settingsListeners.delete(listener); };
}

export function saveSettings(settings: Partial<AppSettings>): Promise<void> {
  const write = settingsWriteQueue.then(async () => {
    const current = await getSettings();
    await setJSON(KEYS.SETTINGS, { ...current, ...settings });
    const updated = await getSettings();
    settingsListeners.forEach(listener => listener(updated));
  });
  settingsWriteQueue = write.catch(() => {});
  return write;
}

export function isHighQualityEntitled(settings: AppSettings): boolean {
  if (!settings.highQualityUnlocked) return false;
  if (typeof settings.highQualityExpiresAt === "number" && settings.highQualityExpiresAt > 0) {
    return settings.highQualityExpiresAt > Date.now();
  }
  return true;
}

export function getEffectiveStreamingQuality(settings: AppSettings): AppSettings["streamingQuality"] {
  if (settings.dataSaverEnabled) return "low";
  if (settings.streamingQuality === "high") {
    return isHighQualityEntitled(settings) ? "high" : "medium";
  }
  return settings.streamingQuality || "auto";
}

export async function setHighQualityEntitlement(unlocked: boolean, expiresAt?: number | null): Promise<void> {
  await saveSettings({
    highQualityUnlocked: unlocked,
    highQualityExpiresAt: unlocked ? (expiresAt ?? null) : null,
  });
}

export async function clearAppStorage(options?: { preserveSettings?: boolean; userId?: string }): Promise<void> {
  const preserveSettings = options?.preserveSettings ?? false;

  try {
    memoryCache.clear();

    const keys = await AsyncStorage.getAllKeys();
    const accountPrefix = accountStorageKey("", options?.userId ?? getAccountScope().accountId);
    const appKeys = keys.filter((key) => key.startsWith(accountPrefix));
    const keysToRemove = preserveSettings
      ? appKeys.filter((key) => key !== KEYS.SETTINGS)
      : appKeys;

    if (keysToRemove.length > 0) {
      await AsyncStorage.multiRemove(keysToRemove);
    }
  } catch {}
}

// ─── Player state persistence ─────────────────────────────────────────────────

export interface PersistedPlayerState {
  currentSong: Song | null;
  queue: Song[];
  queueIndex: number;
  positionSeconds?: number;
  updatedAt?: number;
}

const MAX_PERSISTED_QUEUE_ITEMS = 60;

export async function savePlayerState(state: PersistedPlayerState): Promise<void> {
  try {
    let queue = Array.isArray(state.queue) ? state.queue : [];
    let queueIndex = Number.isInteger(state.queueIndex) ? state.queueIndex : 0;
    if (queue.length > MAX_PERSISTED_QUEUE_ITEMS) {
      const clampedIndex = Math.max(0, Math.min(queueIndex, queue.length - 1));
      const start = Math.max(
        0,
        Math.min(clampedIndex - Math.floor(MAX_PERSISTED_QUEUE_ITEMS / 2), queue.length - MAX_PERSISTED_QUEUE_ITEMS)
      );
      queue = queue.slice(start, start + MAX_PERSISTED_QUEUE_ITEMS);
      queueIndex = clampedIndex - start;
    }
    await AsyncStorage.setItem(
      accountStorageKey(KEYS.PLAYER_STATE),
      JSON.stringify({ ...state, queue, queueIndex })
    );
  } catch {}
}

export async function loadPlayerState(): Promise<PersistedPlayerState | null> {
  try {
    const raw = await AsyncStorage.getItem(accountStorageKey(KEYS.PLAYER_STATE));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedPlayerState;
    if (!parsed?.currentSong?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function hasSeenNewFeatures(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(KEYS.NEW_FEATURES_SEEN);
    return val === "1";
  } catch {
    return false;
  }
}

export async function markNewFeaturesSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.NEW_FEATURES_SEEN, "1");
  } catch {}
}

let cachedSecondaryControl: MiniPlayerSecondaryControl = "queue";
const secondaryControlListeners = new Set<(value: MiniPlayerSecondaryControl) => void>();

function notifySecondaryControlListeners(value: MiniPlayerSecondaryControl): void {
  runAfterIdle(() => {
    secondaryControlListeners.forEach((listener) => listener(value));
  });
}

export function setMiniPlayerSecondaryControlPreference(value: MiniPlayerSecondaryControl): void {
  cachedSecondaryControl = value;
  notifySecondaryControlListeners(value);
}

async function refreshMiniPlayerSecondaryControlPreference(): Promise<MiniPlayerSecondaryControl> {
  const settings = await getSettings();
  cachedSecondaryControl = settings.miniPlayerSecondaryControl;
  notifySecondaryControlListeners(cachedSecondaryControl);
  return cachedSecondaryControl;
}

export function useMiniPlayerSecondaryControl(): MiniPlayerSecondaryControl {
  const [control, setControl] = useState<MiniPlayerSecondaryControl>(cachedSecondaryControl);

  useEffect(() => {
    let mounted = true;

    function updateControl(val: MiniPlayerSecondaryControl) {
      if (mounted) {
        // react-doctor-disable-next-line react-doctor/no-impure-state-updater -- intentional state update in callback
        setControl(val);
      }
    }

    void refreshMiniPlayerSecondaryControlPreference().then(updateControl);

    secondaryControlListeners.add(updateControl);

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void refreshMiniPlayerSecondaryControlPreference();
      }
    });

    return () => {
      mounted = false;
      secondaryControlListeners.delete(updateControl);
      subscription.remove();
    };
  }, []);

  return control;
}

const MAX_AI_CHAT_MESSAGES = 40;

export async function getAiChatHistory<T>(): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(accountStorageKey(KEYS.AI_CHAT_HISTORY));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch (error) {
    logger.error("Error reading AI chat history", error);
    return [];
  }
}

export async function saveAiChatHistory<T>(messages: readonly T[]): Promise<void> {
  try {
    const trimmed = messages.slice(-MAX_AI_CHAT_MESSAGES);
    await AsyncStorage.setItem(
      accountStorageKey(KEYS.AI_CHAT_HISTORY),
      JSON.stringify(trimmed)
    );
  } catch (error) {
    logger.error("Error saving AI chat history", error);
  }
}

export async function clearAiChatHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(accountStorageKey(KEYS.AI_CHAT_HISTORY));
  } catch (error) {
    logger.error("Error clearing AI chat history", error);
  }
}

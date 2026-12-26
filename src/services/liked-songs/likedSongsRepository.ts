import { getAccountScope } from "@/lib/accountScope";
import { logLikeSong } from "@/lib/analytics";
import { db } from "@/lib/firebase";
import { addLikedSongToFirestore,removeLikedSongFromFirestore } from "@/lib/firestore";
import { logger } from "@/lib/logger";
import type { Song } from "@/lib/musicData";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
collection,
onSnapshot,
type Unsubscribe,
doc, writeBatch,
} from "firebase/firestore";
import { readLikedSong, mergeLikedSongIdentities, likedSongDocumentIds, likedSongDocumentIdSet, likedSongIdentityKey, likedAtMillis, youtubeIdentity, youtubeLikedMetadata } from "./likedSongFormat";
import { useLikedSongsStore } from "./likedSongsStore";

const CACHE_KEY_PREFIX = "@mavrixfy_liked_songs_";

let activeUnsubscribe: Unsubscribe | null = null;
let activeSubscriptionUserId: string | null = null;
let subscriptionGeneration = 0;

function getCacheKey(userId?: string | null): string {
  return `${CACHE_KEY_PREFIX}${userId || "guest"}`;
}

function sanitizeSongForCache(song: Song): Partial<Song> {
  return {
    id: song.id,
    title: song.title,
    artist: song.artist,
    album: song.album || "",
    coverUrl: song.coverUrl || "",
    genre: song.genre || "",
    duration: song.duration || 0,
    source: song.source,
    videoId: song.videoId,
    youtubeVideoId: song.youtubeVideoId,
    likedSongDocumentIds: song.likedSongDocumentIds,
    youtubeUrl: song.youtubeUrl,
    catalogUrl: song.catalogUrl,
    audioUrl: song.source === "youtube" ? "" : song.audioUrl,
    downloadUrl: song.source === "youtube" ? undefined : song.downloadUrl,
  };
}

/**
 * Reads cached liked songs from local storage and hydrates Zustand store immediately (0ms).
 */
export async function loadCachedLikedSongs(userId?: string | null): Promise<Song[]> {
  const generation = subscriptionGeneration;
  try {
    const key = getCacheKey(userId);
    const raw = await AsyncStorage.getItem(key);
    if (generation !== subscriptionGeneration || (userId ?? null) !== activeSubscriptionUserId) return [];
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const validSongs = parsed.filter((s: any) => Boolean(s && s.id && s.title)) as Song[];
      if (useLikedSongsStore.getState().status === "loading") {
        useLikedSongsStore.getState().setSongs(validSongs, "loading");
      }
      return validSongs;
    }
  } catch (error) {
    logger.warn("[LikedSongsRepository] Failed to read cached liked songs:", error);
  }
  return [];
}

/**
 * Persists songs to local AsyncStorage asynchronously without blocking the UI thread.
 */
export async function persistCachedLikedSongs(userId: string | null | undefined, songs: Song[]): Promise<void> {
  try {
    const key = getCacheKey(userId);
    const sanitized = songs.slice(0, 500).map(sanitizeSongForCache);
    await AsyncStorage.setItem(key, JSON.stringify(sanitized));
  } catch (error) {
    logger.warn("[LikedSongsRepository] Failed to persist liked songs to cache:", error);
  }
}

/**
 * Sets up a persistent Firestore realtime sync listener for the user.
 * Silently synchronizes the store and local cache whenever remote documents change.
 */
export function subscribeLikedSongs(userId?: string | null): () => void {
  // If no user or same active listener, avoid duplicate subscriptions
  if (!userId) {
    cleanupLikedSongsSubscription();
    useLikedSongsStore.getState().setStatus("loading");
    void loadCachedLikedSongs(null);
    return cleanupLikedSongsSubscription;
  }

  if (activeSubscriptionUserId === userId && activeUnsubscribe) {
    return cleanupLikedSongsSubscription;
  }

  cleanupLikedSongsSubscription();
  activeSubscriptionUserId = userId;
  const generation = subscriptionGeneration;
  useLikedSongsStore.getState().setStatus("loading");

  // 1. Instant local-first hydration from cache
  void loadCachedLikedSongs(userId);

  if (!db) {
    useLikedSongsStore.getState().setStatus("ready");
    return () => {};
  }

  const likedSongsRef = collection(db, "users", userId, "likedSongs");

  const handleLikedSongsSnapshot = (snapshot: any) => {
    if (activeSubscriptionUserId !== userId || generation !== subscriptionGeneration) return;
    const documents: { id: string; data: Record<string, any> }[] = [];
    snapshot.forEach((docSnap: any) => {
      if (docSnap.id) documents.push({ id: docSnap.id, data: docSnap.data({ serverTimestamps: "estimate" }) });
    });
    // orderBy(likedAt) silently excludes older likes that only have addedAt/syncedAt.
    documents.sort((a, b) => likedAtMillis(b.data) - likedAtMillis(a.data));
    const merged = mergeLikedSongIdentities(documents.map(({ id, data }) => readLikedSong(id, data)));
    useLikedSongsStore.getState().setSongs(merged, "ready");
    void persistCachedLikedSongs(userId, merged);
  };

  const handleLikedSongsError = (error: any) => {
    if (activeSubscriptionUserId !== userId || generation !== subscriptionGeneration) return;
    logger.warn("[LikedSongsRepository] Realtime listener error, falling back to cached state:", error);
    // Don't blow away cached songs on network errors
    useLikedSongsStore.getState().setStatus("ready");
  };

  activeUnsubscribe = onSnapshot(likedSongsRef, handleLikedSongsSnapshot, handleLikedSongsError);

  return cleanupLikedSongsSubscription;
}

/**
 * Cleans up any active Firestore listener and resets state tracking.
 */
export function cleanupLikedSongsSubscription(): void {
  subscriptionGeneration += 1;
  if (activeUnsubscribe) {
    try {
      activeUnsubscribe();
    } catch {
      // Ignored
    }
    activeUnsubscribe = null;
  }
  activeSubscriptionUserId = null;
  useLikedSongsStore.getState().reset();
}

/** Replace a saved song's YouTube version while preserving its original like records and audio URLs. */
export async function replaceLikedSongYouTubeVersion(userId: string | null | undefined, savedSong: Song, selectedSong: Song): Promise<boolean> {
  if (!userId || !db || !savedSong?.id) return false;
  const scope = getAccountScope();
  if (scope.accountId !== userId) return false;
  const videoId = youtubeIdentity(selectedSong);
  const documentIds = likedSongDocumentIds(savedSong);
  if (!videoId || documentIds.length === 0 || documentIds.length > 500) return false;

  const batch = writeBatch(db);
  const permanentUrl = `https://music.youtube.com/watch?v=${videoId}`;
  for (const id of documentIds) {
    batch.update(doc(db, "users", userId, "likedSongs", id), {
      youtubeUrl: permanentUrl,
      ...(selectedSong.coverUrl ? { imageUrl: selectedSong.coverUrl } : {}),
    });
  }
  await batch.commit();

  const currentScope = getAccountScope();
  if (currentScope.accountId !== userId || currentScope.generation !== scope.generation) return true;

  const replacement: Song = {
    ...youtubeLikedMetadata({ ...selectedSong, youtubeVideoId: videoId }),
    likedSongDocumentIds: documentIds,
  };
  const linkedIds = new Set(documentIds);
  const currentSongs = useLikedSongsStore.getState().songs;
  const exists = currentSongs.some(song =>
    song.id === savedSong.id || likedSongDocumentIds(song).some(id => linkedIds.has(id))
  );
  const nextSongs = exists ? currentSongs.map(song =>
    song.id === savedSong.id || likedSongDocumentIds(song).some(id => linkedIds.has(id))
      ? replacement
      : song
  ) : [replacement, ...currentSongs];
  useLikedSongsStore.getState().setSongs(nextSongs, "ready");
  void persistCachedLikedSongs(userId, useLikedSongsStore.getState().songs);
  return true;
}

/**
 * Optimistic Like / Unlike Mutation.
 * Updates Zustand store immediately (0ms) and local cache, then syncs Firestore in background.
 */
const mutations = new Map<string, Promise<boolean>>();
/** LastWave's mutation mutex: serialize heart taps so late writes cannot undo a newer tap. */
export async function toggleLikeSong(userId: string | null | undefined, song: Song): Promise<boolean> {
  const scope = getAccountScope();
  const key = `${userId || "guest"}:${scope.generation}`;
  const previous = mutations.get(key) || Promise.resolve(false);
  const mutation = previous.catch(() => false).then(() => {
    const current = getAccountScope();
    if (current.accountId !== scope.accountId || current.generation !== scope.generation || (userId && current.accountId !== userId)) return false;
    return performToggleLike(userId, song, scope);
  });
  mutations.set(key, mutation);
  try { return await mutation; }
  finally { if (mutations.get(key) === mutation) mutations.delete(key); }
}

async function performToggleLike(userId: string | null | undefined, song: Song, scope: ReturnType<typeof getAccountScope>): Promise<boolean> {
  if (!song?.id) return false;
  const identity = likedSongIdentityKey(song);
  const previousSong = useLikedSongsStore.getState().songs.find(item =>
    likedSongDocumentIdSet(item).has(song.id) || likedSongIdentityKey(item) === identity);
  const songId = previousSong?.id || song.id;
  const isCurrentlyLiked = useLikedSongsStore.getState().ids.has(songId);
  const willBeLiked = !isCurrentlyLiked;

  // 1. Instant local UI update
  if (willBeLiked) {
    useLikedSongsStore.getState().addSongOptimistic(song);
    logLikeSong(songId);
  } else {
    useLikedSongsStore.getState().removeSongOptimistic(songId);
  }

  // 2. Local cache persistence
  const currentSongs = useLikedSongsStore.getState().songs;
  void persistCachedLikedSongs(userId, currentSongs);

  // 3. Background Firestore sync
  if (userId) {
    try {
      const saved = willBeLiked
        ? await addLikedSongToFirestore(userId, song)
        : await removeLikedSongWithOrigins(userId, previousSong || song);
      if (!saved) throw new Error("Could not sync liked song");
    } catch (error) {
      logger.error("[LikedSongsRepository] Background Firestore sync failed:", error);
      if (getAccountScope().accountId === userId && getAccountScope().generation === scope.generation
        && useLikedSongsStore.getState().ids.has(songId) === willBeLiked) {
        if (isCurrentlyLiked && previousSong) useLikedSongsStore.getState().addSongOptimistic(previousSong);
        else useLikedSongsStore.getState().removeSongOptimistic(songId);
        void persistCachedLikedSongs(userId, useLikedSongsStore.getState().songs);
      }
      return isCurrentlyLiked;
    }
  }

  return willBeLiked;
}

async function removeLikedSongWithOrigins(userId: string, song: Song): Promise<boolean> {
  if (!song.likedSongDocumentIds?.length) return removeLikedSongFromFirestore(userId, song.id);
  if (!db) return false;
  const ids = likedSongDocumentIds(song);
  if (ids.length > 500) throw new Error("Too many linked like records to remove together.");
  const batch = writeBatch(db);
  for (const id of ids) batch.delete(doc(db, "users", userId, "likedSongs", id));
  await batch.commit();
  return true;
}

/**
 * Download Context — global React state for the download system.
 *
 * Progress updates notify only the corresponding song subscribers. The offline
 * library subscribes to completed items, and its summary updates on status changes.
 */

import { useAuth } from "@/contexts/AuthContext";
import { getAccountScope,isCurrentAccount } from "@/lib/accountScope";
import { downloadCollection,downloadSong,getDownloadsWithSizes,getLocalPlaybackUrl,onQueueEvent,pauseSongDownload,removeAllDownloads,removeSongDownload,resumeSongDownload,retrySongDownload,summarizeDownloads,syncLicenses,type DownloadResult } from "@/lib/downloads/downloadManager";
import { restoreInterruptedDownloads } from "@/lib/downloads/downloadQueue";
import {
loadDownloadPreferences,
saveDownloadPreferences,
} from "@/lib/downloads/downloadStore";
import { getDownloadEntitlement } from "@/lib/downloads/entitlement";
import { logger } from "@/lib/logger";
import { type Song } from "@/lib/musicData";
import {
DEFAULT_DOWNLOAD_PREFERENCES,
DownloadEntitlement,
DownloadItem,
DownloadPreferences,
StorageSummary,
} from "@/types/downloads";
import {
createContext,
use,
useCallback,
useEffect,
useMemo,
useRef,
useState,
useSyncExternalStore,
type ReactNode,
} from "react";
import { AppState,type AppStateStatus } from "react-native";

const subscribeToAppStateChanges = (listener: (state: AppStateStatus) => void) => {
  const subscription = AppState.addEventListener("change", listener);
  return () => subscription.remove();
};

// ─── External store for per-song download items ───────────────────────────────
// Components subscribe to individual song IDs, not the whole map.
// This means a progress update for song A never re-renders a row showing song B.

type Listener = () => void;
const emptyCompleted: DownloadItem[] = [];

const downloadItemStore = {
  _items: new Map<string, DownloadItem>(),
  _listeners: new Map<string, Set<Listener>>(),
  _completed: emptyCompleted,
  _completedListeners: new Set<Listener>(),

  publishCompleted() {
    this._completed = this.getAll().filter(item => item.status === "completed");
    this._completedListeners.forEach(fn => fn());
  },

  get(songId: string): DownloadItem | null {
    return this._items.get(songId) ?? null;
  },

  set(songId: string, item: DownloadItem) {
    const wasCompleted = this._items.get(songId)?.status === "completed";
    this._items.set(songId, item);
    this._listeners.get(songId)?.forEach((fn) => fn());
    if (wasCompleted || item.status === "completed") this.publishCompleted();
  },

  delete(songId: string) {
    const wasCompleted = this._items.get(songId)?.status === "completed";
    this._items.delete(songId);
    this._listeners.get(songId)?.forEach((fn) => fn());
    if (wasCompleted) this.publishCompleted();
  },

  subscribe(songId: string, fn: Listener): () => void {
    if (!this._listeners.has(songId)) {
      this._listeners.set(songId, new Set());
    }
    this._listeners.get(songId)!.add(fn);
    return () => {
      this._listeners.get(songId)?.delete(fn);
    };
  },

  getSnapshot(songId: string): DownloadItem | null {
    return this._items.get(songId) ?? null;
  },

  seed(items: DownloadItem[]) {
    this._items.clear();
    for (const item of items) {
      this._items.set(item.songId, item);
    }
    for (const subscribers of this._listeners.values()) {
      subscribers.forEach((listener) => listener());
    }
    this.publishCompleted();
  },

  getAll(): DownloadItem[] {
    return Array.from(this._items.values());
  },
};

// ─── Context value ────────────────────────────────────────────────────────────

interface DownloadContextValue {
  preferences: DownloadPreferences;
  entitlement: DownloadEntitlement | null;
  storageSummary: StorageSummary;
  isInitialized: boolean;

  // Actions
  downloadSong: (song: Song, options?: { collectionId?: string }) => Promise<DownloadResult>;
  downloadCollection: (
    songs: Song[],
    collectionId: string
  ) => Promise<{ queued: number; skipped: number; failed: number; reason?: string }>;
  pauseDownload: (songId: string) => Promise<void>;
  resumeDownload: (songId: string) => Promise<void>;
  retryDownload: (songId: string) => Promise<void>;
  removeDownload: (songId: string) => Promise<void>;
  removeAllDownloads: () => Promise<void>;
  updatePreferences: (patch: Partial<DownloadPreferences>) => Promise<void>;
  refreshSummary: () => Promise<void>;
  refreshDownloads: () => Promise<void>;

  // Queries (read from store directly — no re-render cost)
  getDownload: (songId: string) => DownloadItem | null;
  isDownloaded: (songId: string) => boolean;
  isDownloading: (songId: string) => boolean;
  getLocalUrl: (songId: string) => Promise<string | null>;

}

const DownloadContext = createContext<DownloadContextValue | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

// react-doctor-disable-next-line react-doctor/no-giant-component
export function DownloadProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.id ?? null;

  const [preferences, setPreferences] = useState<DownloadPreferences>(
    DEFAULT_DOWNLOAD_PREFERENCES
  );
  const [entitlementState, setEntitlementState] = useState<{ uid: string; value: DownloadEntitlement | null } | null>(null);
  const entitlement = entitlementState?.uid === uid ? entitlementState.value : null;
  const [storageSummary, setStorageSummary] = useState<StorageSummary>({
    totalDownloadedBytes: 0,
    totalDownloadedTracks: 0,
    completedTracks: 0,
    pendingTracks: 0,
    failedTracks: 0,
  });
  const [isInitialized, setIsInitialized] = useState(false);

  // ─── Refresh Downloads ────────────────────────────────────────────────────
  const refreshDownloads = useCallback(async () => {
    try {
      const scope = getAccountScope();
      const items = await getDownloadsWithSizes();
      if (!isCurrentAccount(scope)) return;
      downloadItemStore.seed(items);
      setStorageSummary(summarizeDownloads(items));
    } catch (err) {
      logger.error("[DownloadContext] refreshDownloads failed", err);
    }
  }, []);

  // ─── Initialization ─────────────────────────────────────────────────────────

  useEffect(() => {
    let isMounted = true;
    downloadItemStore.seed([]);

    const initialize = async () => {
      try {
        const prefs = await loadDownloadPreferences();
        if (isMounted) {
          setPreferences(prefs);
        }
        await refreshDownloads();
        if (isMounted) {
          setIsInitialized(true);
        }
      } catch (err) {
        if (isMounted) {
          logger.error("[DownloadContext] initialize failed", err);
          setIsInitialized(true);
        }
      }
    };

    void initialize();

    return () => {
      isMounted = false;
    };
  }, [refreshDownloads, uid]);



  // ─── Entitlement refresh ────────────────────────────────────────────────────

  useEffect(() => {
    if (!uid) return;
    let active = true;
    getDownloadEntitlement(uid)
      .then((value) => { if (active) setEntitlementState({ uid, value }); })
      .catch(() => { if (active) setEntitlementState({ uid, value: null }); });
    return () => { active = false; };
  // react-doctor-disable-next-line react-doctor/exhaustive-deps -- uid is the only reactive dep; getDownloadEntitlement is a stable import
  }, [uid]);

  // ─── Queue event subscriptions ──────────────────────────────────────────────
  // Progress events update the store but do NOT trigger a React state update.
  // Status changes update the store AND notify per-song subscribers.

  useEffect(() => {
    const unsubs = [
      // Progress: update store only — no setState, no re-render cascade.
      onQueueEvent("progress", (songId, item) => {
        downloadItemStore.set(songId, item);
      }),

      // Status change: update store (subscribers re-render their own row).
      onQueueEvent("status", (songId, item) => {
        downloadItemStore.set(songId, item);
        setStorageSummary(summarizeDownloads(downloadItemStore.getAll()));
      }),
    ];

    return () => unsubs.forEach((fn) => fn());
  }, [uid]);

  // ─── License sync on app foreground ────────────────────────────────────────

  const lastSyncRef = useRef<number>(0);

  useEffect(() => {
    if (!uid) return;

    const handleAppState = (state: AppStateStatus) => {
      if (state !== "active") return;
      const now = Date.now();
      if (now - lastSyncRef.current < 60 * 60 * 1000) return;
      lastSyncRef.current = now;

      syncLicenses(uid)
        .then(refreshDownloads)
        .catch(() => {});
    };

    return subscribeToAppStateChanges(handleAppState);
  }, [uid, refreshDownloads]);

  // ─── Storage summary ────────────────────────────────────────────────────────

  const refreshSummary = useCallback(async () => {
    await refreshDownloads();

  }, [refreshDownloads]);

  // ─── Actions ────────────────────────────────────────────────────────────────

  const prefsRef = useRef(preferences);
  useEffect(() => { prefsRef.current = preferences; }, [preferences]);

  useEffect(() => {
    if (!uid || !isInitialized) return;
    void restoreInterruptedDownloads(prefsRef.current).catch((error) => {
      logger.error("[DownloadContext] Could not restore interrupted downloads", error);
    });
  }, [uid, isInitialized]);

  const handleDownloadSong = useCallback(
    async (song: Song, options?: { collectionId?: string }): Promise<DownloadResult> => {
      if (!uid) return { ok: false, reason: "Sign in to download songs." };
      return downloadSong(song, uid, prefsRef.current, options);
    },
  // react-doctor-disable-next-line react-doctor/exhaustive-deps -- prefsRef is stable; uid is the only reactive dep
    [uid]
  );

  const handleDownloadCollection = useCallback(
    async (songs: Song[], collectionId: string) => {
      if (!uid) return { queued: 0, skipped: 0, failed: songs.length, reason: "Sign in to download songs." };
      return downloadCollection(songs, collectionId, uid, prefsRef.current);
    },
  // react-doctor-disable-next-line react-doctor/exhaustive-deps -- prefsRef is stable; uid is the only reactive dep
    [uid]
  );

  const handlePause = useCallback(async (songId: string) => {
    await pauseSongDownload(songId);
  }, []);

  const handleResume = useCallback(async (songId: string) => {
    await resumeSongDownload(songId, prefsRef.current);
  }, []);

  const handleRetry = useCallback(async (songId: string) => {
    await retrySongDownload(songId, prefsRef.current);
  }, []);

  const handleRemove = useCallback(async (songId: string) => {
    await removeSongDownload(songId);
    downloadItemStore.delete(songId);
    refreshSummary();
  }, [refreshSummary]);

  const handleRemoveAll = useCallback(async () => {
    downloadItemStore.seed([]);
    setStorageSummary(summarizeDownloads([]));
    await removeAllDownloads().then(refreshDownloads);
  }, [refreshDownloads]);

  const handleUpdatePreferences = useCallback(
    async (patch: Partial<DownloadPreferences>) => {
      const updated = { ...prefsRef.current, ...patch };
      prefsRef.current = updated;
      setPreferences(updated);
      return saveDownloadPreferences(updated);
    },
    []
  );

  // ─── Queries (stable — no dependency on downloads state) ────────────────────

  const getDownload = useCallback(
    (songId: string): DownloadItem | null => downloadItemStore.get(songId),
    []
  );

  const isDownloaded = useCallback(
    (songId: string): boolean => downloadItemStore.get(songId)?.status === "completed",
    []
  );

  const isDownloading = useCallback((songId: string): boolean => {
    const status = downloadItemStore.get(songId)?.status;
    return (
      status === "downloading" ||
      status === "queued" ||
      status === "waiting_for_wifi" ||
      status === "waiting_for_charging"
    );
  }, []);

  const getLocalUrl = useCallback(
    async (songId: string): Promise<string | null> => getLocalPlaybackUrl(songId),
    []
  );

  // ─── Context value — stable, only changes when non-download state changes ───

  const value = useMemo<DownloadContextValue>(
    () => ({
      preferences,
      entitlement,
      storageSummary,
      isInitialized,
      downloadSong: handleDownloadSong,
      downloadCollection: handleDownloadCollection,
      pauseDownload: handlePause,
      resumeDownload: handleResume,
      retryDownload: handleRetry,
      removeDownload: handleRemove,
      removeAllDownloads: handleRemoveAll,
      updatePreferences: handleUpdatePreferences,
      refreshSummary,
      refreshDownloads,
      getDownload,
      isDownloaded,
      isDownloading,
      getLocalUrl,
    }),
    // Intentionally excludes downloads map — components subscribe per-song via store
    [
      preferences,
      entitlement,
      storageSummary,
      isInitialized,
      handleDownloadSong,
      handleDownloadCollection,
      handlePause,
      handleResume,
      handleRetry,
      handleRemove,
      handleRemoveAll,
      handleUpdatePreferences,
      refreshSummary,
      refreshDownloads,
      getDownload,
      isDownloaded,
      isDownloading,
      getLocalUrl,
    ]
  );

  return (
    <DownloadContext.Provider value={value}>{children}</DownloadContext.Provider>
  );
}

// ─── Hooks ────────────────────────────────────────────────────────────────────

export function useDownloads(): DownloadContextValue {
  const ctx = use(DownloadContext);
  if (!ctx) throw new Error("useDownloads must be used within DownloadProvider");
  return ctx;
}

export function useDownloadsSafe(): DownloadContextValue | null {
  return use(DownloadContext);
}

/**
 * Subscribe to a single song's download item.
 * Only re-renders the component when THAT song's state changes.
 * Progress ticks for other songs are completely invisible to this component.
 */
export function useSongDownload(songId: string): DownloadItem | null {
  return useSyncExternalStore(
    (fn) => downloadItemStore.subscribe(songId, fn),
    () => downloadItemStore.getSnapshot(songId),
    () => null
  );
}

function subscribeCompletedDownloads(listener: Listener) {
  downloadItemStore._completedListeners.add(listener);
  return () => { downloadItemStore._completedListeners.delete(listener); };
}

export function useCompletedDownloads(): DownloadItem[] {
  return useSyncExternalStore(subscribeCompletedDownloads, () => downloadItemStore._completed, () => emptyCompleted);
}

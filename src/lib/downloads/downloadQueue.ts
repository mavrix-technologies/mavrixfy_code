import { getAccountScope,isCurrentAccount } from "@/lib/accountScope";
/**
 * Download Queue — concurrency-limited, race-condition-free download engine.
 *
 * Design:
 * - MAX_CONCURRENT downloads run at once (default 2). Others wait in a pending list.
 * - A per-song mutex (startingSet) prevents two concurrent calls for the same song
 *   from both passing the "already running" guard.
 * - Progress callbacks update the in-memory store only (no AsyncStorage read per tick).
 * - When a slot frees up, the next pending song is automatically started.
 */

import { getCurrentScreenName, logDownloadComplete } from "@/lib/analytics";
import { getMusicApiUrl } from "@/lib/api-config";
import { audioFileExtension, isManifestOrDocument, readFlacStreamInfo } from "@/lib/audioFormats";
import { getAudioUrlByQuality } from "@/lib/downloads/audioQuality";
import {
getDownloadSync,
loadAllDownloads,
loadDownload,
saveDownload,
updateDownloadMemory,
} from "@/lib/downloads/downloadStore";
import {
ensureDownloadsDirs,
getArtworkFileUri,
getTempDownloadUri,
hasSufficientStorage,
promoteTempToTrack,
} from "@/lib/downloads/filesystem";
import { logger } from "@/lib/logger";
import { parseBitrateFromQuality, resolveAudioStreamWithQuality } from "@/lib/musicData";
import { invalidateYouTubeStream, isYouTubeVerificationError, peekYouTubeStream, resolveYouTubeStream, youTubePlaybackErrorDetails, youTubePlaybackErrorMessage } from "@/services/youtube/YouTubeMusic";
import type { Song } from "@/lib/musicData";
import { type DownloadItem,type DownloadPreferences,type DownloadStatus } from "@/types/downloads";
import {
createDownloadResumable,
DownloadResumable,
readAsStringAsync,
} from "expo-file-system/legacy";
import * as Network from "expo-network";

// ─── Concurrency config ───────────────────────────────────────────────────────

const MAX_CONCURRENT = 2;
let suspended = false;
const runningTasks = new Set<Promise<void>>();

// ─── Event emitter ────────────────────────────────────────────────────────────

type QueueEventType = "progress" | "status" | "completed" | "failed";
type QueueListener = (songId: string, item: DownloadItem) => void;

const listeners = new Map<QueueEventType, Set<QueueListener>>();

export function onQueueEvent(event: QueueEventType, fn: QueueListener): () => void {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event)!.add(fn);
  return () => listeners.get(event)?.delete(fn);
}

function emitQueueEvent(event: QueueEventType, songId: string, item: DownloadItem) {
  listeners.get(event)?.forEach((fn) => {
    try { fn(songId, item); } catch { /* ignore */ }
  });
}

// ─── Queue state ──────────────────────────────────────────────────────────────

/** Songs actively downloading right now. */
const activeHandles = new Map<string, DownloadResumable>();
const handleSources = new WeakMap<DownloadResumable, DownloadSource>();
const pausedTransfers = new Map<string, { accountId?: string; source: DownloadSource; data: string }>();

/** Songs waiting for a free slot. */
const pendingQueue: string[] = [];

/** Guards against two concurrent startDownload calls for the same songId. */
const startingSet = new Set<string>();
const enqueueing = new Set<string>();
const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
const wifiOnlySongs = new Set<string>();
const queuedSourceScreens = new Map<string, string>();
let networkListener: { remove: () => void } | null = null;
const PROGRESS_UPDATE_INTERVAL_MS = 250;

// ─── Slot management ──────────────────────────────────────────────────────────

function activeCount(): number {
  return startingSet.size;
}

function launchDownload(songId: string): void {
  startingSet.add(songId);
  const task = executeDownload(songId).catch((error) => {
    logger.error("[DownloadQueue] Could not start download", { songId, error });
  }).finally(() => {
    runningTasks.delete(task);
    releaseSlot(songId);
  });
  runningTasks.add(task);
}

/** Called when a download finishes (success, fail, or cancel) to free its slot. */
function releaseSlot(songId: string) {
  activeHandles.delete(songId);
  startingSet.delete(songId);
  drainQueue();
}

function clearRetryTimer(songId: string): void {
  const timer = retryTimers.get(songId);
  if (timer) {
    clearTimeout(timer);
    retryTimers.delete(songId);
  }
}

function hasWifi(type?: Network.NetworkStateType): boolean {
  return type === Network.NetworkStateType.WIFI || type === Network.NetworkStateType.ETHERNET;
}

function watchWifi(): void {
  if (networkListener) return;
  networkListener = Network.addNetworkStateListener(({ type }) => {
    for (const songId of wifiOnlySongs) {
      void loadDownload(songId).then(async (item) => {
        if (!item || item.status === "completed" || item.status === "deleted") {
          wifiOnlySongs.delete(songId);
          return;
        }
        if (hasWifi(type)) {
          if (item.status === "waiting_for_wifi") void startDownload(songId);
        } else if (item.status === "downloading" || item.status === "queued") {
          await pauseDownload(songId);
          await updateStatus(songId, "waiting_for_wifi", undefined, "paused");
        }
      });
    }
  });
}

/** Start the next pending song if a slot is free. */
function drainQueue() {
  if (suspended) return;
  while (activeCount() < MAX_CONCURRENT && pendingQueue.length > 0) {
    const next = pendingQueue.shift()!;
    // Fire and forget — errors are handled inside executeDownload
    launchDownload(next);
  }
}

// ─── Status helper ────────────────────────────────────────────────────────────

async function updateStatus(
  songId: string,
  status: DownloadStatus,
  extra?: Partial<DownloadItem>,
  expectedStatus?: DownloadStatus
): Promise<DownloadItem | null> {
  const item = await loadDownload(songId);
  if (!item || (expectedStatus && (suspended || item.status !== expectedStatus))) return null;
  const updated: DownloadItem = { ...item, status, transferBytesPerSecond: undefined, ...extra };
  await saveDownload(updated);
  emitQueueEvent("status", songId, updated);
  return updated;
}

// ─── URL refresh ─────────────────────────────────────────────────────────────

/**
 * Resolve short-lived source URLs only when a queue slot is ready. YouTube
 * uses its durable video ID; JioSaavn refreshes through its catalog API.
 */
type DownloadSource = { url: string; headers?: Record<string, string>; audioBitrate?: number; audioCodec?: string };

async function resolveDownloadSource(item: DownloadItem, rejectedUrl?: string): Promise<DownloadSource> {
  const { songId, audioUrl: originalUrl, quality } = item;
  if (item.downloadMirrors?.length) {
    const { selectFastDownloadMirror } = await import("./downloadMirrors");
    const mirrors = item.downloadMirrors.filter(candidate => candidate.url !== rejectedUrl);
    const chosen = await selectFastDownloadMirror(mirrors);
    if (chosen) {
      return { url: chosen.url, audioBitrate: parseBitrateFromQuality(chosen.quality) * 1000 || item.audioBitrate,
        audioCodec: chosen.codec || item.audioCodec };
    }
  }
  const lossyQuality = quality === "lossless" ? "high" : quality;
  const originalSource = () => {
    if (item.audioBitrate || item.audioCodec) {
      return { url: originalUrl, audioBitrate: item.audioBitrate, audioCodec: item.audioCodec };
    }
    return { url: getAudioUrlByQuality(originalUrl, lossyQuality) };
  };
  if (songId.startsWith("youtube_") || item.youtubeVideoId) {
    const videoId = item.youtubeVideoId || songId.replace(/^youtube_/, "");
    if (!/^[\w-]{11}$/.test(videoId)) throw new Error("This Mavrixfy Music download has an invalid track ID.");
    const song: Song = {
      id: `youtube_${videoId}`, youtubeVideoId: videoId, videoId, source: "youtube",
      title: item.title, artist: item.artist, album: item.album, duration: item.duration,
      coverUrl: item.coverUrl, genre: "", audioUrl: "",
    };
    const cached = peekYouTubeStream(song, lossyQuality);
    const stream = cached && cached.videoId === videoId && cached.clientProfile !== "JIOSAAVN"
      ? cached : await resolveYouTubeStream(song, lossyQuality);
    if (!stream.url.startsWith("https://") || stream.expiresAt <= Date.now() + 30_000) {
      throw new Error("The Mavrixfy Music download link expired. Please retry the download.");
    }
    return { url: stream.url, headers: stream.headers, audioBitrate: stream.bitrate, audioCodec: stream.codec };
  }

  // JioSaavn and other direct audio sources retain their own URL handling.
  if (!rejectedUrl || !songId || originalUrl.includes("cloudinary")) {
    return originalSource();
  }

  try {
    const apiBase = getMusicApiUrl().replace(/\/$/, "");
    const url = `${apiBase}/api/songs?id=${encodeURIComponent(songId)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`API ${res.status}`);
      const json = await res.json();

      // Response shape: { success: true, data: { songs: [...] } } or { success: true, data: [...] }
      const songs: any[] =
        Array.isArray(json?.data) ? json.data :
        Array.isArray(json?.data?.songs) ? json.data.songs :
        Array.isArray(json?.data?.results) ? json.data.results :
        [];

      const song = songs.find(candidate => String(candidate?.id) === songId);
      const freshDownloadUrl = song?.downloadUrl ?? song?.download_url ?? song?.audioUrl;

      if (freshDownloadUrl) {
        const resolved = resolveAudioStreamWithQuality(freshDownloadUrl, quality);
        if (resolved?.url.startsWith("http")) {
          return { url: resolved.url, audioBitrate: resolved.bitrate * 1000 || undefined, audioCodec: resolved.codec };
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch (err: any) {
    logger.warn("[DownloadQueue] URL refresh failed, using original", { songId, error: err?.message });
  }

  return originalSource();
}

function responseHeader(headers: Record<string, string> | undefined, name: string): string {
  return Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === name)?.[1] ?? "";
}

// ─── Core download execution ──────────────────────────────────────────────────

async function executeDownload(songId: string): Promise<void> {
  // Double-check guard — prevents re-entry if somehow called twice
  if (suspended || activeHandles.has(songId)) return;

  const item = await loadDownload(songId);
  if (!item) return;

  if (wifiOnlySongs.has(songId) && !hasWifi((await Network.getNetworkStateAsync()).type)) {
    await updateStatus(songId, "waiting_for_wifi");
    return;
  }

  // If it was cancelled while waiting in the pending queue, skip it
  if (item.status === "deleted" || item.status === "completed") return;

  const tempUri = getTempDownloadUri(songId, item.accountId);
  const saved = pausedTransfers.get(songId);
  const resume = saved?.accountId === item.accountId ? saved : undefined;
  pausedTransfers.delete(songId);

  try {
    // Preparation must be inside the failure handler. An API or filesystem
    // error here previously left the item stuck in "downloading" forever.
    const [, , selectedSource] = await Promise.all([
      ensureDownloadsDirs(item.accountId),
      updateStatus(songId, "downloading", resume ? undefined : { progress: 0, bytesDownloaded: 0, totalBytes: 0 }),
      resume?.source ?? resolveDownloadSource(item),
    ]);
    if (suspended || (await loadDownload(songId))?.status !== "downloading") return;
    const transfer = (source: DownloadSource, resumeData?: string) => {
      if (!/^https?:\/\//i.test(source.url)) throw new Error("No playable audio URL is available for this song.");
      let lastAt = Date.now();
      let lastBytes = resumeData ? undefined : 0;
      const handle = createDownloadResumable(source.url, tempUri, { headers: source.headers }, (progress) => {
        const now = Date.now();
        const elapsed = now - lastAt;
        if (suspended || elapsed < PROGRESS_UPDATE_INTERVAL_MS || activeHandles.get(songId) !== handle) return;
        const current = getDownloadSync(songId);
        if (!current || current.status !== "downloading" || current.accountId !== item.accountId) return;
        const { totalBytesWritten, totalBytesExpectedToWrite } = progress;
        const patched: DownloadItem = {
          ...current,
          progress: totalBytesExpectedToWrite > 0 ? Math.min(99, Math.floor(totalBytesWritten * 100 / totalBytesExpectedToWrite)) : 0,
          bytesDownloaded: totalBytesWritten,
          totalBytes: Math.max(0, totalBytesExpectedToWrite),
          transferBytesPerSecond: lastBytes === undefined ? undefined : Math.max(0, Math.round((totalBytesWritten - lastBytes) * 1000 / elapsed)),
        };
        lastAt = now;
        lastBytes = totalBytesWritten;
        updateDownloadMemory(patched);
        emitQueueEvent("progress", songId, patched);
      }, resumeData);
      activeHandles.set(songId, handle);
      handleSources.set(handle, source);
      return handle.downloadAsync();
    };

    let source = selectedSource;
    let resumed = Boolean(resume);
    let result = await transfer(source, resume?.data);
    const approvedFailover = Boolean(item.downloadMirrors?.some(candidate => candidate.url !== source.url)) &&
      Boolean(result && ([404, 410].includes(result.status) || result.status >= 500));
    const catalogRefresh = !item.downloadMirrors?.length && !songId.startsWith("youtube_") && !item.youtubeVideoId &&
      Boolean(result && [401, 403, 404, 410].includes(result.status));
    if ((approvedFailover || catalogRefresh) &&
      !suspended && (await loadDownload(songId))?.status === "downloading") {
      const fresh = await resolveDownloadSource(item, source.url);
      if (fresh.url !== source.url && !suspended && (await loadDownload(songId))?.status === "downloading") {
        source = fresh;
        resumed = false;
        result = await transfer(source);
      }
    }

    if (!result) {
      // Paused / cancelled by user
      if ((await loadDownload(songId))?.status === "downloading") {
        await updateStatus(songId, "paused");
      }
      return;
    }

    if ((await loadDownload(songId))?.status !== "downloading") {
      pausedTransfers.delete(songId);
      const { deleteAsync } = await import("expo-file-system/legacy");
      await deleteAsync(tempUri, { idempotent: true }).catch(() => {});
      return;
    }

    const audioUrl = source.url;
    const contentType = responseHeader(result.headers, "content-type");
    if (result.status < 200 || result.status >= 300 || isManifestOrDocument(audioUrl, contentType)) {
      throw new Error(`Audio download returned HTTP ${result.status}${contentType ? ` (${contentType})` : ""}`);
    }

    let ext = audioFileExtension(audioUrl, contentType) ?? "m4a";
    let flacStreamInfo: DownloadItem["flacStreamInfo"];
    if (ext === "flac" || source.audioCodec === "flac") {
      if (item.quality !== "lossless") throw new Error("This download is limited to lossy audio.");
      const header = await readAsStringAsync(tempUri, { encoding: "base64", length: 42, position: 0 });
      flacStreamInfo = readFlacStreamInfo(Uint8Array.from(atob(header), byte => byte.charCodeAt(0))) ?? undefined;
      if (!flacStreamInfo) throw new Error("The download did not contain a valid FLAC stream header.");
      ext = "flac";
    }

    const contentLength = Number(responseHeader(result.headers, "content-length"));
    const range = /^bytes (\d+)-(\d+)\/(\d+)$/i.exec(responseHeader(result.headers, "content-range"));
    const contentEncoding = responseHeader(result.headers, "content-encoding");
    if (result.status === 206 && (!range || (!resumed && Number(range[1]) !== 0) || Number(range[2]) + 1 !== Number(range[3]))) {
      throw new Error("The server returned an incomplete audio file.");
    }
    const identityEncoding = !contentEncoding || /^identity$/i.test(contentEncoding);
    const expectedBytes = range ? Number(range[3]) : identityEncoding && contentLength > 0 ? contentLength : undefined;
    if (resumed && expectedBytes === undefined) throw new Error("Could not verify the resumed audio length.");
    const file = await promoteTempToTrack(songId, ext, item.accountId, expectedBytes);
    // Promotion performs filesystem I/O. Pause/delete may have won while it was
    // pending, and the promoted file must not revive that abandoned transfer.
    if (suspended || (await loadDownload(songId))?.status !== "downloading") {
      if (file) {
        const { deleteAsync } = await import("expo-file-system/legacy");
        await deleteAsync(file.uri, { idempotent: true }).catch(() => {});
      }
      return;
    }
    if (!file) {
      if (resumed) throw new Error("The resumed audio file has the wrong length.");
      logger.warn("[DownloadQueue] Downloaded temp file verification failed", { songId });
      const { deleteAsync } = await import("expo-file-system/legacy");
      await deleteAsync(tempUri, { idempotent: true }).catch(() => {});
      await updateStatus(songId, "failed", {
        failureReason: "Downloaded file was empty or missing — stream URL may have expired",
        failedAt: new Date().toISOString(),
      }, "downloading");
      return;
    }

    const completedItem = await updateStatus(songId, "completed", {
      audioBitrate: source.audioBitrate,
      audioCodec: flacStreamInfo ? "flac" : source.audioCodec,
      flacStreamInfo,
      progress: 100,
      localPath: file.uri,
      fileSizeBytes: file.size,
      totalBytes: file.size,
      bytesDownloaded: file.size,
      completedAt: new Date().toISOString(),
      failureReason: null,
      failedAt: null,
    }, "downloading");

    if (completedItem) {
      const sourceScreen = queuedSourceScreens.get(songId) || getCurrentScreenName();
      queuedSourceScreens.delete(songId);
      logDownloadComplete({
        song_id: songId,
        source_screen: sourceScreen,
        quality: completedItem.quality,
      });
      emitQueueEvent("completed", songId, completedItem);
    }
    else {
      const { deleteAsync } = await import("expo-file-system/legacy");
      await deleteAsync(file.uri, { idempotent: true }).catch(() => {});
    }

    // Optional artwork starts after the guarded commit and cannot delay it.
    if (completedItem && item.coverUrl?.startsWith("http")) {
      const artworkUri = getArtworkFileUri(songId, item.accountId);
      void import("expo-file-system/legacy")
        .then(({ downloadAsync }) => downloadAsync(item.coverUrl, artworkUri))
        .catch(() => {});
    }

  } catch (err: any) {
    const { deleteAsync } = await import("expo-file-system/legacy");
    await deleteAsync(tempUri, { idempotent: true }).catch(() => {});
    const wasCancelled =
      err?.code === "ERR_TASK_CANCELLED" ||
      err?.message?.includes("cancel") ||
      err?.message?.includes("cancelled");

    if (wasCancelled) {
      if ((await loadDownload(songId))?.status === "downloading") {
        await updateStatus(songId, "paused");
      }
      return;
    }

    const current = await loadDownload(songId);
    // A late transport failure cannot undo a user pause/delete or account teardown.
    if (suspended || !current || current.status !== "downloading") return;

    const youtubeSource = songId.startsWith("youtube_") || !!item.youtubeVideoId;
    if (youtubeSource && isYouTubeVerificationError(err)) {
      // The resolver already tried its bounded profiles/attestation and applies
      // a verification cooldown. Retrying at 2/5/10 seconds only repeats failure.
      clearRetryTimer(songId);
      const failedItem = await updateStatus(songId, "failed", {
        retryCount: (current.retryCount ?? 0) + 1,
        failureReason: youTubePlaybackErrorMessage(err),
        failedAt: new Date().toISOString(),
      }, "downloading");
      if (failedItem) {
        logger.warn("[DownloadQueue] YouTube verification required; automatic retry stopped", {
          songId, reason: youTubePlaybackErrorDetails(err),
        });
        emitQueueEvent("failed", songId, failedItem);
      }
      return;
    }

    logger.error("[DownloadQueue] download failed", { songId, error: err?.message });

    if (youtubeSource) {
      const videoId = item.youtubeVideoId || songId.replace(/^youtube_/, "");
      if (/^[\w-]{11}$/.test(videoId)) {
        invalidateYouTubeStream({ id: `youtube_${videoId}` });
      }
    }

    const retryCount = (current?.retryCount ?? 0) + 1;
    const MAX_RETRIES = 3;

    if (!suspended && retryCount <= MAX_RETRIES) {
      await updateStatus(songId, "queued", {
        retryCount,
        failureReason: err?.message ?? "Unknown error",
        failedAt: new Date().toISOString(),
      });
      // Delays for attempts 1, 2, 3 → 2s, 5s, 10s (exponential backoff).
      const delays = [2000, 5000, 10000];
      clearRetryTimer(songId);
      const retryTimer = setTimeout(async () => {
        retryTimers.delete(songId);
        const latest = await loadDownload(songId);
        if (!latest || latest.status !== "queued") return;
        // Re-add to pending queue for the next available slot
        if (!pendingQueue.includes(songId) && !activeHandles.has(songId)) {
          pendingQueue.push(songId);
          drainQueue();
        }
      }, delays[retryCount - 1] ?? 10000);
      retryTimers.set(songId, retryTimer);
    } else {
      const failedItem = await updateStatus(songId, "failed", {
        retryCount,
        failureReason: err?.message ?? "Download failed after retries",
        failedAt: new Date().toISOString(),
      });
      if (failedItem) emitQueueEvent("failed", songId, failedItem);
    }
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function enqueueDownload(
  item: DownloadItem,
  prefs: DownloadPreferences
): Promise<void> {
  const scope = getAccountScope();
  if (suspended || (item.accountId && item.accountId !== scope.accountId)) return;
  const songId = item.songId;
  clearRetryTimer(songId);

  // Idempotency: skip if already active or pending
  if (enqueueing.has(songId) || pendingQueue.includes(songId) || startingSet.has(songId)) {
    return;
  }

  enqueueing.add(songId);
  try {
    const [hasSpace, network] = await Promise.all([
      hasSufficientStorage(),
      prefs.wifiOnly ? Network.getNetworkStateAsync() : undefined,
    ]);
    if (suspended || !isCurrentAccount(scope)) return;
    if (prefs.wifiOnly) {
      wifiOnlySongs.add(songId);
      watchWifi();
    } else {
      wifiOnlySongs.delete(songId);
    }
    const status = !hasSpace ? "paused" : prefs.wifiOnly && !hasWifi(network?.type) ? "waiting_for_wifi" : "queued";
    const queuedItem: DownloadItem = { ...item, status, failureReason: hasSpace ? null : "Insufficient storage" };
    await saveDownload(queuedItem);
    if (suspended || !isCurrentAccount(scope) || getDownloadSync(songId) !== queuedItem) return;
    queuedSourceScreens.set(songId, getCurrentScreenName());
    emitQueueEvent("status", songId, queuedItem);
    if (status !== "queued") return;
    pendingQueue.push(songId);
    drainQueue();
  } finally {
    enqueueing.delete(songId);
  }
}

async function startDownload(songId: string): Promise<void> {
  clearRetryTimer(songId);
  if (suspended || enqueueing.has(songId) || startingSet.has(songId)) return;

  if (!pendingQueue.includes(songId)) {
    pendingQueue.push(songId);
  }
  if (activeCount() >= MAX_CONCURRENT && getDownloadSync(songId)?.status !== "queued") await updateStatus(songId, "queued");
  drainQueue();
}

export async function pauseDownload(songId: string): Promise<void> {
  clearRetryTimer(songId);
  // Remove from pending queue if waiting
  const pendingIdx = pendingQueue.indexOf(songId);
  if (pendingIdx !== -1) pendingQueue.splice(pendingIdx, 1);

  const handle = activeHandles.get(songId);
  const scope = getAccountScope();
  const item = await updateStatus(songId, "paused");
  if (handle) {
    try {
      const state = await handle.pauseAsync();
      const source = handleSources.get(handle);
      const current = getDownloadSync(songId);
      if (item && state?.resumeData && source && isCurrentAccount(scope) && !suspended && current?.status === "paused") {
        pausedTransfers.set(songId, { accountId: item.accountId, source, data: state.resumeData });
      }
    } catch { /* Transfers without native resume data restart on resume. */ }
  }
}

export async function resumeDownload(
  songId: string,
  prefs: DownloadPreferences
): Promise<void> {
  const item = await loadDownload(songId);
  if (!item) return;
  clearRetryTimer(songId);
  if (item.status !== "paused" && item.status !== "queued" && item.status !== "failed" && item.status !== "waiting_for_wifi") return;
  if (activeHandles.has(songId) || startingSet.has(songId)) return;

  const hasSpace = await hasSufficientStorage();
  if (!hasSpace) {
    void updateStatus(songId, "paused", { failureReason: "Insufficient storage" });
    return;
  }

  if (prefs.wifiOnly) {
    wifiOnlySongs.add(songId);
    watchWifi();
    if (!hasWifi((await Network.getNetworkStateAsync()).type)) {
      await updateStatus(songId, "waiting_for_wifi");
      return;
    }
  } else {
    wifiOnlySongs.delete(songId);
  }

  return startDownload(songId);
}

/** Restart transfers interrupted when the app process was closed. */
export async function restoreInterruptedDownloads(prefs: DownloadPreferences): Promise<void> {
  const scope = getAccountScope();
  const items = await loadAllDownloads();
  const eligibleItems = items.filter(
    (item) => item.status === "downloading" || item.status === "queued" || item.status === "waiting_for_wifi"
  );
  await Promise.all(
    eligibleItems.map(async (item) => {
      if (suspended || !isCurrentAccount(scope)) return;
      if (item.status === "downloading") {
        await updateStatus(item.songId, "queued");
      }
      await resumeDownload(item.songId, prefs);
    })
  );
}

export async function cancelDownload(songId: string): Promise<void> {
  pausedTransfers.delete(songId);
  wifiOnlySongs.delete(songId);
  queuedSourceScreens.delete(songId);
  clearRetryTimer(songId);
  // Remove from pending queue
  const pendingIdx = pendingQueue.indexOf(songId);
  if (pendingIdx !== -1) pendingQueue.splice(pendingIdx, 1);

  const handle = activeHandles.get(songId);
  await updateStatus(songId, "deleted");
  if (handle) {
    try { await handle.cancelAsync(); } catch { /* ignore */ }
  }
}

export async function retryDownload(
  songId: string,
  prefs: DownloadPreferences
): Promise<void> {
  clearRetryTimer(songId);
  await updateStatus(songId, "queued", {
    retryCount: 0,
    failureReason: null,
    failedAt: null,
  });
  return resumeDownload(songId, prefs);
}

export async function suspendDownloadQueue(): Promise<void> {
  suspended = true;
  pausedTransfers.clear();
  pendingQueue.length = 0;
  wifiOnlySongs.clear();
  queuedSourceScreens.clear();
  networkListener?.remove();
  networkListener = null;
  for (const songId of retryTimers.keys()) clearRetryTimer(songId);
  await Promise.allSettled([
    ...Array.from(activeHandles.values(), (handle) => handle.cancelAsync()),
    ...runningTasks,
  ]);
  activeHandles.clear();
  startingSet.clear();
}
export function resumeDownloadQueue(): void { suspended = false; }

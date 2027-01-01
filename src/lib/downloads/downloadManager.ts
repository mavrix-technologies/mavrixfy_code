import { getAccountScope,isCurrentAccount } from "@/lib/accountScope";
import { getInfoAsync } from "expo-file-system/legacy";
import { Platform } from "react-native";
/**
 * Download Manager — public API used by UI and playback.
 *
 * This is the single entry point for all download operations.
 * It enforces entitlement, device, territory, and storage rules before
 * delegating to the queue.
 */

import {
cancelDownload,
enqueueDownload,
onQueueEvent,
pauseDownload,
resumeDownload,
retryDownload,
} from "@/lib/downloads/downloadQueue";
import {
getDownloadSync,
loadAllDownloads,
loadDownload,
patchDownload,
removeDownload,
saveDownload,
} from "@/lib/downloads/downloadStore";
import {
getDownloadEntitlement,
getTrackRights,
isTerritoryAllowed,
} from "@/lib/downloads/entitlement";
import { deleteAllTrackFiles,deleteTrackFiles,getTrackFileSize,getValidatedTrackFileUri,hasSufficientStorage,trackFileExists } from "@/lib/downloads/filesystem";
import { issueOfflineLicense,refreshLicenses } from "@/lib/downloads/licenseSync";
import { logger } from "@/lib/logger";
import { getPlayableRemoteAudioUrl, normalizeAudioCandidates, parseBitrateFromQuality, resolveAudioStreamWithQuality,type Song } from "@/lib/musicData";
import { audioFileExtension, isManifestOrDocument } from "@/lib/audioFormats";
import { LICENSE_GRACE_PERIOD_DAYS,type DownloadItem,type DownloadPreferences,type StorageSummary } from "@/types/downloads";
import { isYouTubeSong } from "@/services/youtube/YouTubeMusic";
import { isAudioPreviewUrl } from "@/services/spotify/SpotifyCatalogService";

// ─── Types ────────────────────────────────────────────────────────────────────

export type DownloadResult =
  | { ok: true }
  | { ok: false; reason: string };

// ─── Re-export event subscription ────────────────────────────────────────────

export { onQueueEvent };

// ─── Download a song ─────────────────────────────────────────────────────────

/**
 * Queue a song for download.
 *
 * Enforces:
 * - Entitlement (premium required)
 * - Device registration
 * - Track rights (offlineAllowed, territory)
 * - Storage safety
 * - Duplicate detection (idempotent)
 */
export async function downloadSong(
  song: Song,
  uid: string,
  prefs: DownloadPreferences,
  options?: {
    collectionId?: string;
    userCountry?: string | null;
  }
): Promise<DownloadResult> {
  try {
    const scope = getAccountScope();
    if (scope.accountId !== uid) return { ok: false, reason: "Account changed. Try again." };
    const [entitlement, storageOk, rights, existing] = await Promise.all([
      getDownloadEntitlement(uid), hasSufficientStorage(), getTrackRights(song.id), loadDownload(song.id),
    ]);
    if (!entitlement.canDownload) {
      return { ok: false, reason: entitlement.blockedReason ?? "Downloads not available" };
    }

    if (!storageOk) {
      return {
        ok: false,
        reason: "Low device storage. Free up space to continue downloading.",
      };
    }

    if (!rights.downloadable || !rights.offlineAllowed || rights.drmRequired) {
      return { ok: false, reason: "This track is not available for offline download." };
    }
    if (!isTerritoryAllowed(rights.territoryRights, options?.userCountry ?? null)) {
      return { ok: false, reason: "This track is not available in your region." };
    }

    // If already downloaded or in progress, return without issuing another license.
    if (existing) {
      if (existing.status === "completed") {
        if (await trackFileExists(song.id)) return { ok: true };
      }
      if (
        existing.status === "downloading" ||
        existing.status === "queued" ||
        existing.status === "waiting_for_wifi" ||
        existing.status === "waiting_for_charging"
      ) {
        return { ok: true };
      }
    }

    const canDecodeFlac = Platform.OS !== "android" || Number(Platform.Version) >= 27;
    const requestedQuality = prefs.quality === "lossless" && !canDecodeFlac ? "high" : prefs.quality;
    const license = await issueOfflineLicense(uid, song.id, requestedQuality);
    const youtube = isYouTubeSong(song);
    const eligibleMedia = (urls: unknown) => normalizeAudioCandidates(urls).filter(candidate =>
      candidate.url.startsWith("https://") && Boolean(getPlayableRemoteAudioUrl(candidate.url)) &&
      !isAudioPreviewUrl(candidate.url) && !isManifestOrDocument(candidate.url, candidate.mimeType ?? ""));
    const approved = license.issuedByServer ? eligibleMedia(license.offlineMediaUrls) : [];
    const candidates = approved.length ? approved : youtube ? [] : eligibleMedia(song.downloadUrl);
    const catalogAudio = resolveAudioStreamWithQuality(candidates, license.quality);
    const encoding = catalogAudio ? audioFileExtension(catalogAudio.url, catalogAudio.mimeType) : undefined;
    const mirrors = catalogAudio ? candidates.filter(candidate => {
      if (candidate.url === catalogAudio.url) return true;
      const candidateEncoding = audioFileExtension(candidate.url, candidate.mimeType);
      const candidateCodec = candidate.codec || (candidateEncoding === "flac" ? "flac" : undefined);
      return encoding && catalogAudio.codec && candidateCodec === catalogAudio.codec &&
        parseBitrateFromQuality(candidate.quality) === catalogAudio.bitrate && candidateEncoding === encoding;
    }) : [];
    const downloadMirrors = (approved.length || mirrors.length > 1) && mirrors.length ? mirrors.slice(0, 3) : undefined;
    let audio = catalogAudio;
    if (!youtube && (!audio || !getPlayableRemoteAudioUrl(audio.url) || isAudioPreviewUrl(audio.url))) {
      audio = resolveAudioStreamWithQuality(getPlayableRemoteAudioUrl(song.audioUrl), license.quality);
    }
    let audioUrl = audio?.url ?? "";
    let audioBitrate = audio?.bitrate ? audio.bitrate * 1000 : undefined;
    let audioCodec = audio?.codec;
    if (!youtube && (!audioUrl || isAudioPreviewUrl(audioUrl))) {
      audioUrl = "";
      try {
        const { resolveFullSongAudio } = await import("@/services/spotify/SpotifyCatalogService");
        const resolved = await resolveFullSongAudio(song, license.quality === "lossless" ? "high" : license.quality);
        if (resolved && /^https?:\/\//i.test(resolved.url)) {
          audioUrl = resolved.url;
          audioBitrate = resolved.bitrate * 1000 || undefined;
          audioCodec = resolved.codec;
        }
      } catch {
        // Fall through
      }
    }
    if (!youtube && !/^https?:\/\//i.test(audioUrl)) {
      return { ok: false, reason: "No downloadable audio URL is available for this song." };
    }
    if (youtube && !/^[\w-]{11}$/.test(song.youtubeVideoId || song.videoId || song.id.replace(/^youtube_/, ""))) {
      return { ok: false, reason: "This Mavrixfy Music track has no valid ID for offline download." };
    }
    // 6. Build the download item.
    const item: DownloadItem = {
      accountId: uid,
      songId: song.id,
      title: song.title,
      artist: song.artist,
      album: song.album ?? "",
      coverUrl: song.coverUrl ?? "",
      audioUrl,
      audioBitrate,
      audioCodec,
      downloadMirrors,
      ...(youtube ? { youtubeVideoId: song.youtubeVideoId || song.videoId || song.id.replace(/^youtube_/, "") } : {}),
      duration: song.duration,
      quality: license.quality,
      status: "queued",
      progress: 0,
      bytesDownloaded: 0,
      totalBytes: 0,
      localPath: null,
      collectionRefs: options?.collectionId ? [options.collectionId] : [],
      retryCount: 0,
      queuedAt: new Date().toISOString(),
      completedAt: null,
      failedAt: null,
      failureReason: null,
      licenseExpiresAt: license.expiresAt,
    };

    // 7. Persist and enqueue.
    if (!isCurrentAccount(scope)) return { ok: false, reason: "Account changed. Try again." };
    await enqueueDownload(item, prefs);

    return { ok: true };
  } catch (err: any) {
    logger.error("[DownloadManager] downloadSong failed", err);
    return {
      ok: false,
      reason: (err?.code === "functions/not-found" || err?.code === "not-found")
        ? "Offline downloads are temporarily unavailable. Please try again later."
        : err?.message ?? "Download failed unexpectedly",
    };
  }
}

// ─── Download a collection (album / playlist) ────────────────────────────────

export async function downloadCollection(
  songs: Song[],
  collectionId: string,
  uid: string,
  prefs: DownloadPreferences,
  userCountry?: string | null
): Promise<{ queued: number; skipped: number; failed: number; reason?: string }> {
  let queued = 0;
  let skipped = 0;
  let failed = 0;
  let reason: string | undefined;

  const toDownload: Song[] = [];
  for (const song of songs) {
    const existing = getDownloadSync(song.id);
    if (existing?.status === "completed") {
      skipped++;
    } else {
      toDownload.push(song);
    }
  }

  const results = await Promise.all(
    toDownload.map((song) =>
      downloadSong(song, uid, prefs, {
        collectionId,
        userCountry,
      })
    )
  );

  for (const result of results) {
    if (result.ok) {
      queued++;
    } else {
      failed++;
      reason ??= result.reason;
    }
  }

  return { queued, skipped, failed, reason };
}

// ─── Playback URL resolution ─────────────────────────────────────────────────

/**
 * Returns the local file URI for a song if it is fully downloaded and the
 * file physically exists and is non-empty on disk. Returns null otherwise.
 */
export async function getLocalPlaybackUrl(songId: string): Promise<string | null> {
  try {
    const scope = getAccountScope();
    const item = await loadDownload(songId);
    if (!isCurrentAccount(scope) || (item && item.status !== "completed")) return null;
    if (item && item.status === "completed") {
      // Only validate expiration if a license expiration was explicitly stamped
      if (item.licenseExpiresAt) {
        const expiry = Date.parse(item.licenseExpiresAt);
        if (Number.isFinite(expiry) && Date.now() > expiry + LICENSE_GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000) {
          return null;
        }
      }

      // 1. If item recorded a direct localPath that exists on disk, use it
      if (item.localPath) {
        try {
          const path = item.localPath.startsWith("file://") ? item.localPath : `file://${item.localPath}`;
          const info = await getInfoAsync(path);
          if (isCurrentAccount(scope) && info.exists && !info.isDirectory && ((info as any).size ?? 0) > 1024) {
            return path;
          }
        } catch {
          // Fall through to validated track file lookup
        }
      }

      // 2. Fall back to validated track file URI with account scope and auto-migration
      const validUri = await getValidatedTrackFileUri(songId, item.accountId);
      if (validUri) return isCurrentAccount(scope) ? validUri : null;
    }

    // Preserve recovery of older local files that have no managed download record.
    const validUri = await getValidatedTrackFileUri(songId);
    return isCurrentAccount(scope) ? validUri : null;
  } catch {
    return null;
  }
}

// ─── Queue management ─────────────────────────────────────────────────────────

export async function pauseSongDownload(songId: string): Promise<void> {
  await pauseDownload(songId);
}

export async function resumeSongDownload(
  songId: string,
  prefs: DownloadPreferences
): Promise<void> {
  await resumeDownload(songId, prefs);
}

export async function retrySongDownload(
  songId: string,
  prefs: DownloadPreferences
): Promise<void> {
  await retryDownload(songId, prefs);
}

/**
 * Remove a song download and delete its local audio and artwork files.
 */
export async function removeSongDownload(songId: string): Promise<void> {
  try {
    await cancelDownload(songId);
    await Promise.all([deleteTrackFiles(songId), removeDownload(songId)]);
  } catch (err) {
    logger.error("[DownloadManager] removeSongDownload failed", err);
  }
}

/** Remove all downloaded songs and delete all track files. */
export async function removeAllDownloads(): Promise<void> {
  try {
    const all = await loadAllDownloads();
    await Promise.all(all.map((item) => cancelDownload(item.songId)));
    await deleteAllTrackFiles();
    await Promise.all(all.map((item) => removeDownload(item.songId)));
  } catch (err) {
    logger.error("[DownloadManager] removeAllDownloads failed", err);
  }
}

// ─── License sync ────────────────────────────────────────────────────────────

/**
 * Sync licenses with Firestore. Revokes local playback for any tracks whose
 * licenses have expired or been revoked server-side.
 */
export async function syncLicenses(uid: string): Promise<void> {
  const scope = getAccountScope();
  if (scope.accountId !== uid) return;
  try {
    const revokedIds = await refreshLicenses(uid);
    if (!isCurrentAccount(scope)) return;

    await Promise.all(
      [...revokedIds].map((songId) =>
        patchDownload(songId, {
          status: "revoked",
          licenseExpiresAt: null,
        })
      )
    );
  } catch (err) {
    logger.error("[DownloadManager] syncLicenses failed", err);
  }
}

// ─── Storage summary ──────────────────────────────────────────────────────────

export function summarizeDownloads(items: DownloadItem[]): StorageSummary {
  let totalDownloadedBytes = 0;
  let completedTracks = 0;
  let pendingTracks = 0;
  let failedTracks = 0;
  for (const item of items) {
    if (item.status === "completed") {
      completedTracks++;
      totalDownloadedBytes += item.fileSizeBytes || 0;
    } else if (["queued", "downloading", "paused", "waiting_for_wifi", "waiting_for_charging"].includes(item.status)) {
      pendingTracks++;
    } else if (item.status === "failed") {
      failedTracks++;
    }
  }
  return { totalDownloadedBytes, completedTracks, pendingTracks, failedTracks,
    totalDownloadedTracks: completedTracks + pendingTracks + failedTracks };
}

// ─── Query helpers ────────────────────────────────────────────────────────────

export function getAllDownloads(): Promise<DownloadItem[]> {
  return loadAllDownloads();
}

/** Fill in measured file sizes for downloads created by older app versions. */
export async function getDownloadsWithSizes(): Promise<DownloadItem[]> {
  const scope = getAccountScope();
  const items = await loadAllDownloads();
  const legacy = items.filter(item => item.status === "completed" && !item.fileSizeBytes);
  for (let start = 0; start < legacy.length && isCurrentAccount(scope); start += 8) {
    await Promise.all(legacy.slice(start, start + 8).map(async item => {
      const fileSizeBytes = await getTrackFileSize(item.songId, item.accountId, item.localPath);
      if (fileSizeBytes > 0 && isCurrentAccount(scope) && getDownloadSync(item.songId) === item) {
        await saveDownload({ ...item, fileSizeBytes, totalBytes: fileSizeBytes, bytesDownloaded: fileSizeBytes });
      }
    }));
  }
  return isCurrentAccount(scope) ? loadAllDownloads() : [];
}

export function getSongDownload(songId: string): Promise<DownloadItem | null> {
  return loadDownload(songId);
}

export async function isDownloaded(songId: string): Promise<boolean> {
  const item = await loadDownload(songId);
  if (item?.status !== "completed") return false;
  return trackFileExists(songId);
}

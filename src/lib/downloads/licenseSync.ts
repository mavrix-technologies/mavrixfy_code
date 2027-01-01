import { getAccountScope, isCurrentAccount } from "@/lib/accountScope";
import app, { auth, db } from "@/lib/firebase";
import { logger } from "@/lib/logger";
import type { AudioCandidate } from "@/lib/musicData";
import type { DownloadQuality, OfflineLicense } from "@/types/downloads";
import { collection, getDocs } from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import { getDeviceId } from "./deviceInfo";
import { loadAllDownloads, patchDownload } from "./downloadStore";

export interface IssuedLicense extends OfflineLicense {
  issuedByServer: boolean;
  quality: DownloadQuality;
  offlineMediaUrls?: AudioCandidate[];
}

export async function issueOfflineLicense(
  uid: string,
  songId: string,
  quality: DownloadQuality
): Promise<IssuedLicense> {
  if (auth.currentUser?.uid !== uid) throw new Error("Sign in to download songs.");
  const deviceId = await getDeviceId();

  try {
    const issue = httpsCallable<
      { songId: string; deviceId: string; quality: DownloadQuality },
      IssuedLicense
    >(getFunctions(app, "us-central1"), "issueOfflineLicense");

    const result = await issue({ songId, deviceId, quality });
    const license = result.data;
    const tiers: DownloadQuality[] = ["low", "medium", "high", "lossless"];
    const expiry = Date.parse(license?.expiresAt);
    if (license?.issuedByServer !== true || license.status !== "active" ||
        license.songId !== songId || license.deviceId !== deviceId ||
        !tiers.includes(license.quality) || tiers.indexOf(license.quality) > tiers.indexOf(quality) ||
        !Number.isFinite(expiry) || expiry <= Date.now()) {
      throw new Error("Invalid offline license. Try again.");
    }
    return license;
  } catch (err) {
    // Only the legacy missing-function response permits local grace.
    const code = err && typeof err === "object" && "code" in err ? err.code : undefined;
    if (code !== "functions/not-found" && code !== "not-found") throw err;
    logger.warn("[LicenseSync] Offline license function not found, using local grace");
  }

  // Graceful fallback: Issue an active client-side license (valid for 30 days)
  const now = new Date();
  return {
    songId,
    deviceId,
    status: "active",
    issuedByServer: false,
    quality: quality === "lossless" ? "high" : quality,
    rightsVersion: 1,
    expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    refreshedAt: now.toISOString(),
    completedAt: null,
    failedAt: null,
    failureCode: null,
  };
}

export async function refreshLicenses(uid: string): Promise<Set<string>> {
  const scope = getAccountScope();
  const revoked = new Set<string>();

  try {
    if (!db || scope.accountId !== uid) return revoked;
    const deviceId = await getDeviceId();
    const snapshot = await getDocs(collection(db, "users", uid, "offlineLicenses"));
    if (snapshot.empty || !isCurrentAccount(scope)) return revoked;

    const serverLicenses = new Map<string, IssuedLicense>();
    for (const doc of snapshot.docs) {
      const license = doc.data() as IssuedLicense;
      if (license.deviceId === deviceId) {
        serverLicenses.set(license.songId, license);
      }
    }

    const downloads = await loadAllDownloads();
    const toRenew: typeof downloads = [];
    for (const item of downloads) {
      if (!isCurrentAccount(scope)) break;
      const license = serverLicenses.get(item.songId);
      if (license?.status === "revoked") {
        revoked.add(item.songId);
        continue;
      }
      if (license?.issuedByServer) {
        toRenew.push(item);
      }
    }

    // Each callable reads the active license collection. Bound concurrent transactions.
    const renewNext = async () => {
      while (toRenew.length) {
        if (!isCurrentAccount(scope)) return;
        const item = toRenew.pop();
        if (!item) return;
        try {
          const renewed = await issueOfflineLicense(uid, item.songId, item.quality);
          if (!isCurrentAccount(scope)) return;
          if (renewed.issuedByServer) await patchDownload(item.songId, { licenseExpiresAt: renewed.expiresAt });
        } catch {
          // Ignore renewal errors during background refresh
        }
      }
    };
    await Promise.all([renewNext(), renewNext()]);
  } catch (err) {
    logger.warn("[LicenseSync] refreshLicenses failed or skipped", err);
  }

  return revoked;
}


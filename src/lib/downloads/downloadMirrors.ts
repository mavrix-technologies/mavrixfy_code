import { fetch } from "expo/fetch";
import { audioFileExtension, isManifestOrDocument } from "@/lib/audioFormats";
import type { AudioCandidate } from "@/lib/musicData";

const SAMPLE_SIZE = 32 * 1024;
const PROBE_TIMEOUT_MS = 1800;

async function measureMirror(candidate: AudioCandidate): Promise<number> {
  const started = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const response = await fetch(candidate.url, {
      headers: { Range: `bytes=0-${SAMPLE_SIZE - 1}` }, signal: controller.signal,
    });
    const contentType = response.headers.get("content-type") ?? "";
    const url = response.url || candidate.url;
    if (!response.ok || !response.body || !url.startsWith("https://") || isManifestOrDocument(url, contentType) ||
      (contentType && !/^(audio\/|application\/(octet-stream|ogg)(?:;|$))/i.test(contentType)) ||
      audioFileExtension(url, contentType || candidate.mimeType) !== audioFileExtension(candidate.url, candidate.mimeType) ||
      (response.status === 206 && !/^bytes 0-/i.test(response.headers.get("content-range") ?? ""))) return 0;

    const reader = response.body.getReader();
    try {
      let bytes = 0;
      while (bytes < SAMPLE_SIZE) {
        const chunk = await reader.read();
        if (chunk.done) return 0;
        bytes += chunk.value.byteLength;
      }
      return SAMPLE_SIZE * 1000 / Math.max(1, Date.now() - started);
    } finally {
      void reader.cancel().catch(() => {});
    }
  } catch {
    return 0;
  } finally {
    clearTimeout(timeout);
    controller.abort();
  }
}

/** Only compare endpoints that were already selected for the same downloadable rendition. */
export async function selectFastDownloadMirror(mirrors: AudioCandidate[]): Promise<AudioCandidate | undefined> {
  const candidates = [...new Map(mirrors.filter(candidate => /^https:\/\//i.test(candidate.url))
    .map(candidate => [candidate.url, candidate])).values()].slice(0, 3);
  if (candidates.length < 2) return candidates[0];
  const speeds = await Promise.all(candidates.map(measureMirror));
  const fastest = speeds.indexOf(Math.max(...speeds));
  return candidates[fastest];
}

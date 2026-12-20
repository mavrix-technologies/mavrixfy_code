import { fetch } from "expo/fetch";
import { readFlacStreamInfo } from "@/lib/audioFormats";

/** Validate a progressive FLAC rendition without downloading the track. */
export async function probeFlacStream(url: string, signal?: AbortSignal) {
  if (signal?.aborted || !/^https:\/\//i.test(url)) return null;
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, 4000);
  try {
    const header = new Uint8Array(42);
    const response = await fetch(url, { headers: { Range: `bytes=0-${header.length - 1}` }, signal: controller.signal });
    if (!response.ok || !response.body) return null;
    const reader = response.body.getReader();
    try {
      let position = 0;
      while (position < header.length) {
        const { done, value } = await reader.read();
        if (done) return null;
        const chunk = value.subarray(0, header.length - position);
        header.set(chunk, position);
        position += chunk.length;
      }
      return readFlacStreamInfo(header);
    } finally {
      void reader.cancel().catch(() => {});
    }
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
    controller.abort();
  }
}

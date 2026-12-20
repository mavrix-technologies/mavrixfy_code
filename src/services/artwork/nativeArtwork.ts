import { isRunningInExpoGo } from "expo";
import { requireOptionalNativeModule } from "expo-modules-core";
import { Platform } from "react-native";
import { Image } from "expo-image";

interface ArtworkBridge {
  renderArtwork(uri: string, width: number, height: number, scale: number, blur: number): Promise<string>;
}
const bridge = Platform.OS === "ios" && !isRunningInExpoGo()
  ? requireOptionalNativeModule<ArtworkBridge>("MavrixfyArtwork") : null;
export const nativeArtworkAvailable = typeof bridge?.renderArtwork === "function";
const pending = new Map<string, Promise<string | null>>();

async function cachedSource(uri: string): Promise<string> {
  if (!/^https?:\/\//i.test(uri)) return uri;
  try {
    const path = await Image.getCachePathAsync(uri);
    if (path?.startsWith("file://")) return path;
    if (path?.startsWith("/")) {
      const file = new URL("file:///");
      file.pathname = path;
      return file.toString();
    }
  } catch { /* Cache lookup is optional; the native renderer can load the URI. */ }
  return uri;
}

/** Coalesce concurrent surfaces; native code owns the bounded disk/render cache. */
export function renderNativeArtwork(uri: string, width: number, height: number, scale: number, blur = 14): Promise<string | null> {
  if (!bridge || !nativeArtworkAvailable || !uri || ![width, height, scale, blur].every(Number.isFinite) || width <= 0 || height <= 0) return Promise.resolve(null);
  const key = JSON.stringify([uri, width, height, scale, blur]);
  const shared = pending.get(key);
  if (shared) return shared;
  const request = Promise.resolve().then(async () => {
    const source = await cachedSource(uri);
    try { return await bridge.renderArtwork(source, width, height, scale, blur); }
    catch (error) {
      // The OS can evict a disk-cache file between lookup and native decoding.
      if (source !== uri) return await bridge.renderArtwork(uri, width, height, scale, blur);
      throw error;
    }
  })
    .then(result => typeof result === "string" && result.startsWith("file://") ? result : null, () => null)
    .finally(() => { if (pending.get(key) === request) pending.delete(key); });
  pending.set(key, request);
  return request;
}

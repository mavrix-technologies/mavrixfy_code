import Constants from "expo-constants";
import { Platform } from "react-native";

import { logger } from "@/lib/logger";
import { normalizeApiUrl } from "./apiUrlPolicy";

// All API URLs are configured via .env (EXPO_PUBLIC_MUSIC_API_URL / EXPO_PUBLIC_APP_API_URL).
// Do NOT hardcode URLs here — change them in .env only.

function getExpoHostIp(): string | undefined {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest?.debuggerHost ||
    (Constants as any).manifest2?.extra?.expoGo?.developer?.manifest?.debuggerHost;
  if (!hostUri) return undefined;
  const ip = hostUri.split(":")[0];
  return ip && ip !== "localhost" && ip !== "127.0.0.1" ? ip : undefined;
}

function normalizeBaseUrl(value: string): string {
  let url = value.replace(/\/+$/, "");
  if (url.includes("localhost") || url.includes("127.0.0.1")) {
    const expoIp = getExpoHostIp();
    if (expoIp) {
      url = url.replace(/localhost|127\.0\.0\.1/, expoIp);
    } else if (Platform.OS === "android") {
      url = url.replace(/localhost|127\.0\.0\.1/, "10.0.2.2");
    }
  }
  return url;
}

function toUrlFromDomain(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  let protocol = "https";

  try {
    const host = new URL(`http://${trimmed}`).hostname;
    protocol = isPrivateHost(host) ? "http" : "https";
  } catch {
    protocol = "https";
  }

  return `${protocol}://${trimmed}`;
}

function getConfiguredApiBaseUrl(label: string, configuredUrl: string | undefined, fallbackUrl: string): string {
  const normalizedFallback = normalizeBaseUrl(fallbackUrl);
  const trimmedUrl = configuredUrl?.trim();

  if (!trimmedUrl) {
    return normalizedFallback;
  }

  const normalizedUrl = normalizeBaseUrl(trimmedUrl);

  if (!__DEV__ && isPrivateDevelopmentApiUrl(normalizedUrl)) {
    logger.warn(`[${label} Config] Ignoring private development API URL in release build. Using production API.`);
    return normalizedFallback;
  }

  return normalizeApiUrl(normalizedUrl) || normalizedFallback;
}

const SONG_API_BASE_URL = getConfiguredApiBaseUrl(
  "Music API",
  process.env.EXPO_PUBLIC_MUSIC_API_URL ||
    process.env.EXPO_PUBLIC_APP_API_URL ||
    toUrlFromDomain(process.env.EXPO_PUBLIC_DOMAIN) ||
    toUrlFromDomain(process.env.EXPO_PUBLIC_MUSIC_API_DOMAIN),
  toUrlFromDomain(Constants.expoConfig?.extra?.musicApiDomain as string | undefined) || "https://mavrixfy-song-api.vercel.app"
);
const APP_API_BASE_URL = getConfiguredApiBaseUrl(
  "App API",
  process.env.EXPO_PUBLIC_APP_API_URL ||
    process.env.EXPO_PUBLIC_MUSIC_API_URL,
  toUrlFromDomain(Constants.expoConfig?.extra?.musicApiDomain as string | undefined) || "https://mavrixfy-song-api.vercel.app"
);

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "10.0.2.2" ||
    host.startsWith("192.168.") ||
    host.startsWith("10.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  );
}

function isPrivateDevelopmentApiUrl(value: string): boolean {
  try {
    return isPrivateHost(new URL(value).hostname);
  } catch {
    return false;
  }
}

export function getMusicApiUrl(): string {
  // Priority 1: In __DEV__, directly honor local dev server configured in .env
  if (__DEV__ && process.env.EXPO_PUBLIC_MUSIC_API_URL) {
    const devUrl = normalizeApiUrl(normalizeBaseUrl(process.env.EXPO_PUBLIC_MUSIC_API_URL));
    if (devUrl) return devUrl;
  }
  // Dynamic priority: Firebase Remote Config > EXPO_PUBLIC_MUSIC_API_URL > SONG_API_BASE_URL > fallback
  try {
    // Lazy import to avoid circular dep at module load time
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getRemoteConfigMusicApiUrl } = require("./remoteConfig") as {
      getRemoteConfigMusicApiUrl: () => string;
    };
    const remoteUrl = getRemoteConfigMusicApiUrl().trim();
    const safeRemoteUrl = normalizeApiUrl(normalizeBaseUrl(remoteUrl));
    if (safeRemoteUrl) return safeRemoteUrl;
  } catch {
    // remoteConfig not yet initialized — fall through to env
  }
  return SONG_API_BASE_URL || "https://mavrixfy-song-api.vercel.app";
}

export function getApiUrl(): string {
  return getMusicApiUrl();
}

export function buildAppApiUrl(path: string): string {
  let baseUrl = APP_API_BASE_URL;
  if (__DEV__ && process.env.EXPO_PUBLIC_APP_API_URL) {
    const devApp = normalizeApiUrl(normalizeBaseUrl(process.env.EXPO_PUBLIC_APP_API_URL));
    if (devApp) baseUrl = devApp;
  } else {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { getRemoteConfigAppApiUrl } = require("./remoteConfig") as {
        getRemoteConfigAppApiUrl: () => string;
      };
      const remoteUrl = getRemoteConfigAppApiUrl().trim();
      const safeRemoteUrl = normalizeApiUrl(normalizeBaseUrl(remoteUrl));
      if (safeRemoteUrl) baseUrl = safeRemoteUrl;
    } catch {
      // Fall back to env
    }
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${baseUrl}${normalizedPath.startsWith("/api/") ? normalizedPath : `/api${normalizedPath}`}`;
}

const PRIVATE_HOST_TIMEOUT_MS = 750;
const DEAD_PRIVATE_HOST_TTL_MS = 120_000;
const deadPrivateHosts = new Map<string, number>();

function getOriginKey(value: string): string {
  try {
    return new URL(value).origin;
  } catch {
    return value;
  }
}

export async function fetchAppApi(path: string, init?: RequestInit): Promise<Response> {
  const primaryUrl = buildAppApiUrl(path);
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const apiPath = normalizedPath.startsWith("/api/") ? normalizedPath : `/api${normalizedPath}`;
  const fallbackUrl = `https://mavrixfy-song-api.vercel.app${apiPath}`;

  async function attempt(url: string, timeoutMs: number): Promise<Response> {
    if (init?.signal?.aborted) throw new Error("Request cancelled");
    const controller = new AbortController();
    const cancel = () => controller.abort();
    init?.signal?.addEventListener("abort", cancel, { once: true });
    const timeoutId = setTimeout(cancel, timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timeoutId);
      init?.signal?.removeEventListener("abort", cancel);
    }
  }

  const urls = primaryUrl === fallbackUrl ? [primaryUrl, primaryUrl] : [primaryUrl, fallbackUrl, primaryUrl];
  for (let index = 0; index < urls.length; index++) {
    if (init?.signal?.aborted) throw new Error("Request cancelled");
    const targetUrl = urls[index];
    const isPrivate = isPrivateDevelopmentApiUrl(targetUrl);
    const originKey = isPrivate ? getOriginKey(targetUrl) : "";
    if (isPrivate && primaryUrl !== fallbackUrl && Date.now() < (deadPrivateHosts.get(originKey) || 0)) {
      continue;
    }
    const timeoutMs = isPrivate && primaryUrl !== fallbackUrl
      ? PRIVATE_HOST_TIMEOUT_MS
      : index === urls.length - 1 ? 3000 : 3500;
    try {
      const response = await attempt(targetUrl, timeoutMs);
      if (response.ok || index === urls.length - 1) return response;
    } catch (error) {
      if (isPrivate && primaryUrl !== fallbackUrl && !init?.signal?.aborted) {
        deadPrivateHosts.set(originKey, Date.now() + DEAD_PRIVATE_HOST_TTL_MS);
      }
      if (init?.signal?.aborted || index === urls.length - 1) throw error;
    }
  }
  throw new Error("Request failed");
}

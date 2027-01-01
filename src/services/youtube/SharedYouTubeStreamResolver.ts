import { Platform as RuntimePlatform } from "react-native";
import { Constants } from "youtubei.js/react-native";
import { fetch as streamFetch } from "expo/fetch";
import { selectVideoFormats } from "./YouTubeVideoFormats";
import { youtubePoTokens } from "./YouTubePoToken";
import type { YouTubeStream, YouTubeVideoStream } from "./YouTubeMusic";
import { preparePlayer, request, safeError, youtube } from "./SharedYouTubeSession";

type StreamClient = "VISIONOS" | "ANDROID_VR" | "IOS" | "TV" | "MWEB" | "WEB";
type ExtractionStage = "input" | "session" | "attestation" | "player" | "format" | "decipher" | "media";
type ExtractionCode =
  | "INVALID_VIDEO_ID"
  | "LOGIN_REQUIRED"
  | "NO_DIRECT_AUDIO_URL"
  | "NETWORK_TIMEOUT"
  | "NETWORK_ERROR"
  | "MEDIA_FORBIDDEN"
  | "UNSUPPORTED_FORMAT"
  | "RATE_LIMITED"
  | "UNAVAILABLE";

export interface YouTubeExtractionDiagnostics {
  stage: ExtractionStage;
  code: ExtractionCode;
  client?: StreamClient;
  httpStatus?: number;
  attempts: string[];
  latencyMs?: number;
}

export class YouTubeExtractionError extends Error {
  retryExhausted = false;
  diagnostics?: YouTubeExtractionDiagnostics;
  constructor(
    readonly code: ExtractionCode,
    readonly stage: ExtractionStage,
    detail: string,
    readonly httpStatus?: number,
    diagnostics?: YouTubeExtractionDiagnostics
  ) {
    super(`${code}: ${safeError(detail)}`);
    this.name = "YouTubeExtractionError";
    this.diagnostics = diagnostics;
  }
}

function extractionError(error: unknown, stage: ExtractionStage): YouTubeExtractionError {
  if (error instanceof YouTubeExtractionError) return error;
  const upstream = error as { info?: { status?: string; reason?: string; error_type?: string } } | null;
  const detail = safeError(error);
  const status = upstream?.info?.status || upstream?.info?.error_type || "";
  const reason = upstream?.info?.reason || "";
  const text = `${status} ${reason} ${detail}`;
  const httpStatus = Number(/(?:HTTP|status code)\s+(\d{3})/i.exec(text)?.[1]) || undefined;
  const code: ExtractionCode = /LOGIN_REQUIRED|SIGN_IN_REQUIRED|confirm.*not a bot|login required/i.test(text)
    ? "LOGIN_REQUIRED"
    : httpStatus === 429
      ? "RATE_LIMITED"
      : /timed out|timeout|AbortError|ETIMEDOUT/i.test(text)
        ? "NETWORK_TIMEOUT"
        : stage === "media" && httpStatus === 403
          ? "MEDIA_FORBIDDEN"
          : /network request failed|failed to fetch|ECONNRESET/i.test(text)
            ? "NETWORK_ERROR"
            : /No compatible|non-AAC|non-MP4/i.test(text)
              ? "UNSUPPORTED_FORMAT"
              : "UNAVAILABLE";
  return new YouTubeExtractionError(code, stage, `${status} ${reason} ${detail}`.trim(), httpStatus);
}

function recoveryDelay(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(new Error("Mavrixfy request cancelled"));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, 350);
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) {
      signal.removeEventListener("abort", abort);
      abort();
    }
  });
}

const ALL_STREAM_CLIENTS: readonly StreamClient[] = ["VISIONOS", "ANDROID_VR", "IOS", "TV", "MWEB", "WEB"];
const CLIENT_COOLDOWN_STEPS_MS = [120_000, 300_000, 600_000, 900_000] as const;
const VERIFICATION_BACKOFF_STEPS_MS = [60_000, 120_000, 300_000, 600_000] as const;

interface ClientHealthState {
  consecutiveFailures: number;
  cooldownUntil: number;
  avgLatencyMs: number;
  lastSuccessAt: number;
  lastCode?: ExtractionCode;
}

const rejected = new Map<string, number>();
const successfulClients: { audio?: StreamClient; video?: StreamClient } = {};
const clientHealth = new Map<string, ClientHealthState>();
let verificationBlockedUntil = 0;
let verificationBlockedReason = "";
let verificationBackoffStep = 0;

function withJitter(baseMs: number): number {
  const factor = 0.85 + Math.random() * 0.3;
  return Math.round(baseMs * factor);
}

function getClientHealthKey(lane: "audio" | "video", client: StreamClient): string {
  return `${lane}:${client}`;
}

function getClientHealth(lane: "audio" | "video", client: StreamClient): ClientHealthState {
  const key = getClientHealthKey(lane, client);
  let state = clientHealth.get(key);
  if (!state) {
    state = { consecutiveFailures: 0, cooldownUntil: 0, avgLatencyMs: 0, lastSuccessAt: 0 };
    clientHealth.set(key, state);
  }
  return state;
}

function recordClientSuccess(lane: "audio" | "video", client: StreamClient, latencyMs: number): void {
  const state = getClientHealth(lane, client);
  state.consecutiveFailures = 0;
  state.cooldownUntil = 0;
  state.lastSuccessAt = Date.now();
  state.lastCode = undefined;
  state.avgLatencyMs = state.avgLatencyMs > 0 ? Math.round(state.avgLatencyMs * 0.7 + latencyMs * 0.3) : latencyMs;
  successfulClients[lane] = client;
  verificationBackoffStep = 0;
}

function recordClientFailure(lane: "audio" | "video", client: StreamClient, code: ExtractionCode): void {
  const state = getClientHealth(lane, client);
  state.consecutiveFailures += 1;
  state.lastCode = code;
  if (state.consecutiveFailures >= 2) {
    const stepIndex = Math.min(state.consecutiveFailures - 2, CLIENT_COOLDOWN_STEPS_MS.length - 1);
    state.cooldownUntil = Date.now() + CLIENT_COOLDOWN_STEPS_MS[stepIndex];
  }
}

function orderClientsByHealth(lane: "audio" | "video", now: number): { active: StreamClient[]; cooling: StreamClient[] } {
  const preferred = successfulClients[lane];
  const baseOrder = [...ALL_STREAM_CLIENTS];
  const healthy: StreamClient[] = [];
  const cooling: StreamClient[] = [];
  for (const client of baseOrder) {
    const state = clientHealth.get(getClientHealthKey(lane, client));
    if (state && now < state.cooldownUntil) cooling.push(client);
    else healthy.push(client);
  }
  healthy.sort((a, b) => {
    const aPreferred = Number(a === preferred);
    const bPreferred = Number(b === preferred);
    if (aPreferred !== bPreferred) return bPreferred - aPreferred;
    const ha = clientHealth.get(getClientHealthKey(lane, a));
    const hb = clientHealth.get(getClientHealthKey(lane, b));
    const aFails = ha?.consecutiveFailures ?? 0;
    const bFails = hb?.consecutiveFailures ?? 0;
    if (aFails !== bFails) return aFails - bFails;
    if (ha?.avgLatencyMs && hb?.avgLatencyMs) return ha.avgLatencyMs - hb.avgLatencyMs;
    return baseOrder.indexOf(a) - baseOrder.indexOf(b);
  });
  // If every client is cooling, probe only the single earliest-expiring client so
  // playback can recover automatically without hammering all dead profiles.
  if (healthy.length === 0 && cooling.length > 0) {
    cooling.sort((a, b) => {
      const ta = clientHealth.get(getClientHealthKey(lane, a))?.cooldownUntil ?? 0;
      const tb = clientHealth.get(getClientHealthKey(lane, b))?.cooldownUntil ?? 0;
      return ta - tb;
    });
    return { active: [cooling[0]], cooling: cooling.slice(1) };
  }
  return { active: healthy, cooling };
}

export function rejectYouTubeStreamProfile(id: string) {
  if (rejected.size >= 60) rejected.delete(rejected.keys().next().value!);
  rejected.set(id, Date.now());
  const colonIdx = id.lastIndexOf(":");
  if (colonIdx > 0) {
    const client = id.slice(colonIdx + 1) as StreamClient;
    if (ALL_STREAM_CLIENTS.includes(client)) recordClientFailure("audio", client, "MEDIA_FORBIDDEN");
  }
}

export function resetYouTubeVerification() {
  verificationBlockedUntil = 0;
  verificationBlockedReason = "";
  verificationBackoffStep = 0;
  clientHealth.clear();
}

function blockVerification(reason: string) {
  const baseMs = VERIFICATION_BACKOFF_STEPS_MS[Math.min(verificationBackoffStep, VERIFICATION_BACKOFF_STEPS_MS.length - 1)];
  verificationBlockedUntil = Date.now() + withJitter(baseMs);
  verificationBackoffStep = Math.min(verificationBackoffStep + 1, VERIFICATION_BACKOFF_STEPS_MS.length - 1);
  verificationBlockedReason = reason;
}

function checkVerificationCooldown() {
  if (Date.now() < verificationBlockedUntil) {
    throw new YouTubeExtractionError(
      "LOGIN_REQUIRED",
      "player",
      `SIGN_IN_REQUIRED: Upstream verification required. ${verificationBlockedReason} Try again later.`
    );
  }
}

export function resolveYouTubeMediaStream(videoId: string, quality: string, id: string, video = false) {
  return request(id, async (check, signal) => {
    if (!/^[\w-]{11}$/.test(videoId)) throw new YouTubeExtractionError("INVALID_VIDEO_ID", "input", "Invalid video ID");
    checkVerificationCooldown();
    const yt = await youtube().catch((error) => {
      throw extractionError(error, "session");
    });
    check();
    const startedAt = Date.now();
    const failures: string[] = [];
    const attempts: string[] = [];
    let lastFailure: YouTubeExtractionError | undefined;
    let lastClient: StreamClient | undefined;
    let recoveryUsed = false;
    const forbiddenRefreshUsed = new Set<StreamClient>();
    const lane = video ? "video" : "audio";

    const { active: clients, cooling } = orderClientsByHealth(lane, startedAt);
    for (const skipped of cooling) attempts.push(`${skipped}:COOLING`);

    for (let attempt = 0; attempt < clients.length; attempt++) {
      const client = clients[attempt];
      const clientStartedAt = Date.now();
      lastClient = client;
      check();
      checkVerificationCooldown();
      let stage: ExtractionStage = "player";
      try {
        const resolutionId = `${videoId}:${client}`;
        if (!video && Date.now() - (rejected.get(resolutionId) || 0) < 60000) throw new Error("Recently rejected audio profile");
        stage = "attestation";
        const poToken =
          client === "MWEB" ? await youtubePoTokens.mint(videoId, yt.session.context.client.visitorData || "") : undefined;
        check();
        if (client === "MWEB" && !poToken) {
          attempts.push(`${client}:NO_POT`);
          failures.push(`MWEB: Attestation unavailable (${youtubePoTokens.failureReason || "no native token host"})`);
          continue;
        }
        stage = "decipher";
        if (client === "WEB" || client === "MWEB") {
          await preparePlayer(yt);
          check();
        }
        stage = "player";
        const info = await yt.getBasicInfo(videoId, { client });
        check();
        const status = info.playability_status?.status || "UNKNOWN";
        if (status !== "OK") {
          const reason = info.playability_status?.reason || "Video unavailable";
          throw new Error(`${status}: ${reason}`);
        }
        if (info.basic_info?.id !== videoId) {
          throw new YouTubeExtractionError("UNAVAILABLE", stage, "Missing or mismatched video details");
        }
        stage = "format";
        const isAudioFormatCompatible = (format: { has_audio?: boolean; has_video?: boolean; mime_type: string }) => {
          if (!format.has_audio || format.has_video) return false;
          if (format.mime_type.startsWith("audio/mp4")) {
            return RuntimePlatform.OS !== "ios" || /\bmp4a\.40\.2\b/i.test(format.mime_type);
          }
          if ((RuntimePlatform.OS === "android" || RuntimePlatform.OS === "web") && format.mime_type.startsWith("audio/webm") && /opus/i.test(format.mime_type)) {
            return true;
          }
          return false;
        };
        const isCleanOriginalAudioTrack = (format: {
          is_dubbed?: boolean;
          is_auto_dubbed?: boolean;
          is_descriptive?: boolean;
          is_secondary?: boolean;
        }) => !format.is_dubbed && !format.is_auto_dubbed && !format.is_descriptive && !format.is_secondary;
        const filterPreferredAudioFormats = <
          T extends {
            mime_type: string;
            is_drc?: boolean;
            is_vb?: boolean;
            is_original?: boolean;
            is_dubbed?: boolean;
            is_auto_dubbed?: boolean;
            is_descriptive?: boolean;
            is_secondary?: boolean;
            audio_track?: { audio_is_default?: boolean };
          }
        >(
          list: T[]
        ) => {
          let pool = list;
          const nonDrc = pool.filter((format) => !format.is_drc && !format.is_vb);
          if (nonDrc.length) pool = nonDrc;
          const nonDubbed = pool.filter(isCleanOriginalAudioTrack);
          if (nonDubbed.length) pool = nonDubbed;
          if (pool.some((format) => Boolean(format.audio_track))) {
            const defaults = pool.filter((format) => format.is_original || format.audio_track?.audio_is_default === true);
            if (defaults.length) pool = defaults;
          }
          if (quality !== "low") {
            const nonHeAac = pool.filter((format) => !/\bmp4a\.40\.5\b/i.test(format.mime_type));
            if (nonHeAac.length) pool = nonHeAac;
          }
          return pool;
        };

        const compatibleFormats = [...(info.streaming_data?.adaptive_formats || []), ...(video ? info.streaming_data?.formats || [] : [])]
          .filter((format) =>
            video ? format.has_video && format.mime_type.startsWith("video/mp4") && /avc1/i.test(format.mime_type) : isAudioFormatCompatible(format)
          )
          .sort((a, b) => a.bitrate - b.bitrate);
        const rawFormats = compatibleFormats.filter((format) => format.url || format.signature_cipher || format.cipher);
        const formats = video ? rawFormats : filterPreferredAudioFormats(rawFormats);
        if (!formats.length) {
          throw new YouTubeExtractionError(
            !compatibleFormats.length && info.streaming_data?.adaptive_formats.some((format) => format.has_audio)
              ? "UNSUPPORTED_FORMAT"
              : "NO_DIRECT_AUDIO_URL",
            stage,
            video ? "No compatible H.264 video stream" : "No compatible audio stream"
          );
        }
        const standard = formats.filter((format) => format.bitrate <= 160000 || (format.itag === 251 && /opus/i.test(format.mime_type)));
        const candidates = video
          ? selectVideoFormats(formats, quality)
          : quality === "low"
            ? formats
            : quality === "medium"
              ? standard.length
                ? standard.reverse()
                : formats.reverse()
              : formats.reverse();
        const formatFailures: string[] = [];
        for (const candidate of candidates.slice(0, 2)) {
          try {
            stage = "format";
            const chosen = info.chooseFormat({ itag: candidate.itag, type: video ? "video" : "audio" });
            const chosenMismatchedAudio =
              !video &&
              chosen &&
              ((chosen.is_drc && !candidate.is_drc) ||
                (chosen.is_vb && !candidate.is_vb) ||
                (!isCleanOriginalAudioTrack(chosen) && isCleanOriginalAudioTrack(candidate)) ||
                (chosen.audio_track?.audio_is_default === false && candidate.audio_track?.audio_is_default === true));
            const format = chosenMismatchedAudio ? candidate : chosen || candidate;
            let url = format.url;
            if (!url) {
              stage = "decipher";
              await preparePlayer(yt);
              check();
              url = await format.decipher(yt.session.player);
            }
            if (!url) throw new YouTubeExtractionError("NO_DIRECT_AUDIO_URL", stage, "No usable URL after deciphering");
            const playbackUrl = new URL(url);
            check();
            if (playbackUrl.protocol !== "https:" || !playbackUrl.hostname.endsWith(".googlevideo.com")) {
              throw new Error("Invalid audio origin");
            }
            if (poToken && !playbackUrl.searchParams.has("pot")) {
              url += `${url.includes("?") ? "&" : "?"}pot=${encodeURIComponent(poToken)}`;
            }
            const headers = {
              ...Constants.STREAM_HEADERS,
              "User-Agent": client === "WEB" || client === "MWEB" ? "Mozilla/5.0" : Constants.CLIENTS[client].USER_AGENT,
            };
            const expiresAt = Number(playbackUrl.searchParams.get("expire")) * 1000;
            if (!Number.isFinite(expiresAt) || expiresAt <= Date.now() + 120000) throw new Error("Audio URL expires too soon");
            const controller = new AbortController();
            const abort = () => controller.abort();
            signal.addEventListener("abort", abort, { once: true });
            if (signal.aborted) abort();
            const timer = setTimeout(abort, 5000);
            try {
              stage = "media";
              // Native players send Range requests; YouTube's googlevideo CDN returns
              // HTTP 403 to full un-ranged GETs on ANDROID_VR/IOS while returning 206
              // audio/mp4 to ranged requests. Keep Range out of the returned headers.
              const response = await streamFetch(url, {
                headers: { ...headers, Range: "bytes=0-1023" },
                credentials: "omit",
                signal: controller.signal,
              });
              try {
                check();
                if (!response.ok) throw new Error(`Audio GET HTTP ${response.status}`);
                if (!(video ? /^video\/mp4(?:;|$)/i : /^audio\/(?:mp4|webm)(?:;|$)/i).test(response.headers.get("content-type") || "")) {
                  throw new Error(video ? "Video GET returned a non-MP4 response" : "Audio GET returned a non-AAC response");
                }
              } finally {
                await response.body?.cancel();
              }
            } finally {
              clearTimeout(timer);
              signal.removeEventListener("abort", abort);
              controller.abort();
            }
            const stream: YouTubeStream | YouTubeVideoStream = {
              videoId,
              url,
              headers,
              expiresAt,
              ...(video ? { height: format.height || 0 } : {}),
              bitrate: format.bitrate,
              mimeType: format.mime_type,
              codec: video ? "h264" : /opus/i.test(format.mime_type) ? "opus" : "aac",
              clientProfile: client,
              resolutionId,
              durationSeconds:
                Number.isFinite(format.approx_duration_ms) && format.approx_duration_ms > 0
                  ? format.approx_duration_ms / 1000
                  : undefined,
            };
            recordClientSuccess(lane, client, Date.now() - clientStartedAt);
            return stream;
          } catch (error) {
            check();
            const failure = extractionError(error, stage);
            if (["MEDIA_FORBIDDEN", "NETWORK_TIMEOUT", "NETWORK_ERROR", "LOGIN_REQUIRED", "RATE_LIMITED"].includes(failure.code)) {
              throw failure;
            }
            lastFailure = failure;
            formatFailures.push(safeError(failure));
          }
        }
        throw new YouTubeExtractionError(lastFailure?.code || "NO_DIRECT_AUDIO_URL", lastFailure?.stage || stage, formatFailures.join(", "));
      } catch (error) {
        check();
        const failure = extractionError(error, stage);
        attempts.push(`${client}:${failure.httpStatus ?? failure.code}`);
        failure.diagnostics = {
          stage: failure.stage,
          code: failure.code,
          client,
          httpStatus: failure.httpStatus,
          attempts: [...attempts],
          latencyMs: Date.now() - startedAt,
        };
        if (failure.code === "LOGIN_REQUIRED") {
          if (/confirm.*not a bot/i.test(failure.message)) blockVerification("Music service requires verification for this session.");
          throw failure;
        }
        if (failure.code === "RATE_LIMITED") {
          blockVerification("The music service is rate-limiting requests.");
          throw failure;
        }
        if (failure.code === "MEDIA_FORBIDDEN") {
          if (forbiddenRefreshUsed.has(client)) {
            recordClientFailure(lane, client, failure.code);
            lastFailure = failure;
            failures.push(`${client}: ${safeError(failure)}`);
            continue;
          }
          forbiddenRefreshUsed.add(client);
          await recoveryDelay(signal);
          check();
          attempt--;
          continue;
        }
        if (["NETWORK_TIMEOUT", "NETWORK_ERROR"].includes(failure.code)) {
          if (recoveryUsed) {
            failure.retryExhausted = true;
            throw failure;
          }
          recoveryUsed = true;
          await recoveryDelay(signal);
          check();
          attempt--;
          continue;
        }
        if (!/Recently rejected audio profile/i.test(failure.message)) {
          recordClientFailure(lane, client, failure.code);
        }
        lastFailure = failure;
        failures.push(`${client}: ${safeError(failure)}`);
      }
    }

    const finalFailure = new YouTubeExtractionError(
      lastFailure?.code || "UNAVAILABLE",
      lastFailure?.stage || "player",
      `${video ? "Video" : "Audio"} unavailable. ${failures.join("; ")}`,
      lastFailure?.httpStatus,
      {
        stage: lastFailure?.stage || "player",
        code: lastFailure?.code || "UNAVAILABLE",
        client: lastClient,
        httpStatus: lastFailure?.httpStatus,
        attempts: [...attempts],
        latencyMs: Date.now() - startedAt,
      }
    );
    if (lastFailure?.code === "MEDIA_FORBIDDEN") finalFailure.retryExhausted = true;
    throw finalFailure;
  });
}

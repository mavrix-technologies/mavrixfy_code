import type { AudioDiagnostics } from "./NativePlaybackPlayer";
import type { PlaybackQualityState } from "@/types/playbackTypes";

/** Never expose signed media URLs or infer quality from a catalog provider. */
export function audioSourceLabel(url?: string): string {
  if (!url) return "Unknown";
  if (/^(?:file|content):\/\/|^\//i.test(url)) return "Local file";
  try {
    const { hostname: host, protocol } = new URL(url);
    if (protocol !== "https:" && protocol !== "http:") return "Unknown";
    if (host === "googlevideo.com" || host.endsWith(".googlevideo.com")) return "YouTube";
    if (["saavncdn.com", "jiosaavncdn.com", "saavn.com"].some(domain => host === domain || host.endsWith(`.${domain}`))) return "JioSaavn";
    // Unrecognized hosts remain unknown; metadata alone cannot authenticate origin.
    return "Other / unverified";
  } catch { return "Unknown"; }
}

export function audioBitrateLabel(bitsPerSecond?: number): string {
  return typeof bitsPerSecond === "number" && Number.isFinite(bitsPerSecond) && bitsPerSecond > 0
    ? `${Math.round(bitsPerSecond / 1000)} kbps` : "Unknown";
}

export function audioCodecLabel(value?: string): string | undefined {
  const codec = value?.trim().toLowerCase().replace(/^audio\/(?:x-)?/, "");
  if (!codec) return undefined;
  if (codec === "mp4a-latm" || /^mp4a\.40\./.test(codec)) return "AAC";
  if (codec === "mpeg") return "MP3";
  if (codec === "raw") return "PCM";
  return codec.toUpperCase();
}

export interface ActiveAudioRendition {
  trackId: string;
  url: string;
  diagnostics?: AudioDiagnostics;
}

export const audioQualityNames = { auto: "Auto", low: "Low", medium: "Medium", high: "High", lossless: "Lossless" } as const;

export function describeActiveAudio(trackId: string | undefined, songUrl: string | undefined,
  quality: PlaybackQualityState, rendition: ActiveAudioRendition | null) {
  const active = rendition?.trackId === trackId ? rendition : null;
  const expectedUrl = active?.url ?? songUrl;
  const resolved = trackId && quality.trackId === trackId && quality.renditionUrl &&
    (!expectedUrl || quality.renditionUrl === expectedUrl)
    ? quality : undefined;
  const url = active?.url ?? resolved?.renditionUrl;
  const provider = audioSourceLabel(url);
  const native = active?.diagnostics;
  const nativeCodec = audioCodecLabel(native?.codec);
  const sourceCodec = audioCodecLabel(resolved?.codec);
  const playerBitrate = audioBitrateLabel(native?.bitrate);
  const sameCodec = !nativeCodec || !sourceCodec || nativeCodec === sourceCodec;
  const sourceBitrate = audioBitrateLabel(resolved && sameCodec ? resolved.actualBitrate * 1000 : undefined);
  const bitrate = playerBitrate !== "Unknown" ? playerBitrate : sourceBitrate;
  const source = provider === "Local file" && resolved?.qualityLabel.startsWith("Offline") ? "Offline download"
    : provider === "Other / unverified" ? "Media server" : provider;
  const host = provider === "Other / unverified" && url ? new URL(url).hostname : undefined;
  return { source, host, codec: nativeCodec ?? sourceCodec, bitrate, bitrateOrigin: playerBitrate !== "Unknown" ? "player" : bitrate !== "Unknown" ? "source" : undefined,
    sourceBitrate, playerBitrate, native, resolved };
}

export function downloadAudioLabel(item?: { audioBitrate?: number; audioCodec?: string }): string {
  const bitrate = audioBitrateLabel(item?.audioBitrate);
  const codec = item?.audioCodec?.trim().toUpperCase();
  return [bitrate === "Unknown" ? "Quality unknown" : bitrate, codec].filter(Boolean).join(" · ");
}

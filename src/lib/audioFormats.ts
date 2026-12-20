const extensionsByMime = {
  "audio/mp4": "m4a", "audio/x-m4a": "m4a", "video/mp4": "m4a",
  "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/aac": "aac", "audio/aacp": "aac",
  "audio/wav": "wav", "audio/x-wav": "wav", "audio/vnd.wave": "wav",
  "audio/flac": "flac", "audio/x-flac": "flac",
  "audio/webm": "webm", "audio/ogg": "ogg", "application/ogg": "ogg",
} as const;

export const AUDIO_FILE_EXTENSIONS = ["m4a", "mp4", "mp3", "aac", "wav", "flac", "webm", "ogg", "opus"] as const;
type AudioExtension = typeof AUDIO_FILE_EXTENSIONS[number];

export function audioFileExtension(url: string, contentType = ""): AudioExtension | undefined {
  const mime = contentType.split(";", 1)[0].trim().toLowerCase();
  const extension = url.split(/[?#]/, 1)[0].split(".").pop()?.toLowerCase();
  return extensionsByMime[mime as keyof typeof extensionsByMime] ??
    AUDIO_FILE_EXTENSIONS.find(candidate => candidate === extension);
}

export function isManifestOrDocument(url: string, contentType: string): boolean {
  return /\.(m3u8|mpd)(?:[?#]|$)/i.test(url) ||
    /^(text\/|application\/(?:[^;]*mpegurl|dash\+xml|json|xml)(?:;|$))|^audio\/[^;]*mpegurl(?:;|$)/i.test(contentType.trim());
}

/** Read sample properties from the mandatory native FLAC STREAMINFO block. */
export function readFlacStreamInfo(bytes: Uint8Array): FlacStreamInfo | null {
  if (bytes.length < 42 || bytes[0] !== 0x66 || bytes[1] !== 0x4c || bytes[2] !== 0x61 || bytes[3] !== 0x43 ||
    (bytes[4] & 0x7f) !== 0 || bytes[5] !== 0 || bytes[6] !== 0 || bytes[7] !== 34) return null;
  const sampleRate = (bytes[18] << 12) | (bytes[19] << 4) | (bytes[20] >> 4);
  const channelCount = ((bytes[20] >> 1) & 7) + 1;
  const bitDepth = (((bytes[20] & 1) << 4) | (bytes[21] >> 4)) + 1;
  return sampleRate > 0 && bitDepth >= 4 ? { sampleRate, channelCount, bitDepth } : null;
}

export interface FlacStreamInfo {
  sampleRate: number;
  channelCount: number;
  bitDepth: number;
}

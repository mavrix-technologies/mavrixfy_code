import type { Song } from "@/lib/musicData";
import { decodeHtmlEntities } from "@/utils/stringUtils";
import { toDurationSeconds } from "@/utils/timeFormatters";

export { decodeHtmlEntities };

export interface JioSaavnMatchVerdict {
  matched: boolean;
  reason: string;
  albumMatched: boolean;
  artistMatchCount: number;
  durationDiff: number;
  score: number;
}

const GENERIC_NON_ARTIST_LABELS = new Set([
  "unknown",
  "unknown artist",
  "youtube music",
  "mavrixfy music",
  "various artists",
  "t series",
  "t series apna punjab",
  "t series bhaktisagar",
  "zee music",
  "zee music company",
  "sony music",
  "sony music india",
  "sony music south",
  "tips",
  "tips official",
  "speed records",
  "yrf",
  "yrf music",
  "saregama",
  "saregama music",
  "eros now music",
  "shemaroo",
  "white hill music",
  "vyrl originals",
  "play dmf",
  "desi music factory",
  "dm desi melodies",
  "geet mp3",
  "jass records",
  "humble music",
  "junglee music",
  "aditya music",
  "lahari music",
  "panorama music",
  "single track studios",
]);

const VERSION_PATTERNS = [
  /\bremix(?:ed|es)?\b/, /\blive\b/, /\bacoustic\b/, /\bunplugged\b/,
  /\bcover\b/, /\bkaraoke\b/, /\binstrumental\b/, /\bmashup\b/,
  /\blo\s*fi\b/, /\bslowed\b/, /\bsped\s*up\b/, /\bremaster(?:ed)?\b/,
  /\bre\s*record(?:ed|ing)?\b/, /\bradio\s*edit\b/, /\bextended\b/,
];

const EXTRA_VERSION_PATTERNS = [
  /\b8d\b/, /\bnightcore\b/, /\breverb\b/, /\bdj\s*mix\b/, /\btribute\b/,
  /\btechno\b/, /\bambient\b/, /\bphonk\b/, /\bbass\s*boost(?:ed)?\b/, /\bmedley\b/,
  /\bencore\b/, /\breprise\b/, /\b(?:lofi|lo\s*fi)\s*flip\b/, /\bparty\s+mix\b/,
  /\bsad\s+version\b/, /\bslow\s+version\b/,
  /\bmale\s+version\b/, /\bfemale\s+version\b/, /\bduet\s+version\b/,
  /\b(?:telugu|tamil|hindi|malayalam|kannada|punjabi|bengali|marathi|gujarati|bhojpuri)\s+version\b/,
];

export function normalizeRecordingTitle(value: string): string {
  return decodeHtmlEntities(value)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/['"`’‘“”]/g, "")
    .replace(/\b(?:official\s+(?:music\s+)?(?:audio|video)|lyric(?:al|s)?\s+video|full\s+song)\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function stripChannelNoise(value: string): string {
  return value
    .replace(/\s*-\s*topic\s*$/i, "")
    .replace(/\bvevo\b/gi, "")
    .trim();
}

export function splitPerformers(value: string): string[] {
  return decodeHtmlEntities(value)
    .split(/,|&|\/|\u2022|\||\bfeat\.?\b|\bft\.?\b|\bfeaturing\b|\s+x\s+|\s+with\s+/i)
    .map((part) => normalizeRecordingTitle(stripChannelNoise(part)))
    .filter(Boolean);
}

export function recordingVersion(value: string): string {
  const title = decodeHtmlEntities(value).normalize("NFKC").toLowerCase().replace(/[-_]/g, " ");
  return VERSION_PATTERNS.map((pattern, index) => (pattern.test(title) ? index : -1)).filter((i) => i >= 0).join(",");
}

function extraVersion(value: string): string {
  const title = decodeHtmlEntities(value).normalize("NFKC").toLowerCase().replace(/[-_]/g, " ");
  return EXTRA_VERSION_PATTERNS.map((pattern, index) => (pattern.test(title) ? index : -1)).filter((i) => i >= 0).join(",");
}

export function extractTitleArtists(value: string): string[] {
  const decoded = decodeHtmlEntities(value);
  const out: string[] = [];
  for (const match of decoded.matchAll(/[\[(]\s*(?:feat\.?|ft\.?|featuring)\s+([^\])]+)[\])]/gi)) {
    if (match[1]) out.push(...splitPerformers(match[1]));
  }
  const trailing = decoded.match(/\b(?:feat\.?|ft\.?|featuring)\s+([^(\[]+)$/i);
  if (trailing?.[1]) out.push(...splitPerformers(trailing[1]));
  return out;
}

export function extractPerformers(artist: string, title = ""): string[] {
  return [...new Set([...splitPerformers(artist), ...extractTitleArtists(title)])]
    .filter((name) => !GENERIC_NON_ARTIST_LABELS.has(name));
}

export function stripOfficialTitleNoise(value: string, albumHint?: string): string {
  let cleaned = decodeHtmlEntities(value)
    .normalize("NFKC")
    .replace(/\|.*$/g, " ")
    .replace(
      /[\[(]\s*(?:(?:from|movie|film|series|show|album|ost)\s*:?\s*[^)\]]*|original\s+motion\s+picture[^)\]]*|soundtrack[^)\]]*|feat\.?\b[^)\]]*|ft\.?\b[^)\]]*|featuring\b[^)\]]*|official\b[^)\]]*|lyric(?:al|s)?\b[^)\]]*|full\s+(?:song|video|audio)\b[^)\]]*|video\s+song\b[^)\]]*|audio\b[^)\]]*|4k\b|hd\b|hindi\b|punjabi\b|tamil\b|telugu\b|malayalam\b|kannada\b|bengali\b|marathi\b)[\])]/gi,
      " "
    )
    .replace(
      /\b(?:official\s+(?:music\s+)?(?:audio|video)|lyric(?:al|s)?\s+(?:video|song)|full\s+(?:song|video|audio)|video\s+song|title\s+(?:song|track))\b/gi,
      " "
    )
    .replace(/\s+(?:feat\.?|ft\.?|featuring)\s+.+$/i, " ")
    .replace(/\s*-\s*youtube\s+music\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();

  if (albumHint) {
    const cleanAlbum = normalizeRecordingTitle(albumHint);
    if (cleanAlbum.length >= 3) {
      cleaned = cleaned
        .replace(/[\[(]([^)\]]+)[\])]/g, (full, inner) =>
          normalizeRecordingTitle(String(inner)) === cleanAlbum ? " " : full
        )
        .replace(/\s+/g, " ")
        .trim();
    }
  }
  return cleaned;
}

export function extractCoreTitle(title: string, artist: string, albumHint?: string): string {
  const cleaned = stripOfficialTitleNoise(title, albumHint);
  const splitMatch = cleaned.match(/^(.+?)\s+(?:[-–—]|:)\s+(.+)$/);
  if (splitMatch) {
    const knownArtists = new Set([...splitPerformers(artist), ...extractTitleArtists(title)]);
    if (splitPerformers(splitMatch[2]).some((token) => knownArtists.has(token))) {
      return normalizeRecordingTitle(splitMatch[1]);
    }
    if (splitPerformers(splitMatch[1]).some((token) => knownArtists.has(token))) {
      return normalizeRecordingTitle(splitMatch[2]);
    }
  }
  const normalized = normalizeRecordingTitle(cleaned);
  if (normalized) return normalized;
  if (/\btitle\s+(?:song|track)\b/i.test(decodeHtmlEntities(title))) {
    const fallbackAlbum = extractAlbumHint(title, albumHint);
    if (fallbackAlbum) return fallbackAlbum;
  }
  return "";
}

export function extractAlbumHint(title: string, explicitAlbum?: string): string {
  const decoded = decodeHtmlEntities(title).normalize("NFKC");
  const fromMatch = decoded.match(/[\[(]\s*(?:from|movie|film|series|show|album|ost)\s*:?\s*["'“‘]?([^"'”’)\]]+)["'”’]?\s*[\])]/i);
  if (fromMatch?.[1]) return normalizeRecordingTitle(fromMatch[1]);
  const barParts = decoded.split(/\s*\|\s*/).map((part) => part.trim()).filter(Boolean);
  if (barParts.length >= 2) {
    const second = normalizeRecordingTitle(barParts[1]);
    if (
      second.length >= 3 &&
      second.length <= 40 &&
      !/\b(?:official|video|audio|song|lyric|full|hd|4k|t series|zee music|sony music|saregama|tips|yrf)\b/i.test(second)
    ) {
      return second;
    }
  }
  return explicitAlbum ? normalizeRecordingTitle(explicitAlbum) : "";
}

export function albumsCompatible(expectedAlbum: string, candidateAlbum: string): boolean {
  if (!expectedAlbum || !candidateAlbum) return false;
  if (expectedAlbum === candidateAlbum) return true;
  if (expectedAlbum.length >= 3 && candidateAlbum.includes(expectedAlbum)) return true;
  if (candidateAlbum.length >= 3 && expectedAlbum.includes(candidateAlbum)) return true;
  return false;
}

function countExactPerformerMatches(expected: string[], actual: string[]): number {
  if (expected.length === 0 || actual.length === 0) return 0;
  const actualExact = new Set(actual);
  const actualCompact = new Set(actual.map((name) => name.replace(/\s+/g, "")));
  const matched = new Set<string>();
  for (const name of expected) {
    const compact = name.replace(/\s+/g, "");
    if (actualExact.has(name) || actualCompact.has(compact)) {
      matched.add(compact);
    }
  }
  return matched.size;
}

/** Strict exact recording match (title + version + <=5s duration + artist overlap). */
export function matchesJioSaavnRecording(song: Song, candidate: Song): boolean {
  if (recordingVersion(song.title) !== recordingVersion(candidate.title)) return false;
  const duration = toDurationSeconds(song.duration);
  const other = toDurationSeconds(candidate.duration);
  const title = normalizeRecordingTitle(song.title);
  const performers = splitPerformers(song.artist).filter(
    (name) => !/^(unknown(?: artist)?|youtube music|various artists)$/.test(name)
  );
  const performerNames = new Set(performers);
  return Boolean(
    title &&
      title === normalizeRecordingTitle(candidate.title) &&
      duration > 0 &&
      other > 0 &&
      Math.abs(duration - other) <= Math.min(5, Math.max(2, duration * 0.01)) &&
      performers.length &&
      splitPerformers(candidate.artist).some((name) => performerNames.has(name))
  );
}

/**
 * Single authoritative verifier for matching a YouTube track (from Playlist,
 * Quick Picks, Home, or Search) against an official JioSaavn track.
 */
export function verifyJioSaavnCandidate(
  song: Song,
  candidate: Song,
  bitrate = 0,
  playCount = 0
): JioSaavnMatchVerdict {
  const reject = (reason: string): JioSaavnMatchVerdict => ({
    matched: false,
    reason,
    albumMatched: false,
    artistMatchCount: 0,
    durationDiff: Number.POSITIVE_INFINITY,
    score: -1,
  });

  if (recordingVersion(song.title) !== recordingVersion(candidate.title)) {
    return reject("version_mismatch");
  }
  if (extraVersion(song.title) !== extraVersion(candidate.title)) {
    return reject("extra_version_mismatch");
  }
  if (candidate.album) {
    const albumForVersionCheck = candidate.album.replace(
      /\b(?:extended|deluxe|special)\s+(?:album|edition|version)\b/gi,
      " "
    );
    const songVersionTags = `${recordingVersion(song.title)},${recordingVersion(song.album || "")}`;
    const candAlbumTags = recordingVersion(albumForVersionCheck);
    if (candAlbumTags && !songVersionTags.includes(candAlbumTags)) {
      return reject("album_version_mismatch");
    }
  }

  const albumHint = extractAlbumHint(song.title, song.album);
  const candAlbum = normalizeRecordingTitle(candidate.album || "");
  const albumMatched = Boolean(albumHint && candAlbum && albumsCompatible(albumHint, candAlbum));
  const explicitFromMatch = /[\[(]\s*(?:from|movie|film|series|show|album|ost)\b/i.test(decodeHtmlEntities(song.title));
  if (explicitFromMatch && albumHint && candAlbum && !albumMatched) {
    return reject(`album_mismatch(expected=${albumHint},got=${candAlbum})`);
  }

  const effectiveAlbumHint = candidate.album || song.album;
  const songCore = extractCoreTitle(song.title, song.artist, effectiveAlbumHint);
  const candCore = extractCoreTitle(candidate.title, candidate.artist, effectiveAlbumHint);
  const songExact = normalizeRecordingTitle(song.title);
  const candExact = normalizeRecordingTitle(candidate.title);
  if (!songCore || !candCore || (songExact !== candExact && songCore !== candCore)) {
    return reject(`title_mismatch(expected=${songCore},got=${candCore})`);
  }

  const songDur = toDurationSeconds(song.duration);
  const candDur = toDurationSeconds(candidate.duration);
  if (candDur <= 0 || (candDur < 45 && !(songDur > 0 && songDur < 45))) {
    return reject(`short_dur(${candDur})`);
  }
  if (songDur <= 0 && candDur < 120) {
    return reject(`unmeasured_short_dur(${candDur})`);
  }

  const songPerformers = extractPerformers(song.artist, song.title);
  const candPerformers = extractPerformers(candidate.artist, candidate.title);
  const artistMatchCount = songPerformers.length > 0 ? countExactPerformerMatches(songPerformers, candPerformers) : 0;
  const durationDiff = songDur > 0 ? Math.abs(songDur - candDur) : 0;

  if (songDur > 0) {
    // Allow full MV-vs-studio duration differences when title + movie/album + exact artist ALL match.
    const verifiedAlbumAndArtist = albumMatched && artistMatchCount > 0 && candDur >= 90;
    const maxDiff = verifiedAlbumAndArtist
      ? Math.max(songDur, candDur)
      : albumMatched
        ? Math.max(20, Math.min(60, Math.round(songDur * 0.25)))
        : Math.max(8, Math.min(18, Math.round(songDur * 0.08)));
    if (durationDiff > maxDiff) {
      return reject(`duration_diff(${songDur}s vs ${candDur}s, max=${maxDiff}s)`);
    }
  }

  if (songPerformers.length > 0) {
    if (artistMatchCount === 0) {
      return reject(`artist_mismatch(expected=${songPerformers.join(",")},got=${candPerformers.join(",")})`);
    }
    if (!albumMatched && artistMatchCount === 1 && songDur > 0 && durationDiff > 10) {
      return reject(`single_artist_dur_diff(${songDur}s vs ${candDur}s)`);
    }
  } else if (!(albumMatched && songCore.length >= 3 && (songDur <= 0 || candDur >= 90))) {
    return reject("label_upload_no_album");
  }

  let score = Math.min(Math.max(bitrate, 0), 320) / 4;
  score += songExact === candExact ? 120 : 90;
  if (matchesJioSaavnRecording(song, candidate)) score += 90;
  if (albumMatched) score += 140;
  score += artistMatchCount * 45;
  if (playCount > 0) score += Math.min(40, Math.log10(playCount + 1) * 5);
  if (songDur > 0 && candDur > 0) score += Math.max(0, 45 - durationDiff * 3);

  return {
    matched: true,
    reason: songPerformers.length > 0
      ? `ok(artists=${artistMatchCount},albumMatched=${albumMatched})`
      : "ok(label_upload_album_verified)",
    albumMatched,
    artistMatchCount,
    durationDiff,
    score,
  };
}

export function buildJioSaavnSearchQueries(song: Song): string[] {
  const albumHint = extractAlbumHint(song.title, song.album);
  const coreTitle = extractCoreTitle(song.title, song.artist, song.album);
  if (!coreTitle) return [];
  const isTitleTrack = /\btitle\s+(?:song|track)\b/i.test(decodeHtmlEntities(song.title));
  const focusedArtists = extractPerformers(song.artist, song.title).slice(0, 2).join(" ");
  const hasUsableAlbum = albumHint && albumHint.length >= 3 && !/^\d+$/.test(albumHint) && albumHint !== coreTitle;
  return [
    ...(isTitleTrack ? [`${coreTitle} title track`.trim()] : []),
    ...(hasUsableAlbum ? [`${coreTitle} ${albumHint}`.trim()] : []),
    ...(focusedArtists ? [`${coreTitle} ${focusedArtists}`.trim()] : []),
    coreTitle,
  ].filter((q, idx, arr) => q && arr.indexOf(q) === idx);
}

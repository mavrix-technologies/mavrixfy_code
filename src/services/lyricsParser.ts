import { unescapeHtml } from "@/utils/stringUtils";

export interface LyricWord {
  text: string;
  start: number; // in seconds
  end: number;   // in seconds
  joinedWithPrev?: boolean;
}

export interface LyricLine {
  id?: string;
  time: number; // in seconds
  text: string;
  words?: LyricWord[];
  isBreak?: boolean;
  duration?: number;
  align?: "left" | "right" | "center";
}

/**
 * Romanized Hindi/Punjabi/Urdu and English share Latin letters. Do not
 * substitute another script or invent a translation when it is unavailable.
 */
export function hasRomanizedLyrics(lines: readonly LyricLine[]): boolean {
  const text = lines.filter((line) => !line.isBreak).map((line) => line.text).join(" ");
  const letters = text.match(/\p{L}/gu);
  return Boolean(letters?.length && letters.every((letter) => /\p{Script=Latin}/u.test(letter)));
}

/** Clean track title by removing movie tags, soundtracks, feat., and audio/video labels. */
export function sanitizeTrackTitle(title: string): string {
  if (!title) return "";
  return title
    .replace(/\s*\([^)]*(?:from|soundtrack|movie|film|ost)[^)]*\)/gi, "")
    .replace(/\s*\[[^\]]*(?:from|soundtrack|movie|film|ost)[^\]]*\]/gi, "")
    .replace(/\s*-\s*(?:from|soundtrack|movie|film).*$/gi, "")
    .replace(/\s*\((?:official\s+)?(?:video|audio|lyric|lyrics|lyrical|full\s+song|remix|slowed|reverb|acoustic|live|original|hd|4k)[^)]*\)/gi, "")
    .replace(/\s*\[(?:official\s+)?(?:video|audio|lyric|lyrics|lyrical|full\s+song|remix|slowed|reverb|acoustic|live|original|hd|4k)[^\]]*\]/gi, "")
    .replace(/\s*\((?:feat|ft|with)\.?\s+[^)]+\)/gi, "")
    .replace(/\s*\[(?:feat|ft|with)\.?\s+[^\]]+\]/gi, "")
    .replace(/\s*-\s*remix.*$/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Extract core title before any subtitle dash (e.g. "Hukum - Alappara Theme" -> "Hukum"). */
export function getCoreTrackTitle(title: string): string {
  const cleaned = sanitizeTrackTitle(title);
  const parts = cleaned.split(/\s*-\s*/);
  return (parts[0] || "").trim();
}

/** Clean artist string by taking the primary artist before delimiters. */
export function sanitizeArtistName(artist: string): string {
  if (!artist) return "";
  return artist
    .split(/[,&/|]/)[0]
    .replace(/\bfeat\b.*$/gi, "")
    .replace(/\bft\b.*$/gi, "")
    .trim();
}

/** Parse standard timestamped LRC: `[mm:ss.xx] Lyric text` (with optional enhanced `<mm:ss.xx>` word tags). */
export function parseLrc(lrcContent: string): LyricLine[] {
  if (!lrcContent || typeof lrcContent !== "string") return [];

  const rawLines = lrcContent.split(/\r?\n/);
  const timeRegex = /\[(\d{1,2}):(\d{1,2}(?:\.\d{1,3})?)\]/g;
  const wordTagRegex = /<(\d{1,2}):(\d{1,2}(?:\.\d{1,3})?)>/g;

  const offset = Number(/\[offset:\s*([+-]?\d+)\]/i.exec(lrcContent)?.[1] || 0) / 1000;
  const rawParsed: { time: number; text: string; words?: LyricWord[] }[] = [];

  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (/^\[(ti|ar|al|by|offset|length|re|ve):/i.test(trimmed)) continue;

    const matches = Array.from(trimmed.matchAll(timeRegex));
    if (matches.length === 0) continue;

    const cleanText = trimmed.replace(timeRegex, "").replace(wordTagRegex, "").trim();
    const enhanced = Array.from(trimmed.replace(timeRegex, "").matchAll(/<(\d{1,2}):(\d{1,2}(?:\.\d{1,3})?)>([^<]*)/g));
    const firstLineTime = Number(matches[0][1]) * 60 + Number(matches[0][2]);

    for (const match of matches) {
      const min = parseInt(match[1], 10);
      const sec = parseFloat(match[2]);
      if (isNaN(min) || isNaN(sec)) continue;
      const lineTime = min * 60 + sec;
      const shift = lineTime - firstLineTime + offset;
      const words = enhanced.flatMap((part, index) => {
        const text = unescapeHtml(part[3]).trim();
        if (!text) return [];
        const start = Number(part[1]) * 60 + Number(part[2]) + shift;
        const next = enhanced[index + 1];
        const end = next ? Number(next[1]) * 60 + Number(next[2]) + shift : start;
        return [
          {
            text,
            start: Math.max(0, start),
            end: Math.max(0, end),
            joinedWithPrev: index > 0 && !/\s$/.test(enhanced[index - 1][3]) && !/^\s/.test(part[3]),
          },
        ];
      });
      rawParsed.push({
        time: Math.max(0, lineTime + offset),
        text: cleanText,
        words: words.length ? words : undefined,
      });
    }
  }

  rawParsed.sort((a, b) => a.time - b.time);

  const lines: LyricLine[] = [];
  if (rawParsed.length > 0 && rawParsed[0].time > 5.0) {
    lines.push({
      id: `break_intro_${Math.round(rawParsed[0].time)}`,
      time: 0,
      text: "♪",
      isBreak: true,
      duration: rawParsed[0].time,
    });
  }

  for (let i = 0; i < rawParsed.length; i++) {
    const curr = rawParsed[i];
    if (!curr.text && lines[lines.length - 1]?.text === "") continue;

    const next = rawParsed[i + 1];
    const words = curr.words?.map((word) => ({
      ...word,
      end: word.end > word.start ? word.end : next && next.time > word.start ? next.time : word.start + 0.04,
    }));
    lines.push({
      id: `lrc_${curr.time}_${i}`,
      time: curr.time,
      text: curr.text,
      words,
      duration: words?.length ? Math.max(...words.map((word) => word.end)) - curr.time : undefined,
    });

    if (next && curr.text) {
      const gap = next.time - curr.time;
      if (gap > 7.0) {
        const breakStart = curr.time + 2.0;
        const breakDur = next.time - breakStart;
        if (breakDur >= 4.0) {
          lines.push({
            id: `break_${Math.round(breakStart)}_${i}`,
            time: breakStart,
            text: "♪",
            isBreak: true,
            duration: breakDur,
          });
        }
      }
    }
  }

  return lines;
}

/** Parse plain text lyrics into structured lines. */
export function parsePlainText(plain: string): LyricLine[] {
  if (!plain || typeof plain !== "string") return [];
  const rawLines = plain.split(/\r?\n/);
  const result: LyricLine[] = [];
  let validIndex = 0;

  for (const raw of rawLines) {
    const text = raw.trim();
    if (text.length > 0) {
      result.push({
        id: `plain_${validIndex * 4}_${validIndex}`,
        time: validIndex * 4,
        text,
      });
      validIndex++;
    }
  }
  return result;
}

/** Parse a time string from TTML: `"mm:ss.mmm"`, `"ss.mmm"`, `"ss.mmms"`, `"NNNms"`. */
function parseTtmlTimeSec(val: string | null | undefined): number {
  if (!val) return 0;
  const s = String(val).trim();
  if (s.endsWith("ms")) return (parseFloat(s) || 0) / 1000;
  if (s.endsWith("s") && !s.includes(":")) return parseFloat(s) || 0;
  const parts = s.split(":");
  if (parts.length === 1) return parseFloat(parts[0]) || 0;
  if (parts.length === 2) return (parseFloat(parts[0]) || 0) * 60 + (parseFloat(parts[1]) || 0);
  if (parts.length === 3) {
    return (parseFloat(parts[0]) || 0) * 3600 + (parseFloat(parts[1]) || 0) * 60 + (parseFloat(parts[2]) || 0);
  }
  return parseFloat(s) || 0;
}

/** Parse Apple-Music TTML into `LyricLine[]` with per-word timings (DOM-free regex walker). */
export function parseTtml(ttml: string): LyricLine[] {
  if (!ttml || typeof ttml !== "string" || !ttml.includes("<p")) return [];

  const pRegex = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  function getAttr(tagAttrs: string, name: string): string | null {
    const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(tagAttrs);
    return m ? m[1] : null;
  }

  const originalLines: LyricLine[] = [];
  const romanizedLines: LyricLine[] = [];
  let pMatch: RegExpExecArray | null;

  pRegex.lastIndex = 0;
  while ((pMatch = pRegex.exec(ttml)) !== null) {
    const pAttrs = pMatch[1];
    const pContent = pMatch[2];

    const role = getAttr(pAttrs, "ttm:role") || getAttr(pAttrs, "role") || "";
    if (role === "x-translation" || role === "x-bg") continue;
    const paragraphIsRomanized = role === "x-roman";

    const beginAttr = getAttr(pAttrs, "begin");
    const endAttr = getAttr(pAttrs, "end");
    const pBegin = parseTtmlTimeSec(beginAttr);
    const pEnd = endAttr ? parseTtmlTimeSec(endAttr) : pBegin;

    const originalWords: LyricWord[] = [];
    const romanizedWords: LyricWord[] = [];
    const textLayers = { original: "", roman: "" };
    type SpanState = { start: number; end: number; timed: boolean; roman: boolean; skip: boolean };
    const stack: SpanState[] = [{ start: pBegin, end: pEnd, timed: false, roman: paragraphIsRomanized, skip: false }];
    const chunks = pContent.match(/<[^>]*>|[^<]+/g) || [];
    for (const chunk of chunks) {
      if (/^<\/span\s*>/i.test(chunk)) {
        if (stack.length > 1) stack.pop();
        continue;
      }
      const parent = stack[stack.length - 1];
      if (/^<span\b/i.test(chunk)) {
        const attrs = chunk.replace(/^<span\b|\/?\s*>$/gi, "");
        const spanRole = getAttr(attrs, "ttm:role") || getAttr(attrs, "role") || "";
        const begin = getAttr(attrs, "begin");
        const end = getAttr(attrs, "end");
        const dur = getAttr(attrs, "dur");
        const start = begin ? parseTtmlTimeSec(begin) : parent.start;
        if (!/\/\s*>$/.test(chunk)) {
          stack.push({
            start,
            end: end ? parseTtmlTimeSec(end) : dur ? start + parseTtmlTimeSec(dur) : parent.end,
            timed: parent.timed || Boolean(begin && (end || dur)),
            roman: parent.roman || spanRole === "x-roman",
            skip: parent.skip || spanRole === "x-translation" || spanRole === "x-bg",
          });
        }
        continue;
      }
      if (chunk.startsWith("<") || parent.skip) continue;
      const decoded = chunk
        .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)));
      const layer = parent.roman ? "roman" : "original";
      const target = parent.roman ? romanizedWords : originalWords;
      const text = unescapeHtml(decoded);
      if (text && parent.timed && parent.end > parent.start) {
        target.push({
          text,
          start: parent.start,
          end: parent.end,
          joinedWithPrev: target.length > 0 && !/\s$/.test(textLayers[layer]) && !/^\s|^&nbsp;/.test(decoded),
        });
      }
      textLayers[layer] += decoded;
    }
    const paragraphText = unescapeHtml(textLayers.original);
    const romanizedText = unescapeHtml(textLayers.roman);
    const agent = getAttr(pAttrs, "ttm:agent")?.toLowerCase();
    const align = agent === "v2" || agent === "voice2" ? "right" : agent === "v1000" || agent === "chorus" || agent === "all" ? "center" : "left";
    const inferredEnd = Math.max(pEnd, ...originalWords.map((w) => w.end), ...romanizedWords.map((w) => w.end));
    const originalBegin = originalWords.length ? Math.min(beginAttr ? pBegin : Infinity, ...originalWords.map((w) => w.start)) : pBegin;
    const romanizedBegin = romanizedWords.length ? Math.min(beginAttr ? pBegin : Infinity, ...romanizedWords.map((w) => w.start)) : pBegin;

    if (paragraphText) {
      originalLines.push({
        id: `ttml_${Math.round(pBegin * 1000)}_${originalLines.length}`,
        time: originalBegin,
        duration: Math.max(0, inferredEnd - originalBegin),
        align,
        text: paragraphText,
        words: originalWords.length ? originalWords : undefined,
      });
    }
    if (romanizedText || (paragraphIsRomanized && paragraphText)) {
      romanizedLines.push({
        id: `ttml_roman_${Math.round(pBegin * 1000)}_${romanizedLines.length}`,
        time: romanizedBegin,
        duration: Math.max(0, inferredEnd - romanizedBegin),
        align,
        text: romanizedText || paragraphText,
        words:
          romanizedWords.length > 1 || (romanizedWords.length === 1 && !/\s/.test(romanizedWords[0].text.trim()))
            ? romanizedWords
            : undefined,
      });
    }
  }

  const rawLines =
    romanizedLines.length >= originalLines.length && hasRomanizedLyrics(romanizedLines) ? romanizedLines : originalLines;
  rawLines.sort((a, b) => a.time - b.time);
  if (rawLines.length === 0) return [];

  const lines: LyricLine[] = [];
  if (rawLines[0].time >= 5.0) {
    lines.push({
      id: "ttml_break_intro",
      time: 0,
      text: "♪",
      isBreak: true,
      duration: rawLines[0].time,
    });
  }

  for (let i = 0; i < rawLines.length; i++) {
    const curr = rawLines[i];
    lines.push(curr);
    if (i < rawLines.length - 1) {
      const next = rawLines[i + 1];
      const gap = next.time - (curr.time + (curr.duration || 0));
      if (gap >= 5.0 && curr.duration) {
        const breakStart = curr.time + curr.duration;
        const breakDur = next.time - breakStart;
        if (breakDur >= 4.0) {
          lines.push({
            id: `ttml_break_${Math.round(breakStart)}`,
            time: breakStart,
            text: "♪",
            isBreak: true,
            duration: breakDur,
          });
        }
      }
    }
  }

  return lines;
}

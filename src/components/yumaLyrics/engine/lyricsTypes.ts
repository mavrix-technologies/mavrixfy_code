/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

export type LyricsTimingMode = "word" | "line" | "none";

export interface LyricSpanSegment {
  text: string;
  startSec: number;
  endSec: number;
  /** True when directly attached to the preceding syllable with no space (e.g. "Ano" + "ther"). */
  joinedWithPrev: boolean;
}

export interface LyricWordGroup {
  segments: readonly LyricSpanSegment[];
}

export type LyricLineAlign = "left" | "right" | "center";

export interface ParsedLyricLine {
  timeSec: number;
  endSec: number;
  text: string;
  timingMode: "word" | "line";
  align: LyricLineAlign;
  wordGroups: readonly LyricWordGroup[];
}

export interface ParsedTtmlLyrics {
  timingMode: LyricsTimingMode;
  lines: readonly ParsedLyricLine[];
}


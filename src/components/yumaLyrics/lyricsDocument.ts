import type { LyricsResult } from '@/services/lyricsService';
import type { ParsedTtmlLyrics, LyricWordGroup } from './engine/lyricsTypes';

export function toYumaDocument(result: LyricsResult): ParsedTtmlLyrics {
  const source = result.lines.filter(line => !line.isBreak);
  const lines = source.map((line, index) => {
    const words = line.words?.filter(word => Number.isFinite(word.start) && word.end > word.start) || [];
    const wordGroups: LyricWordGroup[] = [];
    for (const word of words) {
      const segment = { text: word.text.trim(), startSec: word.start, endSec: word.end, joinedWithPrev: Boolean(word.joinedWithPrev) };
      const previous = wordGroups[wordGroups.length - 1];
      if (segment.joinedWithPrev && previous) {
        wordGroups[wordGroups.length - 1] = { segments: [...previous.segments, segment] };
      } else {
        wordGroups.push({ segments: [segment] });
      }
    }
    const nextStart = source[index + 1]?.time;
    const endSec = line.duration && line.duration > 0 ? line.time + line.duration
      : words.length ? Math.max(...words.map(word => word.end))
      : nextStart ?? line.time + 3;
    return {
      timeSec: line.time, endSec: Math.max(line.time + 0.04, endSec), text: line.text,
      timingMode: words.length ? 'word' as const : 'line' as const,
      align: line.align || 'left' as const, wordGroups,
    };
  });
  return { timingMode: !result.synced ? 'none' : lines.some(line => line.timingMode === 'word') ? 'word' : 'line', lines };
}

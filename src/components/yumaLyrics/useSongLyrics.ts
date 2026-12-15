import { useEffect, useMemo, useState } from 'react';
import type { Song } from '@/lib/musicData';
import { getSongLyrics, type LyricsResult } from '@/services/lyricsService';

/** Request identity keeps outgoing-track lyrics out of a new song's first frame. */
export function useSongLyrics(song: Song | null, enabled = true) {
  const { id, title, artist, album, duration } = song || {};
  const request = useMemo(() => title ? { id, title, artist, album, duration } : null, [id, title, artist, album, duration]);
  const [result, setResult] = useState<{ request: NonNullable<typeof request>; lyrics: LyricsResult } | null>(null);
  useEffect(() => {
    if (!enabled || !request) return;
    let active = true;
    getSongLyrics(request).then(lyrics => { if (active) setResult({ request, lyrics }); },
      () => { if (active) setResult({ request, lyrics: { synced: false, lines: [], provider: 'none' } }); });
    return () => { active = false; };
  }, [enabled, request]);
  return { lyricsData: result?.request === request ? result.lyrics : null,
    loading: Boolean(enabled && request && result?.request !== request) };
}

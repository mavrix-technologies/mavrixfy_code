import { createElement, memo, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { YumaLyricsSurfaceProps } from './YumaLyricsSurface';
import { YUMA_LYRICS_HTML } from './renderer.generated';

export type { YumaLyricsSurfaceProps } from './YumaLyricsSurface';
export const YumaLyricsSurface = memo(function YumaLyricsSurface(props: YumaLyricsSurfaceProps) {
  const iframe = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const sentDocument = useRef<YumaLyricsSurfaceProps['document'] | null>(null);
  const latest = useRef(props);
  useLayoutEffect(() => { latest.current = props; }, [props]);
  const send = useCallback((full = false) => {
    if (!ready.current) return;
    const p = latest.current;
    const frame = { sessionKey: p.sessionKey, currentTimeSec: p.currentPositionSeconds,
      isPlaying: p.isPlaying, compact: p.compact, accentColor: p.accentColor,
      ...(full || sentDocument.current !== p.document ? { document: p.document } : {}) };
    sentDocument.current = p.document;
    iframe.current?.contentWindow?.postMessage({ type: 'frame', frame }, '*');
  }, []);
  useEffect(() => send(), [props, send]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source !== iframe.current?.contentWindow) return;
      try {
        const message = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (message.type === 'ready') { ready.current = true; send(true); }
        if (message.type === 'seek' && message.sessionKey === latest.current.sessionKey &&
          Number.isFinite(message.seconds) && message.seconds >= 0) latest.current.onSeek(message.seconds);
      } catch { /* Ignore unrelated messages. */ }
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [send]);
  return createElement('iframe', { ref: iframe, srcDoc: YUMA_LYRICS_HTML, title: 'Synced lyrics',
    sandbox: 'allow-scripts', onLoad: () => { ready.current = true; send(true); },
    style: { flex: 1, width: '100%', height: '100%', border: 0, background: 'transparent' } });
});

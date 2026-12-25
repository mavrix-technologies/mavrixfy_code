import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { BetterLyricsPanel } from './BetterLyricsPanel';
import type { ParsedTtmlLyrics } from './lyricsTypes';

export interface LyricsFrame {
  sessionKey: string;
  document: ParsedTtmlLyrics;
  currentTimeSec: number;
  isPlaying: boolean;
  compact?: boolean;
  accentColor?: string;
}

declare global {
  interface Window {
    yumaLyricsUpdate?: (frame: Partial<LyricsFrame>) => void;
    ReactNativeWebView?: { postMessage: (message: string) => void };
  }
}

function send(message: object) {
  const data = JSON.stringify(message);
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(data);
  else window.parent.postMessage(data, '*');
}

function App() {
  const [frame, setFrame] = useState<LyricsFrame | null>(null);
  useEffect(() => {
    window.yumaLyricsUpdate = update => setFrame(previous => previous ? { ...previous, ...update } : update as LyricsFrame);
    send({ type: 'ready' });
    return () => { delete window.yumaLyricsUpdate; };
  }, []);
  useEffect(() => {
    document.body.classList.toggle('compact', Boolean(frame?.compact));
    document.documentElement.style.setProperty('--accent-luminous', frame?.accentColor || '#ff8aaf');
  }, [frame?.compact, frame?.accentColor]);
  if (!frame) return null;
  if (frame.document.timingMode === 'none') {
    return <div className="plain-lyrics">{frame.document.lines.map(line => (
      <p key={JSON.stringify([frame.sessionKey, line.timeSec, line.text])}>{line.text}</p>
    ))}</div>;
  }
  return <BetterLyricsPanel trackId={frame.sessionKey} lyrics={frame.document}
    currentTimeSec={frame.currentTimeSec} isPlaying={frame.isPlaying}
    onSeek={seconds => send({ type: 'seek', seconds, sessionKey: frame.sessionKey })} />;
}

window.addEventListener('message', event => {
  if (event.source !== window.parent) return;
  try {
    const message = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
    if (message?.type === 'frame') window.yumaLyricsUpdate?.(message.frame);
  } catch { /* Ignore unrelated messages from the parent. */ }
});
createRoot(document.getElementById('root')!).render(<App />);

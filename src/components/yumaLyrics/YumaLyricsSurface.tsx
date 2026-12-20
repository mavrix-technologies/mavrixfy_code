import { memo, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { ParsedTtmlLyrics } from './engine/lyricsTypes';
import type { LyricsFrame } from './engine/entry';
import { YUMA_LYRICS_HTML } from './renderer.generated';

export interface YumaLyricsSurfaceProps {
  document: ParsedTtmlLyrics;
  sessionKey: string;
  currentPositionSeconds: number;
  isPlaying: boolean;
  compact?: boolean;
  accentColor?: string;
  onSeek: (seconds: number) => void;
}

export const YumaLyricsSurface = memo(function YumaLyricsSurface(props: YumaLyricsSurfaceProps) {
  const ref = useRef<WebView<object>>(null);
  const ready = useRef(false);
  const sentDocument = useRef<ParsedTtmlLyrics | null>(null);
  const latest = useRef(props);
  useLayoutEffect(() => { latest.current = props; }, [props]);
  const send = useCallback((full = false) => {
    if (!ready.current) return;
    const p = latest.current;
    const frame: Partial<LyricsFrame> = { sessionKey: p.sessionKey, currentTimeSec: p.currentPositionSeconds,
      isPlaying: p.isPlaying, compact: p.compact, accentColor: p.accentColor };
    if (full || sentDocument.current !== p.document) frame.document = p.document;
    sentDocument.current = p.document;
    ref.current?.injectJavaScript(`window.yumaLyricsUpdate?.(${JSON.stringify(frame)});true;`);
  }, []);
  useEffect(() => send(), [props, send]);
  const onMessage = useCallback((event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data);
      if (message.type === 'ready') { ready.current = true; send(true); }
      if (message.type === 'seek' && message.sessionKey === latest.current.sessionKey &&
        Number.isFinite(message.seconds) && message.seconds >= 0) latest.current.onSeek(message.seconds);
    } catch { /* Ignore messages outside the lyrics protocol. */ }
  }, [send]);
  return <WebView<object> ref={ref} source={SOURCE} style={styles.surface}
    onMessage={onMessage} onLoadStart={() => { ready.current = false; }}
    onContentProcessDidTerminate={() => ref.current?.reload()}
    javaScriptEnabled scrollEnabled={false} bounces={false} overScrollMode="never"
    originWhitelist={['about:*']} onShouldStartLoadWithRequest={request => request.url === 'about:blank'}
    textZoom={100} setSupportMultipleWindows={false} />;
});
const SOURCE = { html: YUMA_LYRICS_HTML, baseUrl: 'about:blank' };
const styles = StyleSheet.create({ surface: { flex: 1, backgroundColor: 'transparent' } });

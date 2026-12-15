import { memo } from 'react';
import { useAppIsActive } from '@/lib/appActivity';
import { usePlaybackEngineSelector } from '@/services/audio/PlaybackEngine';
import { YumaLyricsSurface, type YumaLyricsSurfaceProps } from './YumaLyricsSurface';

/** Run the original CSS lyrics renderer locally, driven by the app's media clock. */
export const YumaKaraokeView = memo(function YumaKaraokeView(props: YumaLyricsSurfaceProps) {
  const foreground = useAppIsActive();
  const stalled = usePlaybackEngineSelector(state => state.isBuffering || state.isLoading || state.isReconnecting);
  return <YumaLyricsSurface {...props} isPlaying={props.isPlaying && foreground && !stalled} />;
});

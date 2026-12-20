import { useIsFocused } from "expo-router";
import { useEffect, useState } from "react";
import { useAppIsActive } from "@/lib/appActivity";
import type { ActiveAudioRendition } from "@/services/audio/audioDiagnostics";
import { getActiveAudioRendition, hasNativeAudioDiagnostics } from "@/services/audio/NativePlaybackPlayer";

export function useActiveAudioRendition(enabled: boolean, trackId?: string, expectedUrl?: string, status?: string | null) {
  const focused = useIsFocused();
  const foreground = useAppIsActive();
  const [sample, setSample] = useState<{ key: string; audio: ActiveAudioRendition } | null>(null);
  const key = enabled && hasNativeAudioDiagnostics && focused && foreground && trackId ? JSON.stringify([trackId, expectedUrl, status]) : null;

  useEffect(() => {
    if (!key) {
      setSample(null);
      return;
    }
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      try {
        const audio = await getActiveAudioRendition();
        if (!disposed) setSample(audio && audio.trackId === trackId ? { key, audio } : null);
      } catch {
        if (!disposed) setSample(null);
      } finally {
        if (!disposed) timer = setTimeout(refresh, 2000);
      }
    };
    void refresh();
    return () => { disposed = true; clearTimeout(timer); };
  }, [key, trackId]);

  return sample?.key === key ? sample.audio : null;
}

/** Media time must keep moving even when decorative motion is disabled.
 * A slow frame consumes elapsed wall time, while missing media samples can
 * extrapolate for at most 750ms before holding until the next native sample.
 */
export function advanceLyricsClock(positionMs: number, sampleMs: number, previousWallMs: number,
  nowMs: number, isPlaying: boolean): number {
  if (!isPlaying) return positionMs;
  const elapsed = Math.max(0, nowMs - previousWallMs);
  return Math.min(positionMs + elapsed, sampleMs + 750);
}

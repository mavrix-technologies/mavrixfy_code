/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

/* eslint-disable react-hooks/set-state-in-effect -- Vendored renderer samples an external media/RAF clock and its exit map. */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  computeActiveLinesScrollTop,
  cubicBezierAt,
  evaluateScrollTrigger,
  lerpFloat,
  scrollDurationSec,
  YUMA_LYRICS_TOKENS,
  type YumaTimelineLine,
} from "./yumaLyricsMath";
import { advanceLyricsClock } from "./lyricsClock";

export interface ExitFadeRecord {
  exitWallSec: number;
  exitSongSec: number;
}

interface ScrollAnimState {
  startTop: number;
  targetTop: number;
  startWallMs: number;
  durationMs: number;
}

const { timing: TIMING, motion: MOTION, visual: VISUAL } = YUMA_LYRICS_TOKENS;

function clamp(v: number, minVal: number, maxVal: number): number {
  return v < minVal ? minVal : v > maxVal ? maxVal : v;
}

export function useBetterLyricsEngine({
  timelineLines,
  isEmpty,
  isWordSynced,
  currentTimeSec,
  isPlaying,
  onSeek,
}: {
  timelineLines: readonly YumaTimelineLine[];
  isEmpty: boolean;
  isWordSynced: boolean;
  currentTimeSec: number;
  isPlaying: boolean;
  onSeek: (timeSec: number) => void;
}) {
  const scrollBoxRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const pointerDragStartYRef = useRef<number | null>(null);
  const userScrollTimerRef = useRef<number | null>(null);
  const programmaticScrollUntilRef = useRef<number>(0);
  const [isUserScrolling, setIsUserScrolling] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const propTimeMsRef = useRef(currentTimeSec * 1000);
  const interpMsRef = useRef(currentTimeSec * 1000);
  const lastFrameWallMsRef = useRef<number>(0);
  const prevLiveSetRef = useRef<Set<number>>(new Set());
  const exitMapRef = useRef<Map<number, ExitFadeRecord>>(new Map());
  const lastScrollActiveRef = useRef<readonly number[]>([]);
  const hasInitialScrollRef = useRef(false);
  const scrollAnimRef = useRef<ScrollAnimState | null>(null);
  const isUserScrollingRef = useRef(false);
  const wasUserScrollingRef = useRef(false);
  const [animKick, setAnimKick] = useState(0);

  const [renderClock, setRenderClock] = useState(() => ({
    positionMs: currentTimeSec * 1000,
    wallSec: performance.now() / 1000,
  }));

  useEffect(() => {
    isUserScrollingRef.current = isUserScrolling;
  }, [isUserScrolling]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    return () => {
      if (userScrollTimerRef.current !== null) {
        window.clearTimeout(userScrollTimerRef.current);
      }
    };
  }, []);

  const markUserScrolling = useCallback(() => {
    scrollAnimRef.current = null;
    isUserScrollingRef.current = true;
    setIsUserScrolling(true);
    if (userScrollTimerRef.current !== null) {
      window.clearTimeout(userScrollTimerRef.current);
    }
    userScrollTimerRef.current = window.setTimeout(() => {
      isUserScrollingRef.current = false;
      setIsUserScrolling(false);
      userScrollTimerRef.current = null;
    }, TIMING.userScrollResumeSec * 1000);
  }, []);

  const syncLiveExits = useCallback(
    (posMs: number, wallSec: number, clearExits = false) => {
      if (clearExits) {
        exitMapRef.current.clear();
        prevLiveSetRef.current.clear();
        return;
      }

      const offsetMs = isWordSynced ? TIMING.richsyncOffsetMs : TIMING.lineOffsetMs;
      const effMs = posMs > 0 ? posMs + offsetMs : posMs;
      const tailMs = TIMING.lineEndTailSec * 1000;

      const nextLive = new Set<number>();
      for (let i = 0; i < timelineLines.length; i++) {
        const line = timelineLines[i];
        if (effMs >= line.timeMs && effMs < line.endTimeMs + tailMs) {
          nextLive.add(i);
        }
      }

      for (const prevIdx of prevLiveSetRef.current) {
        if (!nextLive.has(prevIdx) && !exitMapRef.current.has(prevIdx)) {
          exitMapRef.current.set(prevIdx, {
            exitWallSec: wallSec,
            exitSongSec: effMs / 1000,
          });
        }
      }
      for (const idx of nextLive) {
        exitMapRef.current.delete(idx);
      }
      for (const [idx, rec] of exitMapRef.current) {
        if (wallSec - rec.exitWallSec >= TIMING.exitFadeSec) {
          exitMapRef.current.delete(idx);
        }
      }
      prevLiveSetRef.current = nextLive;
    },
    [isWordSynced, timelineLines]
  );

  const applyProgrammaticScrollTop = useCallback((container: HTMLDivElement, top: number) => {
    programmaticScrollUntilRef.current = performance.now() + 140;
    container.scrollTop = top;
  }, []);

  const startSmoothScrollTo = useCallback(
    (targetTop: number, relIndex: number, instant: boolean) => {
      const container = scrollBoxRef.current;
      if (!container) return;
      const clampedTarget = clamp(
        targetTop,
        0,
        Math.max(0, container.scrollHeight - container.clientHeight)
      );

      if (instant || reducedMotion) {
        scrollAnimRef.current = null;
        applyProgrammaticScrollTop(container, clampedTarget);
        return;
      }

      const startTop = container.scrollTop;
      const deltaPx = clampedTarget - startTop;
      if (Math.abs(deltaPx) < 1) {
        scrollAnimRef.current = null;
        return;
      }

      const durSec = scrollDurationSec(relIndex, deltaPx, MOTION.scrollBaseSecs);
      scrollAnimRef.current = {
        startTop,
        targetTop: clampedTarget,
        startWallMs: performance.now(),
        durationMs: Math.max(120, durSec * 1000),
      };
      setAnimKick((n) => n + 1);
    },
    [applyProgrammaticScrollTop, reducedMotion]
  );

  const computeAndTriggerScroll = useCallback(
    (
      positionMs: number,
      opts: { jumped?: boolean; exitedUserScroll?: boolean; instant?: boolean } = {}
    ) => {
      if (isEmpty || isUserScrollingRef.current) return;
      const container = scrollBoxRef.current;
      if (!container) return;

      const evalRes = evaluateScrollTrigger(
        timelineLines,
        positionMs,
        lastScrollActiveRef.current,
        TIMING,
        Boolean(opts.jumped),
        Boolean(opts.exitedUserScroll),
        hasInitialScrollRef.current
      );

      if (!evalRes.shouldScroll) return;

      const prevAnchor = lastScrollActiveRef.current[0] ?? 0;
      const nextAnchor = evalRes.activeIndices[0] ?? 0;
      lastScrollActiveRef.current = evalRes.activeIndices;
      hasInitialScrollRef.current = true;

      const lineTops: number[] = [];
      const lineHeights: number[] = [];
      for (let i = 0; i < timelineLines.length; i++) {
        const el = lineRefs.current[i];
        lineTops.push(el ? el.offsetTop : i * 48);
        lineHeights.push(el ? el.offsetHeight : 44);
      }

      const viewportHeight = container.clientHeight;
      const maxScrollTop = Math.max(0, container.scrollHeight - viewportHeight);
      const anchorOffsetPx = viewportHeight * VISUAL.anchorRatio;
      const scrollTimeMs = positionMs + TIMING.scrollOffsetMs;

      const targetTop = computeActiveLinesScrollTop(
        timelineLines,
        evalRes.activeIndices,
        scrollTimeMs,
        lineTops,
        lineHeights,
        anchorOffsetPx,
        viewportHeight,
        maxScrollTop,
        TIMING.endingThresholdMs
      );

      startSmoothScrollTo(targetTop, nextAnchor - prevAnchor, Boolean(opts.instant));
    },
    [isEmpty, startSmoothScrollTo, timelineLines]
  );

  useEffect(() => {
    if (wasUserScrollingRef.current && !isUserScrolling) {
      computeAndTriggerScroll(interpMsRef.current, { exitedUserScroll: true });
    }
    wasUserScrollingRef.current = isUserScrolling;
  }, [isUserScrolling, computeAndTriggerScroll]);

  useEffect(() => {
    const container = scrollBoxRef.current;
    if (!container) return;
    const align = () => computeAndTriggerScroll(interpMsRef.current, { jumped: true, instant: true });
    const observer = new ResizeObserver(align);
    observer.observe(container);
    let active = true;
    void document.fonts.ready.then(() => { if (active) align(); });
    return () => { active = false; observer.disconnect(); };
  }, [computeAndTriggerScroll]);

  useEffect(() => {
    const incomingMs = currentTimeSec * 1000;
    const prevPropMs = propTimeMsRef.current;
    propTimeMsRef.current = incomingMs;

    const drift = incomingMs - interpMsRef.current;
    const jumped =
      (!isPlaying && Math.abs(incomingMs - prevPropMs) >= TIMING.timeJumpMs) ||
      Math.abs(drift) >= TIMING.driftSnapThresholdMs;

    if (jumped || !isPlaying) {
      interpMsRef.current = incomingMs;
      const nowSec = performance.now() / 1000;
      syncLiveExits(incomingMs, nowSec, jumped);
      setRenderClock({ positionMs: incomingMs, wallSec: nowSec });
      if (jumped || !hasInitialScrollRef.current) {
        computeAndTriggerScroll(incomingMs, { jumped: true, instant: !isPlaying });
      }
    } else {
      interpMsRef.current += drift * TIMING.driftCorrectionFactor;
    }
  }, [computeAndTriggerScroll, currentTimeSec, isPlaying, reducedMotion, syncLiveExits]);

  useEffect(() => {
    if (isEmpty) return;

    let rafId = 0;
    let active = true;
    lastFrameWallMsRef.current = performance.now();

    const step = (nowMs: number) => {
      if (!active) return;

      const previousWallMs = lastFrameWallMsRef.current;
      lastFrameWallMsRef.current = nowMs;

      if (!document.hidden) {
        interpMsRef.current = advanceLyricsClock(
          interpMsRef.current,
          propTimeMsRef.current,
          previousWallMs,
          nowMs,
          isPlaying
        );

        const posMs = interpMsRef.current;
        const wallSec = nowMs / 1000;

        const anim = scrollAnimRef.current;
        const container = scrollBoxRef.current;
        if (anim && container && !isUserScrollingRef.current) {
          const rawP = clamp((nowMs - anim.startWallMs) / anim.durationMs, 0, 1);
          const eased = cubicBezierAt(MOTION.scrollEase, rawP);
          applyProgrammaticScrollTop(container, lerpFloat(anim.startTop, anim.targetTop, eased));
          if (rawP >= 1) {
            scrollAnimRef.current = null;
          }
        }

        syncLiveExits(posMs, wallSec);
        if (isPlaying) {
          computeAndTriggerScroll(posMs);
        }
        setRenderClock({ positionMs: posMs, wallSec });
      }

      const needsMoreFrames =
        isPlaying || scrollAnimRef.current !== null || exitMapRef.current.size > 0;
      if (needsMoreFrames) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    const shouldRun =
      isPlaying || scrollAnimRef.current !== null || exitMapRef.current.size > 0;
    if (shouldRun) {
      rafId = window.requestAnimationFrame(step);
    }

    return () => {
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [animKick, applyProgrammaticScrollTop, computeAndTriggerScroll, isEmpty, isPlaying, reducedMotion, syncLiveExits]);

  const handleResumeAutoScroll = useCallback(() => {
    if (userScrollTimerRef.current !== null) {
      window.clearTimeout(userScrollTimerRef.current);
      userScrollTimerRef.current = null;
    }
    isUserScrollingRef.current = false;
    setIsUserScrolling(false);
    computeAndTriggerScroll(interpMsRef.current, { exitedUserScroll: true, instant: false });
  }, [computeAndTriggerScroll]);

  const setLineRef = useCallback((index: number, element: HTMLButtonElement | null) => {
    lineRefs.current[index] = element;
  }, []);

  const handleLineSeek = useCallback((seconds: number) => {
    if (userScrollTimerRef.current !== null) {
      window.clearTimeout(userScrollTimerRef.current);
      userScrollTimerRef.current = null;
    }
    isUserScrollingRef.current = false;
    setIsUserScrolling(false);
    onSeek(seconds);
  }, [onSeek]);

  return {
    scrollBoxRef,
    pointerDragStartYRef,
    programmaticScrollUntilRef,
    exitMapRef,
    isUserScrolling,
    reducedMotion,
    renderClock,
    markUserScrolling,
    handleResumeAutoScroll,
    setLineRef,
    handleLineSeek,
  };
}

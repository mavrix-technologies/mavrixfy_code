/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

/* eslint-disable react-hooks/refs, react-hooks/set-state-in-effect -- Vendored renderer samples an external media/RAF clock and its exit map. */
import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  buildLineSyncedParts,
  computeActiveLinesScrollTop,
  computeWordLook,
  cubicBezierAt,
  evaluateScrollTrigger,
  insertInstrumentalBreaks,
  ladderStyle,
  lerpFloat,
  scrollDurationSec,
  YUMA_LYRICS_TOKENS,
  type LineSyncedPart,
  type YumaTimelineLine,
} from "./yumaLyricsMath";
import type { ParsedTtmlLyrics } from "./lyricsTypes";
import { advanceLyricsClock } from "./lyricsClock";

interface BetterLyricsPanelProps {
  trackId: string;
  lyrics: ParsedTtmlLyrics;
  currentTimeSec: number;
  isPlaying: boolean;
  onSeek: (timeSec: number) => void;
}

interface ExitFadeRecord {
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

const DIM_COLOR = `color-mix(in srgb, var(--text-primary) ${Math.round(VISUAL.dimAlpha * 100)}%, transparent)`;

function clamp(v: number, minVal: number, maxVal: number): number {
  return v < minVal ? minVal : v > maxVal ? maxVal : v;
}

function textColorWithAlpha(alpha: number): string {
  const clamped = clamp(alpha, 0, 1);
  if (clamped >= 0.995) return "var(--text-primary)";
  return `color-mix(in srgb, var(--text-primary) ${(clamped * 100).toFixed(1)}%, transparent)`;
}

/**
 * Delicate pure-white edge glow calibrated for CSS rendering (two soft layers
 * matching Compose/WebGL optical falloff without neon bleed).
 */
function buildEdgeGlowShadow(radiusPx: number, intensity: number): string | undefined {
  if (radiusPx <= 0.15 || intensity <= 0.02) return undefined;
  const clamped = clamp(intensity, 0, 1);
  const innerRadius = (radiusPx * 1.05).toFixed(2);
  const outerRadius = (radiusPx * 2.35).toFixed(2);
  const innerAlpha = (56 * clamped).toFixed(1);
  const outerAlpha = (24 * clamped).toFixed(1);
  return `0 0 ${innerRadius}px color-mix(in srgb, var(--text-primary) ${innerAlpha}%, transparent), 0 0 ${outerRadius}px color-mix(in srgb, var(--text-primary) ${outerAlpha}%, transparent)`;
}

/**
 * Gentle whole-word scale emphasis for long held notes (>= 1.5s), without splitting
 * individual characters or breaking native kerning.
 */
function computeLongWordScale(elapsedSec: number, durSec: number): number {
  if (elapsedSec <= 0 || durSec < MOTION.letterWave.longWordSecs) return 1;
  const p = clamp(elapsedSec / Math.max(durSec, 0.1), 0, 1);
  const crest = MOTION.letterWave.crestFraction;
  const peakScale = 1.032;
  if (p < crest) {
    const k = cubicBezierAt(MOTION.easeInOut, p / crest);
    return lerpFloat(1, peakScale, k);
  }
  const k = cubicBezierAt(MOTION.easeOut, (p - crest) / (1 - crest));
  return lerpFloat(peakScale, 1, k);
}

interface InstrumentalDotsProps {
  line: YumaTimelineLine;
  tSec: number;
  isLive: boolean;
  reducedMotion: boolean;
}

function InstrumentalDots({
  line,
  tSec,
  isLive,
  reducedMotion,
}: InstrumentalDotsProps) {
  const startSec = line.timeMs / 1000;
  const endSec = line.endTimeMs / 1000;
  const durationSec = Math.max(0.5, endSec - startSec);
  const elapsedSec = tSec - startSec;
  const remainingSec = endSec - tSec;

  const fadeIn = isLive
    ? clamp(elapsedSec / Math.max(0.05, TIMING.instrumentalDotFadeInSec), 0, 1)
    : 0;

  const collapseRatio =
    isLive && remainingSec < TIMING.instrumentalCollapseLeadSec
      ? clamp(
          (TIMING.instrumentalCollapseLeadSec - remainingSec) /
            Math.max(0.05, TIMING.instrumentalCollapseLeadSec),
          0,
          1
        )
      : 0;

  const collapseEase = cubicBezierAt(MOTION.easeIn, collapseRatio);
  const containerOpacity = isLive ? fadeIn * (1 - collapseEase) : 0.3;
  const containerDropEm = collapseEase * VISUAL.instrumentalCollapseDropEm;
  const progress = clamp(elapsedSec / durationSec, 0, 1);

  const justifyClass =
    line.align === "right"
      ? "justify-end"
      : line.align === "center"
        ? "justify-center"
        : "justify-start";

  return (
    <span
      aria-hidden="true"
      className={`flex w-full items-center ${justifyClass}`}
      style={{
        gap: `${VISUAL.instrumentalDotGapEm}em`,
        opacity: containerOpacity,
        transform:
          containerDropEm > 0.001
            ? `translate3d(0, ${containerDropEm.toFixed(3)}em, 0)`
            : undefined,
      }}
    >
      {[0, 1, 2].map((dotIdx) => {
        const segStart = dotIdx / 3;
        const segEnd = (dotIdx + 1) / 3;
        const segFill = clamp(
          (progress - segStart) / Math.max(0.01, segEnd - segStart),
          0,
          1
        );

        const wavePhase =
          (elapsedSec / VISUAL.instrumentalDotWavePeriodSec) * Math.PI * 2 -
          dotIdx * VISUAL.instrumentalDotPhaseOffsetRad;
        const wave = isLive && !reducedMotion ? Math.sin(wavePhase) : 0;
        const floatYEm = -wave * VISUAL.instrumentalDotFloatEm;
        const pulseScale =
          1 + (wave * 0.5 + 0.5) * VISUAL.instrumentalDotPulseScale * segFill;
        const dotAlpha = lerpFloat(VISUAL.dimAlpha, VISUAL.activeAlpha, segFill);

        return (
          <span
            key={dotIdx}
            className="inline-block rounded-[var(--radius-full)]"
            style={{
              width: `${VISUAL.instrumentalDotSizeEm}em`,
              height: `${VISUAL.instrumentalDotSizeEm}em`,
              backgroundColor: textColorWithAlpha(dotAlpha),
              transform: `translate3d(0, ${floatYEm.toFixed(3)}em, 0) scale(${pulseScale.toFixed(3)})`,
            }}
          />
        );
      })}
    </span>
  );
}

interface WordGroupCache {
  readonly segments: readonly {
    readonly text: string;
    readonly startSec: number;
    readonly durSec: number;
    readonly isLong: boolean;
  }[];
}

interface PrecomputedLineData {
  readonly wordGroups: readonly WordGroupCache[];
  readonly lineSyncedParts: readonly LineSyncedPart[];
}

/**
 * YumaPlayer kinetic lyrics renderer:
 * - Identical cohesive word-level DOM layout for both active and inactive lines
 *   (zero letter splitting, zero kerning breaks, zero reflow on activation).
 * - Fixed base typography (`26px`, `1.333` line-height, bold) with `0.95 -> 1.0`
 *   line scale (`166ms`) and exact past/upcoming distance opacity & blur ladder.
 * - Word-sync: 60 FPS interpolated clock (`+150ms`), smooth gradient wipe across
 *   whole words, delicate white glow masked strictly to the moving singing edge,
 *   and `500ms` exit luminance melt.
 * - Line-sync: `50ms` staggered word reveal (`330ms` fade + delicate entry glow).
 * - Custom `scrollEase(0.86, 0, 0.2, 1)` container scroll anchored at `37%` height
 *   with a floating Resume Auto-Scroll pill pinned inside the visible viewport.
 */
interface LyricsLineProps {
  line: YumaTimelineLine;
  cached: PrecomputedLineData;
  idx: number;
  anchorIdx: number;
  isLive: boolean;
  isUserScrolling: boolean;
  reducedMotion: boolean;
  tSec: number;
  exitSinceWallSec: number | null;
  exitSongSec: number;
  glowFromPx: number;
  setLineRef: (index: number, element: HTMLButtonElement | null) => void;
  onSeekLine: (seconds: number) => void;
}

// Only the live/exit rows receive frame-clock updates. Inactive word trees
// retain their DOM and React elements, including while a long track is playing.
const LyricsLine = memo(function LyricsLine({ line, cached, idx, anchorIdx, isLive,
  isUserScrolling, reducedMotion, tSec, exitSinceWallSec, exitSongSec, glowFromPx,
  setLineRef, onSeekLine }: LyricsLineProps) {
  const isHighlighted = isLive || exitSinceWallSec !== null;

  const distance = Math.abs(idx - anchorIdx);
  const isPast = idx < anchorIdx;

  let lineScale = MOTION.restScale;
  let lineAlpha = 1;
  let lineBlurPx = 0;

  if (isLive) {
    lineScale = MOTION.activeScale;
    lineAlpha = 1;
    lineBlurPx = 0;
  } else if (isUserScrolling) {
    lineScale = MOTION.restScale;
    lineAlpha = 1;
    lineBlurPx = 0;
  } else if (distance === 0) {
    lineScale = MOTION.restScale;
    lineAlpha = 1;
    lineBlurPx = 0;
  } else {
    const distStyle = ladderStyle(
      isPast ? VISUAL.past : VISUAL.upcoming,
      distance
    );
    lineScale = MOTION.restScale;
    lineAlpha = distStyle.alpha;
    lineBlurPx = distStyle.blurFraction * VISUAL.maxBlurRadiusPx;
  }

  const alignClasses =
    line.align === "right"
      ? "items-end text-right origin-right"
      : line.align === "center"
        ? "items-center text-center origin-center"
        : "items-start text-left origin-left";

  const lineStyle: CSSProperties = {
    paddingTop: `${VISUAL.lineVerticalPaddingEm}em`,
    paddingBottom: `${VISUAL.lineVerticalPaddingEm}em`,
    transform: `scale(${lineScale})`,
    opacity: lineAlpha,
    filter:
      lineBlurPx > 0.05
        ? `blur(${lineBlurPx.toFixed(2)}px)`
        : "blur(0px)",
  };

  const isWordLine =
    !line.isInstrumental &&
    line.timingMode === "word" &&
    cached.wordGroups.length > 0;

  return (
    <button
      ref={el => setLineRef(idx, el)}
      type="button"
      onClick={() => onSeekLine(line.timeMs / 1000)}
      style={lineStyle}
      className={`yuma-lyrics-line flex w-full cursor-pointer flex-col font-sans text-[1.45rem] leading-[1.333] font-bold tracking-[-0.015em] select-none sm:text-[1.625rem] ${alignClasses}`}
    >
      {line.isInstrumental ? (
        <InstrumentalDots
          line={line}
          tSec={tSec}
          isLive={isLive}
          reducedMotion={reducedMotion}
        />
      ) : isWordLine ? (
        /* Cohesive word-level layout preserved identically for active & inactive lines */
        <span className="inline w-full">
          {cached.wordGroups.map((group, gIdx) => (
            <Fragment key={gIdx}>
              <span className="inline-block whitespace-nowrap">
                {group.segments.map((seg, sIdx) => {
                  if (!isHighlighted) {
                    return (
                      <span
                        key={sIdx}
                        className="relative inline-block"
                        style={{ color: DIM_COLOR }}
                      >
                        {seg.text}
                      </span>
                    );
                  }

                  const look = computeWordLook(
                    seg.startSec,
                    seg.durSec,
                    false,
                    seg.isLong,
                    tSec,
                    isLive,
                    exitSinceWallSec,
                    exitSongSec,
                    glowFromPx,
                    YUMA_LYRICS_TOKENS
                  );

                  const elapsed = tSec - seg.startSec;
                  const longScale =
                    isLive && !reducedMotion && seg.isLong
                      ? computeLongWordScale(elapsed, seg.durSec)
                      : 1;
                  const wordTransform =
                    Math.abs(longScale - 1) > 0.0008
                      ? `scale(${longScale.toFixed(4)})`
                      : undefined;

                  // Unlit word
                  if (look.opacity <= 0.001 || look.end <= 0) {
                    return (
                      <span
                        key={sIdx}
                        className="relative inline-block"
                        style={{
                          color: DIM_COLOR,
                          transform: wordTransform,
                        }}
                      >
                        {seg.text}
                      </span>
                    );
                  }

                  const activeColor = textColorWithAlpha(
                    lerpFloat(
                      VISUAL.dimAlpha,
                      VISUAL.activeAlpha,
                      look.opacity
                    )
                  );

                  // Fully lit word (or smoothly fading on line exit) — crisp without lingering neon
                  if (look.start >= 1) {
                    return (
                      <span
                        key={sIdx}
                        className="relative inline-block"
                        style={{
                          color: activeColor,
                          transform: wordTransform,
                        }}
                      >
                        {seg.text}
                      </span>
                    );
                  }

                  // Active sweeping word: smooth gradient wipe + delicate radial glow strictly on the moving edge
                  const startPct = (look.start * 100).toFixed(1);
                  const endPct = (look.end * 100).toFixed(1);
                  const edgeRatio = (look.start + look.end) * 0.5;
                  const enterFade = clamp((edgeRatio + 0.1) / 0.16, 0, 1);
                  const leaveFade = clamp((1.03 - edgeRatio) / 0.25, 0, 1);
                  const edgeIntensity =
                    isLive ? enterFade * leaveFade * look.opacity : 0;
                  const edgeGlowShadow = buildEdgeGlowShadow(
                    look.glowRadiusPx,
                    edgeIntensity
                  );
                  const edgeX = `calc(0.45em + (100% - 0.9em) * ${clamp(edgeRatio, 0, 1).toFixed(4)})`;
                  const edgeMask = `radial-gradient(ellipse 1.15em 1.25em at ${edgeX} 50%, black 0%, rgba(0, 0, 0, 0.45) 48%, transparent 100%)`;

                  return (
                    <span
                      key={sIdx}
                      className="relative inline-block"
                      style={{ transform: wordTransform }}
                    >
                      {edgeGlowShadow ? (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -inset-[0.45em] z-0 p-[0.45em] select-none"
                          style={{
                            color: "transparent",
                            textShadow: edgeGlowShadow,
                            WebkitMaskImage: edgeMask,
                            maskImage: edgeMask,
                          }}
                        >
                          {seg.text}
                        </span>
                      ) : null}
                      <span
                        className="relative z-[1] inline-block bg-clip-text text-transparent"
                        style={{
                          backgroundImage: `linear-gradient(90deg, ${activeColor} ${startPct}%, ${DIM_COLOR} ${endPct}%)`,
                        }}
                      >
                        {seg.text}
                      </span>
                    </span>
                  );
                })}
              </span>
              {gIdx < cached.wordGroups.length - 1 ? " " : null}
            </Fragment>
          ))}
        </span>
      ) : (
        /* Line-sync TTML: identical word structure for active & inactive with 50ms stagger + delicate edge reveal */
        <span className="inline w-full">
          {cached.lineSyncedParts.map((part, pIdx) => {
            if (part.isSpace) {
              return <Fragment key={pIdx}>{part.text}</Fragment>;
            }
            if (!isHighlighted) {
              return (
                <span key={pIdx} style={{ color: DIM_COLOR }}>
                  {part.text}
                </span>
              );
            }
            const look = computeWordLook(
              part.startSec,
              0,
              true,
              false,
              tSec,
              isLive,
              exitSinceWallSec,
              exitSongSec,
              glowFromPx,
              YUMA_LYRICS_TOKENS
            );
            const effAlpha = lerpFloat(
              VISUAL.dimAlpha,
              VISUAL.activeAlpha,
              look.opacity
            );
            const entryGlowIntensity =
              isLive && look.glowRadiusPx > 0.15
                ? clamp(look.glowRadiusPx / glowFromPx, 0, 1) *
                  look.opacity *
                  0.65
                : 0;
            const glowShadow = buildEdgeGlowShadow(
              look.glowRadiusPx,
              entryGlowIntensity
            );
            return (
              <span
                key={pIdx}
                style={{
                  color: textColorWithAlpha(effAlpha),
                  textShadow: glowShadow,
                }}
              >
                {part.text}
              </span>
            );
          })}
        </span>
      )}
    </button>
  );
});

export function BetterLyricsPanel({
  trackId,
  lyrics,
  currentTimeSec,
  isPlaying,
  onSeek,
}: BetterLyricsPanelProps) {
  const { timingMode, lines: rawLines } = lyrics;

  const timelineLines = useMemo(
    () => insertInstrumentalBreaks(rawLines, TIMING.minInstrumentalGapMs),
    [rawLines]
  );

  const precomputed = useMemo<PrecomputedLineData[]>(
    () =>
      timelineLines.map((line) => {
        if (line.isInstrumental) {
          return { wordGroups: [], lineSyncedParts: [] };
        }
        if (line.timingMode === "word" && line.wordGroups.length > 0) {
          const wordGroups: WordGroupCache[] = line.wordGroups.map((group) => ({
            segments: group.segments.map((seg) => {
              const durSec = Math.max(0.04, seg.endSec - seg.startSec);
              return {
                text: seg.text,
                startSec: seg.startSec,
                durSec,
                isLong: durSec >= MOTION.letterWave.longWordSecs,
              };
            }),
          }));
          return { wordGroups, lineSyncedParts: [] };
        }
        return {
          wordGroups: [],
          lineSyncedParts: buildLineSyncedParts(
            line.text,
            line.timeMs / 1000,
            TIMING.lineStaggerSec
          ),
        };
      }),
    [timelineLines]
  );

  const isEmpty = timingMode === "none" || timelineLines.length === 0;
  const isWordSynced = timingMode === "word";

  const scrollBoxRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const pointerDragStartYRef = useRef<number | null>(null);
  const userScrollTimerRef = useRef<number | null>(null);
  const programmaticScrollUntilRef = useRef<number>(0);
  const [isUserScrolling, setIsUserScrolling] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // High-frequency interpolated playback state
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

      const offsetMs = isWordSynced
        ? TIMING.richsyncOffsetMs
        : TIMING.lineOffsetMs;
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

  const applyProgrammaticScrollTop = useCallback(
    (container: HTMLDivElement, top: number) => {
      programmaticScrollUntilRef.current = performance.now() + 140;
      container.scrollTop = top;
    },
    []
  );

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

      startSmoothScrollTo(
        targetTop,
        nextAnchor - prevAnchor,
        Boolean(opts.instant)
      );
    },
    [isEmpty, startSmoothScrollTo, timelineLines]
  );

  // Re-anchor as soon as the user-scroll timeout ends, including while paused.
  useEffect(() => {
    if (wasUserScrollingRef.current && !isUserScrolling) {
      computeAndTriggerScroll(interpMsRef.current, { exitedUserScroll: true });
    }
    wasUserScrollingRef.current = isUserScrolling;
  }, [isUserScrolling, computeAndTriggerScroll]);

  // Font loading and orientation changes alter wrapped-line geometry.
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

  // Reset all lyric engine state cleanly on track change
  useEffect(() => {
    propTimeMsRef.current = currentTimeSec * 1000;
    interpMsRef.current = currentTimeSec * 1000;
    prevLiveSetRef.current.clear();
    exitMapRef.current.clear();
    lastScrollActiveRef.current = [];
    hasInitialScrollRef.current = false;
    scrollAnimRef.current = null;
    isUserScrollingRef.current = false;
    setIsUserScrolling(false);
    if (userScrollTimerRef.current !== null) {
      window.clearTimeout(userScrollTimerRef.current);
      userScrollTimerRef.current = null;
    }
    if (scrollBoxRef.current) {
      applyProgrammaticScrollTop(scrollBoxRef.current, 0);
    }
    setRenderClock({ positionMs: currentTimeSec * 1000, wallSec: performance.now() / 1000 });
  // Playback ticks must not reset scroll or the media clock.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyProgrammaticScrollTop, trackId, timelineLines]);

  // Synchronize prop currentTimeSec into the interpolated clock with exact drift rules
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
  }, [
    computeAndTriggerScroll,
    currentTimeSec,
    isPlaying,
    reducedMotion,
    syncLiveExits,
  ]);

  // 60 FPS kinetic animation & scroll driver (runs only when playing or finishing exit/scroll)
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
        interpMsRef.current = advanceLyricsClock(interpMsRef.current, propTimeMsRef.current,
          previousWallMs, nowMs, isPlaying);

        const posMs = interpMsRef.current;
        const wallSec = nowMs / 1000;

        // Drive custom cubic-bezier scroll animation (`scrollEase`)
        const anim = scrollAnimRef.current;
        const container = scrollBoxRef.current;
        if (anim && container && !isUserScrollingRef.current) {
          const rawP = clamp((nowMs - anim.startWallMs) / anim.durationMs, 0, 1);
          const eased = cubicBezierAt(MOTION.scrollEase, rawP);
          applyProgrammaticScrollTop(
            container,
            lerpFloat(anim.startTop, anim.targetTop, eased)
          );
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
        isPlaying ||
        scrollAnimRef.current !== null ||
        exitMapRef.current.size > 0;

      if (needsMoreFrames) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    const shouldRun =
      isPlaying ||
      scrollAnimRef.current !== null ||
      exitMapRef.current.size > 0;

    if (shouldRun) {
      rafId = window.requestAnimationFrame(step);
    }

    return () => {
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [
    animKick,
    applyProgrammaticScrollTop,
    computeAndTriggerScroll,
    isEmpty,
    isPlaying,
    reducedMotion,
    syncLiveExits,
  ]);

  // Apply exact anticipation offset matching YumaPlayer (`+150ms` Word / `+115ms` Line)
  const syncOffsetMs = isWordSynced
    ? TIMING.richsyncOffsetMs
    : TIMING.lineOffsetMs;
  const effectiveMs =
    isPlaying && renderClock.positionMs > 0
      ? renderClock.positionMs + syncOffsetMs
      : renderClock.positionMs;
  const tSec = effectiveMs / 1000;
  const wallSec = renderClock.wallSec;

  const liveIndices: number[] = [];
  const tailMs = TIMING.lineEndTailSec * 1000;
  for (let i = 0; i < timelineLines.length; i++) {
    const line = timelineLines[i];
    if (effectiveMs >= line.timeMs && effectiveMs < line.endTimeMs + tailMs) {
      liveIndices.push(i);
    }
  }
  const liveSet = new Set(liveIndices);

  let anchorIdx = 0;
  if (liveIndices.length > 0) {
    anchorIdx = liveIndices[liveIndices.length - 1];
  } else if (timelineLines.length > 0) {
    for (let i = 0; i < timelineLines.length; i++) {
      if (effectiveMs >= timelineLines[i].timeMs) {
        anchorIdx = i;
      } else {
        break;
      }
    }
  }

  const handleResumeAutoScroll = () => {
    if (userScrollTimerRef.current !== null) {
      window.clearTimeout(userScrollTimerRef.current);
      userScrollTimerRef.current = null;
    }
    isUserScrollingRef.current = false;
    setIsUserScrolling(false);
    computeAndTriggerScroll(interpMsRef.current, {
      exitedUserScroll: true,
      instant: false,
    });
  };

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

  const glowFromPx = VISUAL.baseFontSizePx * VISUAL.glowRemRatio;

  return (
    <div
      className="relative flex h-full flex-col min-h-0 flex-1 px-1"
    >
      {isEmpty ? (
        <div className="flex flex-1 min-h-0 items-center justify-center px-6 text-center">
          <p className="font-sans text-base font-bold">No Romanized lyrics available</p>
        </div>
      ) : (
        /* Viewport anchor wrapper so Resume Auto-Scroll always floats at the exact bottom of visible lyrics */
        <div
          className="relative flex flex-1 flex-col min-h-0"
        >
          <div
            ref={scrollBoxRef}
            onWheel={markUserScrolling}
            onTouchMove={markUserScrolling}
            onScroll={() => {
              if (performance.now() > programmaticScrollUntilRef.current) {
                markUserScrolling();
              }
            }}
            onPointerDown={(e) => {
              pointerDragStartYRef.current = e.clientY;
            }}
            onPointerMove={(e) => {
              if (
                pointerDragStartYRef.current !== null &&
                Math.abs(e.clientY - pointerDragStartYRef.current) > 6
              ) {
                markUserScrolling();
              }
            }}
            onPointerUp={() => {
              pointerDragStartYRef.current = null;
            }}
            onPointerCancel={() => {
              pointerDragStartYRef.current = null;
            }}
            className="yuma-lyrics-viewport yds-no-scrollbar relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 pt-6 pb-36"
          >
            {timelineLines.map((line, idx) => {
              const isLive = liveSet.has(idx);
              const exitRec = exitMapRef.current.get(idx);
              const exitSinceWallSec = exitRec ? Math.max(0, wallSec - exitRec.exitWallSec) : null;
              const animating = isLive || exitSinceWallSec !== null;
              return <LyricsLine key={trackId + '-' + idx + '-' + line.timeMs}
                line={line} cached={precomputed[idx]} idx={idx} anchorIdx={anchorIdx}
                isLive={isLive} isUserScrolling={isUserScrolling} reducedMotion={reducedMotion}
                tSec={animating ? tSec : line.isInstrumental && idx < anchorIdx ? line.endTimeMs / 1000 : 0} exitSinceWallSec={exitSinceWallSec}
                exitSongSec={exitRec?.exitSongSec ?? 0} glowFromPx={glowFromPx}
                setLineRef={setLineRef} onSeekLine={handleLineSeek} />;
            })}
          </div>

          {/* Floating Resume Auto-Scroll pill anchored strictly at the bottom of the visible lyrics viewport */}
          <div
            className={`pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center transition-[opacity,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isUserScrolling
                ? "translate-y-0 opacity-100"
                : "translate-y-2 opacity-0"
            }`}
          >
            <button
              type="button"
              tabIndex={isUserScrolling ? 0 : -1}
              onClick={handleResumeAutoScroll}
              className={`yuma-resume-button ${
                isUserScrolling ? "pointer-events-auto" : "pointer-events-none"
              }`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="7" />
                <circle cx="12" cy="12" r="2" />
                <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
              </svg>
              <span>Resume auto-scroll</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

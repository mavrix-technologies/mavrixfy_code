import { useAppColors } from "@/contexts/AppearanceContext";
import type { MiniPlayerOrigin } from "@/lib/playerUIState";
import { Image } from "expo-image";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View, type LayoutRectangle } from "react-native";
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useReducedMotion,
  useSharedValue, withTiming, type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { getPlayerArtworkSize } from "../hooks/usePlayerLayoutMetrics";
import {
  PLAYER_MORPH_MS, playerDockArtworkHidden, playerMorphProgress,
} from "../lib/playerMotion";

const EASE = Easing.bezier(0.25, 0.1, 0.25, 1);
const DOCK_LAYOUT_GRACE_MS = 34;
const MIN_ARTWORK_MS = 160;
const HANDOFF_FORCE_MS = 1200;
const COMPLETION_GRACE_MS = 800;

type ClosePlan = {
  sheet: LayoutRectangle | null;
  artwork: LayoutRectangle | null;
  matchingTrack: boolean;
};

type Props = {
  origin: MiniPlayerOrigin | null;
  viewport: { width: number; height: number };
  routeOffset: { x: number; y: number } | null;
  artwork: LayoutRectangle | null;
  opened: boolean;
  closing: boolean;
  artworkVisibility: SharedValue<number>;
  artworkObscured: SharedValue<boolean>;
  destinationArtworkReady: boolean;
  matchingTrack: boolean;
  scrollY: SharedValue<number>;
  onOpenComplete: () => void;
  onCloseComplete: () => void;
  children: React.ReactNode;
};

export function PlayerContainerTransition({
  origin, viewport, routeOffset, artwork, opened, closing, artworkVisibility, artworkObscured,
  destinationArtworkReady, matchingTrack, scrollY, onOpenComplete, onCloseComplete, children,
}: Props) {
  const Colors = useAppColors();
  const reducedMotion = useReducedMotion();
  const progress = playerMorphProgress;
  const flightVisible = useSharedValue(0);
  const flightTarget = useSharedValue<LayoutRectangle | null>(null);
  const flightProgress = useSharedValue(0);
  const closingOnUI = useSharedValue(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [artworkLanded, setArtworkLanded] = useState(false);
  const [handoffExpired, setHandoffExpired] = useState(false);
  const [openingDock, setOpeningDock] = useState<LayoutRectangle | null | undefined>(undefined);
  const { width, height } = viewport;
  const imageSize = getPlayerArtworkSize(width, height);
  const uri = reducedMotion ? undefined : origin?.artworkUri;
  const source = useMemo(() => uri ? { uri } : undefined, [uri]);
  const canFly = Boolean(uri) && matchingTrack && !imageFailed;
  const [canFlyAtOpen] = useState(canFly);

  useEffect(() => {
    if (openingDock !== undefined || closing || !origin || reducedMotion) return;
    const timer = setTimeout(() => setOpeningDock(dock => dock === undefined ? null : dock), DOCK_LAYOUT_GRACE_MS);
    return () => clearTimeout(timer);
  }, [closing, openingDock, origin, reducedMotion]);

  const measuredDock = !reducedMotion && routeOffset && origin
    ? { ...origin.sheet, x: origin.sheet.x - routeOffset.x, y: origin.sheet.y - routeOffset.y }
    : null;
  if (openingDock === undefined && (measuredDock || reducedMotion || !origin || closing)) {
    setOpeningDock(measuredDock);
  }

  const callbacks = useRef({ onOpenComplete, onCloseComplete });
  useEffect(() => {
    callbacks.current = { onOpenComplete, onCloseComplete };
  }, [onCloseComplete, onOpenComplete]);

  const [closePlan, setClosePlan] = useState<ClosePlan | null>(null);
  if (closing && openingDock !== undefined && !closePlan) {
    const sheet = openingDock ?? (opened ? measuredDock : null);
    setClosePlan({
      sheet,
      artwork: opened && sheet && imageLoaded && matchingTrack ? artwork : null,
      matchingTrack,
    });
  }

  useEffect(() => {
    if (openingDock === undefined || (closing && !closePlan)) return;
    let active = true;
    let completed = false;
    const target = closing ? 0 : 1;
    const duration = reducedMotion ? 0 : PLAYER_MORPH_MS;
    let safety: ReturnType<typeof setTimeout>;
    const complete = () => {
      if (!active || completed) return;
      completed = true;
      clearTimeout(safety);
      if (closing) callbacks.current.onCloseComplete();
      else callbacks.current.onOpenComplete();
    };
    const finishOnUI = () => {
      "worklet";
      if (closing) {
        closingOnUI.set(true);
        cancelAnimation(flightProgress);
        playerDockArtworkHidden.set(0);
        flightVisible.set(0);
      }
      scheduleOnRN(complete);
    };
    const animate = (milliseconds: number) => {
      "worklet";
      progress.set(withTiming(target, { duration: milliseconds, easing: EASE }, finished => {
        "worklet";
        if (finished) finishOnUI();
      }));
    };
    const checkCompletion = () => {
      if (!active || completed) return;
      safety = setTimeout(checkCompletion, duration + COMPLETION_GRACE_MS);
      scheduleOnUI(() => {
        "worklet";
        const remaining = Math.abs(target - progress.get());
        if (remaining === 0) finishOnUI();
        else animate(reducedMotion ? 0 : Math.max(100, Math.round(duration * remaining)));
      });
    };
    safety = setTimeout(checkCompletion, duration + COMPLETION_GRACE_MS);

    scheduleOnUI(() => {
      "worklet";
      if (closing) {
        closingOnUI.set(true);
        const continuing = closePlan?.matchingTrack && flightVisible.get() > 0;
        const targetArtwork = scrollY.get() < 1 && !artworkObscured.get() ? closePlan?.artwork ?? null : null;
        if (!continuing) {
          flightTarget.set(targetArtwork);
          flightProgress.set(1);
        }
        const remaining = Math.max(0.0, Math.min(1.0, progress.get()));
        const closeDuration = reducedMotion
          ? 0
          : remaining < 0.99
            ? Math.max(MIN_ARTWORK_MS, Math.round(duration * remaining))
            : duration;
        const showFlight = continuing || Boolean(targetArtwork);
        playerDockArtworkHidden.set(showFlight ? 1 : 0);
        flightVisible.set(showFlight ? 1 : 0);
        artworkVisibility.set(showFlight ? 0 : 1);
        if (showFlight) flightProgress.set(withTiming(0, { duration: closeDuration, easing: EASE }));
        animate(closeDuration);
        return;
      } else if (canFlyAtOpen) {
        artworkVisibility.set(0);
      }
      animate(duration);
    });
    return () => {
      active = false;
      clearTimeout(safety);
    };
  }, [artworkObscured, artworkVisibility, canFlyAtOpen, closePlan, closing, closingOnUI, flightProgress, flightTarget,
    flightVisible, openingDock, progress, reducedMotion, scrollY]);

  useEffect(() => () => {
    scheduleOnUI(() => {
      "worklet";
      closingOnUI.set(true);
      cancelAnimation(progress);
      cancelAnimation(flightProgress);
      progress.set(0);
      playerDockArtworkHidden.set(0);
    });
  }, [closingOnUI, flightProgress, progress]);

  const artworkDock = closePlan?.sheet ?? openingDock ?? measuredDock;
  const hasArtworkDock = Boolean(artworkDock);
  const landArtwork = useCallback(() => setArtworkLanded(true), []);
  useEffect(() => {
    if (!hasArtworkDock || !imageLoaded || !artwork || !canFly || handoffExpired || closing) return;
    scheduleOnUI(() => {
      "worklet";
      if (artworkVisibility.get() === 1 || flightVisible.get() > 0 || artworkObscured.get()) return;
      const duration = Math.max(MIN_ARTWORK_MS, Math.round(PLAYER_MORPH_MS * (1 - progress.get())));
      flightTarget.set(artwork);
      playerDockArtworkHidden.set(1);
      flightVisible.set(1);
      flightProgress.set(withTiming(1, { duration, easing: EASE }, finished => {
        "worklet";
        if (finished) scheduleOnRN(landArtwork);
      }));
    });
  }, [artwork, artworkObscured, artworkVisibility, canFly, closing, flightProgress, flightTarget, flightVisible,
    handoffExpired, hasArtworkDock, imageLoaded, landArtwork, progress]);

  useEffect(() => {
    if (!opened || !canFly || closing || (artworkLanded && destinationArtworkReady)) return;
    const timer = setTimeout(() => setHandoffExpired(true), HANDOFF_FORCE_MS);
    return () => clearTimeout(timer);
  }, [artworkLanded, canFly, closing, destinationArtworkReady, opened]);

  // Keep ownership of the artwork until the overlay reaches the actual card.
  useEffect(() => {
    if (closing) return;
    scheduleOnUI(() => {
      "worklet";
      const onCard = artworkLanded && (destinationArtworkReady || handoffExpired);
      if (!canFly || (opened && handoffExpired && flightVisible.get() === 0)) {
        cancelAnimation(flightProgress);
        playerDockArtworkHidden.set(0);
        artworkVisibility.set(1);
        flightVisible.set(0);
      } else if (opened && onCard && artworkVisibility.get() === 0) {
        artworkVisibility.set(1);
        // Let the carousel paint beneath the overlay before removing it.
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (closingOnUI.get()) return;
          playerDockArtworkHidden.set(0);
          flightVisible.set(0);
        }));
      }
    });
  }, [artworkLanded, artworkVisibility, canFly, closing, closingOnUI, destinationArtworkReady, flightProgress, flightVisible,
    handoffExpired, opened]);

  const dock = closePlan?.sheet ?? openingDock;
  const startX = dock?.x ?? 0;
  const startY = dock?.y ?? height;
  const cropWidth = dock ? width - dock.width : 0;
  const cropHeight = dock ? height : 0;

  // Two fixed-size clips define the moving edges. The live dock supplies the
  // initial visible surface while the player grows from its top edge.
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: startX * (1 - progress.get()) },
      { translateY: startY * (1 - progress.get()) },
    ],
  }));
  const viewportStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: -cropWidth * (1 - progress.get()) },
      { translateY: -cropHeight * (1 - progress.get()) },
    ],
  }));
  const contentStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: cropWidth * (1 - progress.get()) },
      { translateY: (cropHeight + height - startY) * (1 - progress.get()) },
    ],
  }));
  const fromArt = origin?.artwork;
  const artworkStyle = useAnimatedStyle(() => {
    const toArt = flightTarget.get();
    if (!artworkDock || !fromArt || !toArt) return { opacity: 0 };
    const p = flightProgress.get();
    const startX = artworkDock.x + fromArt.x;
    const startY = artworkDock.y + fromArt.y;
    const size = fromArt.width + (toArt.width - fromArt.width) * p;
    const scale = Math.max(0.05, size / imageSize);
    const cardBottom = toArt.y + toArt.height + height * (1 - progress.get());
    return {
      opacity: flightVisible.get(),
      borderRadius: (9 + 23 * p) / scale,
      transform: [
        { translateX: startX + (toArt.x - startX) * p },
        { translateY: Math.min(startY + (toArt.y - startY) * p, cardBottom - size) },
        { scale },
      ],
    };
  });

  return (
    <View style={styles.root}>
      <Animated.View pointerEvents={closing ? "none" : "auto"} style={[styles.sheet, sheetStyle]}>
        <Animated.View style={[styles.viewport, viewportStyle, { backgroundColor: origin?.backgroundColor ?? Colors.surface }]}>
          <Animated.View style={[styles.content, contentStyle]}>
            {children}
          </Animated.View>
        </Animated.View>
      </Animated.View>
      {source && <Animated.View
        pointerEvents="none"
        renderToHardwareTextureAndroid={closing || !artworkLanded || !destinationArtworkReady}
        style={[styles.artwork, { width: imageSize, height: imageSize }, artworkStyle]}>
        <Image source={source} style={styles.image} contentFit="cover" contentPosition="center" transition={0}
          cachePolicy="memory-disk" priority="high" autoplay={false}
          onLoad={() => setImageLoaded(true)} onError={() => setImageFailed(true)} />
      </Animated.View>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: "hidden" },
  sheet: { ...StyleSheet.absoluteFillObject, overflow: "hidden", borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  viewport: { ...StyleSheet.absoluteFillObject, overflow: "hidden" },
  content: StyleSheet.absoluteFillObject,
  artwork: { position: "absolute", left: 0, top: 0, transformOrigin: "top left", overflow: "hidden" },
  image: { width: "100%", height: "100%" },
});

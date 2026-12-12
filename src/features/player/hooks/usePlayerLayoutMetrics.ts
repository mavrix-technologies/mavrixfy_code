import { IS_WEB } from "@/constants/platform";
import { useMemo } from "react";
import { type EdgeInsets } from "react-native-safe-area-context";

/** Fixed player artwork size used for layout, transitions and image prefetching. */
export function getPlayerArtworkSize(screenWidth: number, screenHeight: number) {
  const isVeryShortScreen = screenHeight <= 700;
  const targetWidth = Math.max(200, Math.round(screenWidth * 0.79));
  const heightLimit = Math.max(isVeryShortScreen ? 220 : 240,
    Math.floor(screenHeight * (isVeryShortScreen ? 0.34 : screenHeight <= 760 ? 0.38 : 0.42)));
  return Math.min(targetWidth, heightLimit);
}

export function usePlayerLayoutMetrics(
  screenWidth: number,
  screenHeight: number,
  insets: EdgeInsets
) {
  const topInset = IS_WEB ? 67 : insets.top;
  const isShortScreen = screenHeight <= 760;
  const isVeryShortScreen = screenHeight <= 700;
  const topBarHeight = isShortScreen ? 50 : 54;
  const controlButtonSize = 48;
  const prevNextButtonSize = isVeryShortScreen ? 48 : isShortScreen ? 50 : 54;
  const prevNextIconSize = isVeryShortScreen ? 32 : isShortScreen ? 36 : 40;
  const shuffleRepeatIconSize = isVeryShortScreen ? 24 : isShortScreen ? 26 : 28;
  const playButtonSize = isVeryShortScreen ? 60 : isShortScreen ? 64 : 68;
  const playIconSize = isVeryShortScreen ? 28 : isShortScreen ? 31 : 34;
  const controlsRowGap = Math.max(0, Math.min(isVeryShortScreen ? 4 : isShortScreen ? 6 : 8,
    (screenWidth - (isShortScreen ? 32 : 40) - controlButtonSize * 2 - prevNextButtonSize * 2 - playButtonSize) / 4));
  const songDetailActionSize = 48;
  const songDetailIconSize = isVeryShortScreen ? 21 : 23;
  const bottomContentPadding =
    IS_WEB ? 16 : Math.max(isVeryShortScreen ? 36 : 40, Math.max(insets.bottom, 0) + 12);
  const footerRowHeight = IS_WEB ? 14 : isShortScreen ? 38 : 44;
  const controlsRowHeight = playButtonSize + (isShortScreen ? -4 : -2);
  const progressLineY = Math.max(
    320,
    Math.round(
      screenHeight - bottomContentPadding - 2 - footerRowHeight - controlsRowHeight - 24
    )
  );

  const cardGap = 16;
  const cardWidth = getPlayerArtworkSize(screenWidth, screenHeight);
  const trackSwipeAreaHeight = cardWidth;
  const trackSwipeCardWidth = cardWidth;
  const trackSwipeCardGap = cardGap;
  const trackSwipeSnapInterval = cardWidth + cardGap;
  const trackSwipeSideInset = Math.max(0, Math.round((screenWidth - cardWidth) / 2));

  const ctrlBtnBase = useMemo(
    () => ({
      width: controlButtonSize,
      height: controlButtonSize,
      borderRadius: controlButtonSize / 2,
    }),
    [controlButtonSize]
  );

  const playerIconBtnStyle = useMemo(
    () => ({ ...ctrlBtnBase, backgroundColor: "transparent", borderColor: "transparent" }),
    [ctrlBtnBase]
  );

  const songDetailActionBtnStyle = useMemo(
    () => ({
      width: songDetailActionSize,
      height: songDetailActionSize,
      borderRadius: songDetailActionSize / 2,
      backgroundColor: "transparent",
      borderColor: "transparent",
    }),
    [songDetailActionSize]
  );

  const prevNextBtnSizeStyle = useMemo(
    () => ({
      width: prevNextButtonSize,
      height: prevNextButtonSize,
      borderRadius: prevNextButtonSize / 2,
    }),
    [prevNextButtonSize]
  );

  const trackSwipePageWidth = trackSwipeSnapInterval;

  return {
    topInset,
    isShortScreen,
    isVeryShortScreen,
    topBarHeight,
    controlButtonSize,
    prevNextButtonSize,
    prevNextIconSize,
    shuffleRepeatIconSize,
    playButtonSize,
    playIconSize,
    controlsRowGap,
    songDetailActionSize,
    songDetailIconSize,
    bottomContentPadding,
    progressLineY,
    trackSwipeAreaHeight,
    trackSwipeCardWidth,
    trackSwipeCardGap,
    trackSwipeSnapInterval,
    trackSwipeSideInset,
    playerIconBtnStyle,
    songDetailActionBtnStyle,
    prevNextBtnSizeStyle,
    trackSwipePageWidth,
  };
}

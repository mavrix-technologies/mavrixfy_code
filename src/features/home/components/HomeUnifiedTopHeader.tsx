import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { useAuth } from "@/contexts/AuthContext";
import { colorWithAlpha } from "@/lib/colorExtractor";
import { blendHexColors, getContrastRatio } from "@/lib/colorMath";
import { triggerImpact } from "@/lib/haptics";
import { resolveFestivalModePalette } from "@/services/festivalPresets";
import { type FestivalThemeConfig } from "@/services/festivalThemeService";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, type ReactNode } from "react";
import {
  FlatList,
  Platform,
  StyleSheet,
  View,
  type ListRenderItemInfo,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
} from "react-native-reanimated";
import {
  MAVRIXFY_MUSIC_CATEGORIES,
  UNIFIED_HEADER_MENU_HEIGHT,
  UNIFIED_HEADER_TOP_BAR_HEIGHT,
  type MavrixfyCategory,
  type MusicCategoryItem,
} from "../constants/homeNavConstants";
import { CategoryTabItem, HomeAiMenuPill } from "./CategoryTabItem";
import { FestivalDecorationOverlay } from "./FestivalDecorationOverlay";
import { HomeTopBarRow } from "./HomeTopBarRow";

export { UNIFIED_HEADER_MENU_HEIGHT, UNIFIED_HEADER_TOP_BAR_HEIGHT };

export const UNIFIED_HEADER_TOTAL_HEIGHT =
  UNIFIED_HEADER_TOP_BAR_HEIGHT + UNIFIED_HEADER_MENU_HEIGHT;

const categoryKey = (item: MusicCategoryItem) => item.id;

interface HomeUnifiedTopHeaderProps {
  topInset: number;
  selectedCategory: MavrixfyCategory;
  onSelectCategory: (category: MavrixfyCategory) => void;
  scrollY?: number | SharedValue<number>;
  themeConfig?: FestivalThemeConfig;
  announcement?: ReactNode;
  /** Measured announcement height below the status-bar safe area. */
  announcementHeight?: number | SharedValue<number>;
  /** Hides the branding row when TabLayout renders the shared fixed top bar above Home. */
  hideTopBar?: boolean;
  onRefresh?: () => void;
}

export const HomeUnifiedTopHeader = React.memo(function HomeUnifiedTopHeader({
  topInset,
  selectedCategory,
  onSelectCategory,
  scrollY = 0,
  themeConfig,
  announcement,
  announcementHeight = 0,
  hideTopBar = false,
  onRefresh,
}: HomeUnifiedTopHeaderProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const categoryListRef = useRef<FlatList<MusicCategoryItem> | null>(null);
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const hasAnnouncement = Boolean(announcement);

  const noticeHeight = useDerivedValue(() =>
    hasAnnouncement
      ? typeof announcementHeight === "number"
        ? announcementHeight
        : announcementHeight.value
      : 0
  );
  const collapseDistance = useDerivedValue(() =>
    hideTopBar ? noticeHeight.value : noticeHeight.value + UNIFIED_HEADER_TOP_BAR_HEIGHT
  );
  const categoryScrollY = useDerivedValue(() => {
    const y = typeof scrollY === "number" ? scrollY : scrollY?.value || 0;
    return Math.max(0, y - noticeHeight.value);
  });

  const titleText = themeConfig?.titleText?.trim() || "MAVRIXFY";
  const isFestival = themeConfig?.enabled === true;
  const festivalPalette = isFestival
    ? resolveFestivalModePalette(
      themeConfig?.preset,
      Boolean(Colors.darkMode),
      themeConfig?.themeAccentColor || "#014D52",
    )
    : null;
  const festiveHeaderTop = festivalPalette?.headerTop ?? null;
  const festiveHeaderBottom = festivalPalette
    ? (themeConfig?.backgroundImageUrl?.trim()
      ? festivalPalette.headerMid
      : blendHexColors(festivalPalette.headerTop, festivalPalette.headerMid, 0.14))
    : null;

  const headerBackdrop = festiveHeaderTop || blendHexColors(Colors.background, Colors.black, 0.16);
  const readableHeaderColor = (color: string | undefined, fallback: string) =>
    color && getContrastRatio(color, headerBackdrop) >= 4.5 ? color : fallback;

  const defaultText = festivalPalette?.titleColor ?? Colors.text;
  const activeColor = isFestival
    ? readableHeaderColor(themeConfig?.activeColor ?? festivalPalette?.accent, defaultText)
    : Colors.text;
  const titleColor = isFestival
    ? readableHeaderColor(themeConfig?.titleColor, festivalPalette?.titleColor ?? activeColor)
    : Colors.text;
  const headerIconColor = isFestival
    ? readableHeaderColor(themeConfig?.headerIconColor, festivalPalette?.iconColor ?? activeColor)
    : Colors.text;

  const handleProfilePress = useCallback(() => {
    if (Platform.OS !== "web") {
      void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    }
    router.push("/profile");
  }, [router]);

  const handleDownloadPress = useCallback(() => {
    if (Platform.OS !== "web") {
      void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    }
    router.push("/downloads");
  }, [router]);

  const handleAiPress = useCallback(() => {
    if (Platform.OS !== "web") {
      void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    }
    router.push("/assistant" as any);
  }, [router]);

  const handleCategoryPress = useCallback(
    (item: MusicCategoryItem) => {
      if (item.id === selectedCategory) return;
      if (Platform.OS !== "web") {
        void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
      }
      onSelectCategory(item.id);
    },
    [onSelectCategory, selectedCategory]
  );

  // Keep announcement + branding collapse & pill menu dock synchronized on the UI thread.
  const headerContainerAnimatedStyle = useAnimatedStyle(() => {
    "worklet";
    const y = typeof scrollY === "number" ? scrollY : scrollY ? scrollY.value : 0;
    const clampedY = Math.min(collapseDistance.value, Math.max(0, y));
    if (hideTopBar) {
      return {
        top: topInset + UNIFIED_HEADER_TOP_BAR_HEIGHT,
        height: noticeHeight.value + UNIFIED_HEADER_MENU_HEIGHT - clampedY,
      };
    }
    return {
      height: topInset + noticeHeight.value + UNIFIED_HEADER_TOTAL_HEIGHT - clampedY,
    };
  });

  const movingContentStyle = useAnimatedStyle(() => {
    "worklet";
    const y = typeof scrollY === "number" ? scrollY : scrollY ? scrollY.value : 0;
    return {
      transform: [{ translateY: -Math.min(collapseDistance.value, Math.max(0, y)) }],
    };
  });

  const safeAreaProtectionStyle = useAnimatedStyle(() => {
    "worklet";
    const y = typeof scrollY === "number" ? scrollY : scrollY ? scrollY.value : 0;
    return { opacity: Math.min(1, Math.max(0, y) / 16) };
  });

  const stickyDockBgAnimatedStyle = useAnimatedStyle(() => {
    "worklet";
    const y = categoryScrollY.value;
    const clampedY = Math.min(UNIFIED_HEADER_TOP_BAR_HEIGHT, Math.max(0, y));
    return { opacity: Math.min(1, Math.max(0, clampedY / UNIFIED_HEADER_TOP_BAR_HEIGHT)) };
  });

  const topBarAnimatedStyle = useAnimatedStyle(() => {
    "worklet";
    const y = categoryScrollY.value;
    const clampedY = Math.min(UNIFIED_HEADER_TOP_BAR_HEIGHT, Math.max(0, y));
    return { opacity: Math.max(0, 1 - clampedY / (UNIFIED_HEADER_TOP_BAR_HEIGHT * 0.75)) };
  });

  const festivalOverlayAnimatedStyle = useAnimatedStyle(() => {
    "worklet";
    const y = categoryScrollY.value;
    const clampedY = Math.min(UNIFIED_HEADER_TOP_BAR_HEIGHT, Math.max(0, y));
    return { opacity: Math.max(0, 1 - clampedY / UNIFIED_HEADER_TOP_BAR_HEIGHT) };
  });

  const categoriesData = useMemo(() => {
    if (Array.isArray(themeConfig?.customCategories) && themeConfig.customCategories.length > 0) {
      return MAVRIXFY_MUSIC_CATEGORIES.map((item) => {
        const cat = themeConfig.customCategories?.find((category) => category.id === item.id);
        return cat ? { ...item, label: cat.label || item.label } : item;
      });
    }

    const labelOverrides = themeConfig?.menuLabels;
    if (labelOverrides && typeof labelOverrides === "object") {
      return MAVRIXFY_MUSIC_CATEGORIES.map((item) => ({
        ...item,
        label: labelOverrides[item.id] || labelOverrides[item.label] || item.label,
      }));
    }

    return MAVRIXFY_MUSIC_CATEGORIES;
  }, [themeConfig?.customCategories, themeConfig?.menuLabels]);

  useEffect(() => {
    const activeIndex = categoriesData.findIndex((item) => item.id === selectedCategory);
    if (activeIndex < 0) return;
    categoryListRef.current?.scrollToIndex?.({
      index: activeIndex,
      animated: true,
      viewPosition: 0.5,
    });
  }, [categoriesData, selectedCategory]);

  const handleCategoryScrollFailed = useCallback(
    (info: { index: number; averageItemLength: number }) => {
      const approxOffset = Math.max(0, info.averageItemLength * info.index - 80);
      categoryListRef.current?.scrollToOffset?.({ offset: approxOffset, animated: true });
    },
    []
  );

  const renderCategoryItem = useCallback(
    ({ item, index }: ListRenderItemInfo<MusicCategoryItem>) => (
      <CategoryTabItem
        item={item}
        active={selectedCategory === item.id}
        index={index}
        activeBackgroundColor={festivalPalette?.activePillBg}
        activeTextColor={festivalPalette?.activePillText}
        inactiveBackgroundColor={
          festivalPalette
            ? Colors.darkMode
              ? "rgba(255, 255, 255, 0.14)"
              : "rgba(255, 255, 255, 0.72)"
            : undefined
        }
        inactiveTextColor={festivalPalette?.titleColor}
        onPress={handleCategoryPress}
      />
    ),
    [Colors.darkMode, festivalPalette, handleCategoryPress, selectedCategory]
  );

  const aiMenuHeader = useMemo(
    () => <HomeAiMenuPill onPress={handleAiPress} />,
    [handleAiPress]
  );

  return (
    <Animated.View
      style={[styles.headerRoot, headerContainerAnimatedStyle]}
      pointerEvents="box-none"
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFillObject,
          { backgroundColor: Colors.background },
          stickyDockBgAnimatedStyle,
        ]}
        pointerEvents="none"
      />

      {festiveHeaderTop && festiveHeaderBottom && (
        <Animated.View
          style={[StyleSheet.absoluteFillObject, festivalOverlayAnimatedStyle]}
          pointerEvents="none"
        >
          <LinearGradient
            colors={[colorWithAlpha(festiveHeaderTop, 0.99), festiveHeaderTop, festiveHeaderBottom]}
            locations={[0, 0.52, 1]}
            style={StyleSheet.absoluteFillObject}
          />
          <FestivalDecorationOverlay
            decoration={themeConfig?.decoration}
            darkMode={Boolean(Colors.darkMode)}
            accentColor={festivalPalette?.accent}
            secondaryColor={festivalPalette?.secondaryAccent}
            active={isFestival}
          />
        </Animated.View>
      )}

      <Animated.View style={movingContentStyle} pointerEvents="box-none">
        {!hideTopBar && <View style={{ height: topInset }} />}
        {announcement}

        {/* Top Bar: Profile Avatar, MAVRIXFY branding, and Downloads */}
        {!hideTopBar && (
          <HomeTopBarRow
            handleProfilePress={handleProfilePress}
            handleDownloadPress={handleDownloadPress}
            isAuthenticated={isAuthenticated}
            user={user}
            headerIconColor={headerIconColor}
            titleColor={titleColor}
            titleText={titleText}
            topBarAnimatedStyle={topBarAnimatedStyle}
            onRefresh={onRefresh}
            scrollY={categoryScrollY}
          />
        )}

        {/* Pinned Ask AI and category buttons */}
        <View style={styles.menuRailRow} pointerEvents="box-none" accessibilityRole="tablist">
          <FlatList
            ref={categoryListRef}
            data={categoriesData}
            renderItem={renderCategoryItem}
            keyExtractor={categoryKey}
            ListHeaderComponent={aiMenuHeader}
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            bounces={false}
            overScrollMode="never"
            removeClippedSubviews={false}
            contentContainerStyle={styles.menuScrollContent}
            onScrollToIndexFailed={handleCategoryScrollFailed}
            initialNumToRender={categoriesData.length}
            maxToRenderPerBatch={categoriesData.length}
          />
        </View>
      </Animated.View>

      {!hideTopBar && (
        <Animated.View
          pointerEvents="none"
          style={[styles.safeAreaProtection, { height: topInset }, safeAreaProtectionStyle]}
        />
      )}
    </Animated.View>
  );
});

const useStyles = createThemedStyles((Colors) => StyleSheet.create({
  headerRoot: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    overflow: "hidden",
  },
  menuRailRow: {
    height: UNIFIED_HEADER_MENU_HEIGHT,
    justifyContent: "center",
    position: "relative",
    zIndex: 2,
  },
  safeAreaProtection: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 3,
    backgroundColor: Colors.background,
  },
  menuScrollContent: {
    flexDirection: "row",
    paddingHorizontal: 16,
    alignItems: "center",
    height: UNIFIED_HEADER_MENU_HEIGHT,
  },
}));

export default HomeUnifiedTopHeader;

import { type ArtistCard } from "@/data/providers/ArtistProvider";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import AdMobBanner from "@/components/AdMobBanner";
import AdMobNativeVideo from "@/components/AdMobNativeVideo";
import OfflineBanner from "@/components/OfflineBanner";
import OfflineScreen from "@/components/OfflineScreen";
import { useNetwork } from "@/contexts/NetworkContext";
import { usePlayerRowActions } from "@/contexts/PlayerContext";
import { triggerImpact } from "@/lib/haptics";
import { globalHomeScrollRef } from "@/lib/homeScrollRef";
import { ImpactFeedbackStyle } from "expo-haptics";
import {
  AccessibilityInfo,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  View,
  type ListRenderItemInfo,
  type LayoutChangeEvent,
} from "react-native";
import Animated, {
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { blendHexColors, getContrastRatio } from "@/lib/colorMath";
import { resolveFestivalModePalette } from "@/services/festivalPresets";
import {
  useOptionalSharedTabHeaderStore,
  useSyncSharedTabHeader,
} from "@/features/navigation/sharedTabHeaderContext";

import { getQuickPicksForCategory } from "@/data/providers/QuickPicksProvider";
import { FestivalHeaderBanner } from "../components/FestivalHeaderBanner";
import { HomeAnnouncementBanner } from "../components/HomeAnnouncementBanner";
import {
  getCachedMiniPlayerBannerConfig,
  subscribeToMiniPlayerBannerConfig,
} from "@/lib/miniPlayerBannerConfig";
import { HomeAmbientBackdrop } from "../components/HomeAmbientBackdrop";
import { HomeHorizontalSection } from "../components/HomeHorizontalSection";
import { HomeQuickPicks } from "../components/HomeQuickPicks";
import { HomeRefreshIndicator } from "../components/HomeRefreshIndicator";
import { HomeRecentlyPlayed } from "../components/HomeRecentlyPlayed";
import { HomeArtistsSection } from "../components/HomeArtistsSection";
import {
  HomeLoadingSkeleton,
  HomeQuickPicksSkeleton,
  HomeSectionSkeleton,
} from "../components/HomeSkeletons";
import {
  HomeUnifiedTopHeader,
  UNIFIED_HEADER_TOTAL_HEIGHT,
} from "../components/HomeUnifiedTopHeader";
import { AppShowcaseModal } from "@/components/AppShowcaseModal";
import { useFestivalTheme } from "../hooks/useFestivalTheme";
import { useHomeFeedData } from "../hooks/useHomeFeedData";
import { useYouTubeHomeFeed } from "../hooks/useYouTubeHomeFeed";
import { HomeYouTubeContent, HomeYouTubeStatus } from "../components/HomeYouTubeContent";
import { clearYouTubeHomeCache, clearYouTubeSearchCache } from "@/services/youtube/YouTubeMusic";
import { useAppShowcasePrompt } from "../hooks/useAppShowcasePrompt";
import { startPerfTrace, type PerfTraceHandle } from "@/lib/performance";
import { useHomeAnnouncement } from "../hooks/useHomeAnnouncement";
import {
  HOME_CATEGORY_TITLES,
  useHomeSectionData,
} from "../hooks/useHomeSectionData";

import { buildHomeSections, type HomeListItem } from "../hooks/buildHomeSections";
import { HomeRefreshProgress, useHomeRefreshActivity } from "../hooks/homeRefreshProgress";
import { type MavrixfyCategory } from "../constants/homeNavConstants";
const homeSectionKeyExtractor = (item: HomeListItem) => item.id;
const isNativeHome = Platform.OS !== "web";
// Android can still draw its spinner and shadow with transparent colors.
const ANDROID_HIDDEN_REFRESH_OFFSET = -128;

interface HomeFeedItemProps {
  item: HomeListItem;
  hasReleases: boolean;
  isOnline: boolean;
  retryYouTube: () => void;
  youtube: any;
  playSong: (song: any, queue?: any[]) => void;
  displayedQuickPicks: any[];
  recentlyPlayed: any[];
  loadingMainContent: boolean;
  publicPlaylists: any[];
  featuredArtists: ArtistCard[];
}

const HomeFeedSectionRow = React.memo(function HomeFeedSectionRow({
  item,
  hasReleases,
  isOnline,
  retryYouTube,
  youtube,
  playSong,
  displayedQuickPicks,
  recentlyPlayed,
  loadingMainContent,
  publicPlaylists,
  featuredArtists,
}: HomeFeedItemProps) {
  switch (item.type) {
    case "trending-status":
      return (
        <HomeYouTubeStatus
          hasFeed={Boolean(youtube.data)}
          loading={youtube.isFetching || (youtube.isPending && isOnline)}
          failed={Boolean(youtube.isError)}
          online={isOnline}
          onRetry={retryYouTube}
          emptyMessage="No charts available right now. Pull to refresh."
        />
      );
    case "releases-status":
      return (
        <HomeYouTubeStatus
          hasFeed={Boolean(youtube.data)}
          loading={youtube.isFetching || (youtube.isPending && isOnline)}
          failed={Boolean(youtube.isError)}
          online={isOnline}
          onRetry={retryYouTube}
          emptyMessage={youtube.data && !hasReleases ? "Nothing to show yet. Pull to refresh." : undefined}
        />
      );
    case "youtube-quick-picks": {
      const quickSongs = displayedQuickPicks;
      return quickSongs && quickSongs.length ? (
        <HomeQuickPicks songs={quickSongs} playSong={playSong} />
      ) : (youtube.isFetching && isOnline) ? (
        <HomeQuickPicksSkeleton />
      ) : null;
    }
    case "youtube-section":
      return <HomeYouTubeContent section={item.section} />;
    case "youtube-status":
      return (
        <HomeYouTubeStatus
          hasFeed={Boolean(youtube.data)}
          loading={youtube.isFetching || (youtube.isPending && isOnline)}
          failed={Boolean(youtube.isError)}
          online={isOnline}
          onRetry={retryYouTube}
          emptyMessage={item.emptyMessage}
        />
      );
    case "quick-picks":
      return <HomeQuickPicks songs={displayedQuickPicks} playSong={playSong} />;
    case "loading-quick":
      return <HomeQuickPicksSkeleton />;
    case "recently-played":
      return <HomeRecentlyPlayed items={recentlyPlayed} playSong={playSong} />;
    case "artists":
      return <HomeArtistsSection artists={featuredArtists} />;
    case "ad-native":
      return !loadingMainContent ? <AdMobNativeVideo loadDelayMs={1000} fallbackToBanner={false} /> : null;
    case "ad-banner":
      return !loadingMainContent ? <AdMobBanner variant="inline" loadDelayMs={1400} /> : null;
    case "category":
      return (
        <View>
          <HomeHorizontalSection
            title={HOME_CATEGORY_TITLES[item.category.id] || item.category.title}
            items={item.category.results}
          />
          {item.showAd && !loadingMainContent ? <AdMobBanner loadDelayMs={1200} /> : null}
        </View>
      );
    case "public-playlists":
      return (
        <HomeHorizontalSection
          title="Featured Playlists"
          items={publicPlaylists}
          isFirestore
        />
      );
    case "loading-main":
      return <HomeSectionSkeleton />;
    default:
      return null;
  }
});

function useHomeScreenData({
  topInset,
}: {
  topInset: number;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { playSong } = usePlayerRowActions();
  const { isOnline, isChecking } = useNetwork();
  const flatListRef = useRef<FlatList<HomeListItem> | null>(null);
  const attachHomeList = useCallback((list: FlatList<HomeListItem> | null) => {
    flatListRef.current = list;
    globalHomeScrollRef.current = list;
  }, []);
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const refreshActivity = useHomeRefreshActivity(pullRefreshing);
  const [refreshRevision, setRefreshRevision] = useState(0);
  const refreshProgress = useSharedValue(1);
  const refreshInFlightRef = useRef(false);
  const youtube = useYouTubeHomeFeed();
  const { refetch: refetchYouTube } = youtube;

  const {
    categories,
    publicPlaylists,
    recentlyPlayed,
    quickPickSongs,
    quickPicksPool,
    loading,
    loadingMainContent,
    refreshing,
    hasContent,
    handleRefresh,
  } = useHomeFeedData({ compact: isNativeHome });
  const youtubeArtists = youtube.data?.artists;
  const featuredArtists = useMemo(() =>
    youtubeArtists?.length ? youtubeArtists : [],
    [youtubeArtists]);
  const hasVisibleContent = hasContent || featuredArtists.length > 0 || Boolean(youtube.data);
  const homeLoadTraceRef = useRef<PerfTraceHandle | null>(null);
  useEffect(() => {
    let active = true;
    void startPerfTrace("home_screen_load").then((trace) => {
      if (!active) {
        void trace.stop();
        return;
      }
      homeLoadTraceRef.current = trace;
    });
    return () => {
      active = false;
      void homeLoadTraceRef.current?.stop();
    };
  }, []);
  useEffect(() => {
    if (!hasVisibleContent || loadingMainContent) return;
    const trace = homeLoadTraceRef.current;
    if (!trace) return;
    homeLoadTraceRef.current = null;
    void trace.stop(undefined, {
      has_youtube: Boolean(youtube.data),
      artists_count: featuredArtists.length,
    });
  }, [featuredArtists.length, hasVisibleContent, loadingMainContent, youtube.data]);
  useAppShowcasePrompt(hasVisibleContent && !loadingMainContent && !refreshing && isOnline && !isChecking);

  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      "worklet";
      scrollY.value = event.contentOffset.y;
    },
  });

  const [selectedCategory, setSelectedCategory] = useState<MavrixfyCategory>("All");
  const handleSelectCategory = useCallback(
    (category: MavrixfyCategory) => {
      if (category === selectedCategory) return;
      setSelectedCategory(category);
      flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
      scrollY.set(0);
    },
    [scrollY, selectedCategory]
  );

  const displayedQuickPicks = useMemo(() => {
    const list = getQuickPicksForCategory(quickPicksPool, selectedCategory);
    return selectedCategory === "All" && list.length === 0 ? quickPickSongs : list;
  }, [quickPicksPool, selectedCategory, quickPickSongs]);

  const catalogSections = useHomeSectionData({
    selectedCategory,
    categories,
    quickPickSongs: displayedQuickPicks,
    recentlyPlayed,
    featuredArtists,
    publicPlaylists,
    loadingMainContent,
    includeCatalog: false,
  });
  const homeContent = useMemo(() => {
    const youtubeFeed = youtube.data;
    const rows = buildHomeSections(selectedCategory, isNativeHome, youtubeFeed?.sections || [], catalogSections);
    const youtubePicks = rows.some(row => row.type === "youtube-quick-picks") ? youtubeFeed?.songs : undefined;
    return {
      rows,
      quickPicks: isNativeHome ? youtubePicks || [] : displayedQuickPicks,
      artists: featuredArtists,
      publicPlaylists,
    };
  }, [catalogSections, selectedCategory, youtube.data, displayedQuickPicks, featuredArtists, publicPlaylists]);
  const sectionData = homeContent.rows;
  const refreshMotion = useMemo(() => ({ progress: refreshProgress }), [refreshProgress]);
  const hasReleases = sectionData.some(row => row.type === "youtube-section" && row.section.category === "new-releases");
  const retryYouTube = useCallback(() => {
    clearYouTubeHomeCache("home");
    clearYouTubeSearchCache();
    void refetchYouTube();
  }, [refetchYouTube]);
  const refreshHome = useCallback(async () => {
    if (!isOnline || refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    setPullRefreshing(true);
    void triggerImpact(ImpactFeedbackStyle.Light).catch(() => { });
    if (isNativeHome) AccessibilityInfo.announceForAccessibility("Refreshing Home");
    try {
      const refreshCatalog = isNativeHome && selectedCategory !== "Spotify" && selectedCategory !== "Recently Played";
      if (refreshCatalog) {
        clearYouTubeHomeCache();
        clearYouTubeSearchCache();
      }
      const results = await (refreshCatalog
        ? Promise.allSettled([refetchYouTube()])
        : Promise.allSettled([handleRefresh()]));
      const completed = results.some(result => result.status === "fulfilled" && !result.value?.isError);
      if (completed) {
        setRefreshRevision(value => value + 1);
        void triggerImpact(ImpactFeedbackStyle.Soft).catch(() => { });
      }
      if (isNativeHome) AccessibilityInfo.announceForAccessibility(completed ? "Home refreshed" : "Could not refresh Home");
    } finally {
      refreshInFlightRef.current = false;
      setPullRefreshing(false);
    }
  }, [handleRefresh, isOnline, selectedCategory, refetchYouTube]);

  const renderSectionItem = useCallback(
    ({ item }: ListRenderItemInfo<HomeListItem>) => (
      <HomeFeedSectionRow
        item={item}
        hasReleases={hasReleases}
        isOnline={isOnline}
        retryYouTube={retryYouTube}
        youtube={youtube}
        playSong={playSong}
        displayedQuickPicks={homeContent.quickPicks}
        recentlyPlayed={recentlyPlayed}
        loadingMainContent={loadingMainContent}
        publicPlaylists={homeContent.publicPlaylists}
        featuredArtists={homeContent.artists}
      />
    ),
    [
      hasReleases,
      isOnline,
      retryYouTube,
      youtube,
      playSong,
      homeContent,
      recentlyPlayed,
      loadingMainContent,
    ]
  );

  const contentContainerStyle = useMemo(
    () => [
      styles.scrollContent,
      {
        paddingTop: topInset + UNIFIED_HEADER_TOTAL_HEIGHT,
        paddingBottom: Math.max(insets.bottom, 0) + 140,
      },
    ],
    [insets.bottom, styles, topInset]
  );

  return {
    isOnline,
    isChecking,
    loading,
    loadingMainContent,
    refreshing,
    hasVisibleContent,
    pullRefreshing,
    refreshActivity,
    refreshRevision,
    refreshProgress,
    refreshMotion,
    scrollY,
    scrollHandler,
    selectedCategory,
    handleSelectCategory,
    attachHomeList,
    sectionData,
    renderSectionItem,
    refreshHome,
    contentContainerStyle,
  };
}

export function HomeScreen() {
  const Colors = useAppColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const usesSharedHeader = Boolean(useOptionalSharedTabHeaderStore());
  const [isHeaderElevated, setIsHeaderElevated] = useState(false);
  const [bannerConfig, setBannerConfig] = useState(getCachedMiniPlayerBannerConfig);
  useEffect(() => subscribeToMiniPlayerBannerConfig(setBannerConfig), []);
  const hasTopBanner = bannerConfig.enabled && bannerConfig.items.length > 0;
  const topInset = Platform.OS === "web" ? 67 : Math.max(0, insets.top);
  const [measuredNoticeHeight, setMeasuredNoticeHeight] = useState(0);
  const noticeHeight = hasTopBanner ? measuredNoticeHeight : 0;
  const handleNoticeLayout = useCallback((event: LayoutChangeEvent) => {
    const height = Math.ceil(event.nativeEvent.layout.height);
    if (height > 0) setMeasuredNoticeHeight(height);
  }, []);
  const { isOnline, isChecking } = useNetwork();

  const {
    loading,
    loadingMainContent,
    refreshing,
    hasVisibleContent,
    pullRefreshing,
    refreshActivity,
    refreshRevision,
    refreshProgress,
    refreshMotion,
    scrollY,
    scrollHandler,
    selectedCategory,
    handleSelectCategory,
    attachHomeList,
    sectionData,
    renderSectionItem,
    refreshHome,
    contentContainerStyle,
  } = useHomeScreenData({ topInset });

  const festivalTheme = useFestivalTheme();
  const festivalPalette = useMemo(
    () =>
      festivalTheme?.enabled === true
        ? resolveFestivalModePalette(
          festivalTheme.preset,
          Boolean(Colors.darkMode),
          festivalTheme.themeAccentColor || "#014D52",
        )
        : null,
    [Colors.darkMode, festivalTheme],
  );
  useAnimatedReaction(
    () => scrollY.value > 36,
    (elevated, previous) => {
      if (elevated !== previous) scheduleOnRN(setIsHeaderElevated, elevated);
    },
    []
  );
  const sharedHeaderConfig = useMemo(() => {
    const isFestival = festivalTheme?.enabled === true;
    const festiveHeaderTop = isFestival
      ? festivalPalette?.headerTop || festivalTheme?.themeAccentColor || "#014D52"
      : undefined;
    const headerBackdrop = festiveHeaderTop || blendHexColors(Colors.background, Colors.black, 0.16);
    const readable = (color: string | undefined, fallback: string) =>
      color && getContrastRatio(color, headerBackdrop) >= 4.5 ? color : fallback;
    const defaultTitle = festivalPalette?.titleColor ?? Colors.text;
    const activeColor = isFestival
      ? readable(festivalTheme?.activeColor ?? festivalPalette?.accent, defaultTitle)
      : Colors.text;
    return {
      title: festivalTheme?.titleText?.trim() || "MAVRIXFY",
      titleFontSize: 16.5,
      titleLetterSpacing: 2.2,
      titleColor: isFestival
        ? readable(festivalTheme?.titleColor, festivalPalette?.titleColor ?? activeColor)
        : Colors.text,
      iconColor: isFestival
        ? readable(festivalTheme?.headerIconColor, festivalPalette?.iconColor ?? activeColor)
        : Colors.text,
      backgroundColor: festiveHeaderTop,
      festivalDecoration: isFestival ? festivalTheme?.decoration : undefined,
      festivalAccent: festivalPalette?.accent,
      festivalSecondaryAccent: festivalPalette?.secondaryAccent,
      elevated: isHeaderElevated,
      showHairline: false,
      onTitleRefresh: isOnline && !pullRefreshing ? refreshHome : undefined,
    };
  }, [
    Colors.background,
    Colors.black,
    Colors.text,
    festivalPalette,
    festivalTheme,
    isHeaderElevated,
    isOnline,
    pullRefreshing,
    refreshHome,
  ]);
  useSyncSharedTabHeader("index", sharedHeaderConfig);
  const announcement = useHomeAnnouncement(bannerConfig, scrollY,
    noticeHeight > 0 && isOnline && !isChecking && hasVisibleContent && !loadingMainContent && !refreshing);
  const refreshTop = topInset + (announcement.visible ? noticeHeight : 0) + UNIFIED_HEADER_TOTAL_HEIGHT;
  const animatedNoticeHeight = useSharedValue(0);
  useEffect(() => {
    animatedNoticeHeight.value = withTiming(announcement.visible ? noticeHeight : 0, { duration: 260 });
  }, [announcement.visible, noticeHeight, animatedNoticeHeight]);
  const noticeSpacerStyle = useAnimatedStyle(() => ({ height: animatedNoticeHeight.value }));
  const noticeSlideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: animatedNoticeHeight.value - noticeHeight }],
  }));

  if (!isOnline && !isChecking && !hasVisibleContent && !loading) {
    return <OfflineScreen />;
  }
  return (
    <View style={styles.container}>
      <HomeRefreshProgress.Provider value={refreshMotion}>
        {!isOnline && <OfflineBanner />}

        <HomeAmbientBackdrop
          themeConfig={festivalTheme}
          scrollY={scrollY}
          homeRefreshRevision={refreshRevision}
          homeRefreshProgress={refreshProgress}
          homeRefreshActivity={refreshActivity}
          refreshing={pullRefreshing}
        />

        <HomeUnifiedTopHeader
          topInset={topInset}
          selectedCategory={selectedCategory}
          onSelectCategory={handleSelectCategory}
          scrollY={scrollY}
          themeConfig={festivalTheme}
          hideTopBar={usesSharedHeader}
          onRefresh={isOnline && !pullRefreshing ? refreshHome : undefined}
          announcementHeight={animatedNoticeHeight}
          announcement={hasTopBanner ? (
            <Animated.View style={[styles.noticeClip, noticeSpacerStyle]} pointerEvents={announcement.visible ? "auto" : "none"}>
              <Animated.View style={noticeSlideStyle}>
                <View onLayout={handleNoticeLayout}>
                  <HomeAnnouncementBanner
                    config={bannerConfig}
                    scrollY={scrollY}
                    hiddenAfter={noticeHeight}
                    presented={announcement.visible}
                    onDismiss={announcement.dismiss}
                    edgeBackgroundColor={
                      festivalTheme?.enabled
                        ? festivalPalette?.headerTop || festivalTheme.themeAccentColor
                        : undefined
                    }
                  />
                </View>
              </Animated.View>
            </Animated.View>
          ) : undefined}
        />

        <Animated.FlatList
          ref={attachHomeList}
          testID="home-vertical-feed"
          data={sectionData}
          keyExtractor={homeSectionKeyExtractor}
          renderItem={renderSectionItem}
          ListHeaderComponent={
            <View>
              <Animated.View style={noticeSpacerStyle} pointerEvents="none" />
              {festivalTheme?.enabled ? (
                <View style={styles.listHeaderWrap}>
                  <View
                    style={[
                      styles.overscrollFill,
                      {
                        backgroundColor:
                          festivalPalette?.headerTop ||
                          festivalTheme.themeAccentColor ||
                          "#014D52",
                      },
                    ]}
                    pointerEvents="none"
                  />
                  <FestivalHeaderBanner
                    themeConfig={festivalTheme}
                    scrollY={scrollY}
                    contentTopOffset={topInset + (announcement.visible ? noticeHeight : 0) + UNIFIED_HEADER_TOTAL_HEIGHT}
                  />
                </View>
              ) : null}
            </View>
          }
          ListEmptyComponent={loading ? <HomeLoadingSkeleton /> : undefined}
          style={styles.scroll}
          contentContainerStyle={contentContainerStyle}
          showsVerticalScrollIndicator={false}
          onScroll={scrollHandler}
          refreshControl={
            <RefreshControl
              refreshing={pullRefreshing}
              onRefresh={refreshHome}
              enabled={isOnline}
              tintColor="transparent"
              colors={["transparent"]}
              progressBackgroundColor="transparent"
              progressViewOffset={Platform.OS === "android" ? ANDROID_HIDDEN_REFRESH_OFFSET : refreshTop}
            />
          }
          scrollEventThrottle={16}
          initialNumToRender={3}
          maxToRenderPerBatch={3}
          updateCellsBatchingPeriod={50}
          windowSize={5}
          removeClippedSubviews={false}
        />
        {pullRefreshing ? <HomeRefreshIndicator progress={refreshActivity} top={refreshTop + 8} /> : null}
        <AppShowcaseModal />
      </HomeRefreshProgress.Provider>
    </View>
  );
}

export default HomeScreen;

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  listHeaderWrap: {
    position: "relative",
  },
  noticeClip: { overflow: "hidden" },
  overscrollFill: {
    position: "absolute",
    top: -1000,
    left: 0,
    right: 0,
    height: 1000,
    zIndex: -1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
}));

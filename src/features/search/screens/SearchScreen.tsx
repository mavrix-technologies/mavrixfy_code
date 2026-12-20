import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams } from "expo-router";
import { type RefObject, useCallback, useEffect, useRef } from "react";
import {
  Keyboard,
  LayoutAnimation,
  Platform,
  Pressable,
  Text,
  type TextInputInstance,
  UIManager,
  View,
} from "react-native";
import { useSharedValue, withTiming } from "react-native-reanimated";

import AppTopHeader, {
  APP_TOP_HEADER_HEIGHT,
  AppTopHeaderDownloadButton,
  AppTopHeaderProfileButton,
} from "@/components/AppTopHeader";
import { SearchFilterBar } from "../components/SearchFilterBar";
import { getSearchTabIndex } from "../components/searchTabPagerUtils";
import type { ResultFilter } from "@/lib/searchResults";
import { LiquidGlassView } from "@/components/LiquidGlassView";
import OfflineBanner from "@/components/OfflineBanner";
import OfflineScreen from "@/components/OfflineScreen";
import { SearchHeaderField } from "@/components/SearchHeaderField";
import { useAppColors } from "@/contexts/AppearanceContext";
import {
  SearchBrowseSection,
  SearchRecentSection,
  SearchSuggestionsSection,
} from "../components/SearchBrowseSection";
import { SearchResultsSection } from "../components/SearchResultsSection";
import { MainTabSwipeSurface } from "@/features/navigation/MainTabSwipeSurface";
import { useOptionalNavSwipe } from "@/features/navigation/navSwipeContext";
import { useSearchEngine } from "../hooks/useSearchEngine";
import { useStyles } from "../styles/searchStyles";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export function SearchScreen() {
  return <SearchScreenView />;
}

export default SearchScreen;

interface SearchScreenHeaderProps {
  isSearchMode: boolean;
  topInset: number;
  isHeaderElevated: boolean;
  inputRef: RefObject<TextInputInstance | null>;
  query: string;
  resultFilter: ResultFilter;
  scrollProgress: ReturnType<typeof useSharedValue<number>>;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  onCancel: () => void;
  onFocusSearch: () => void;
  onFilterSelect: (filter: ResultFilter) => void;
}

function SearchScreenHeader({
  isSearchMode,
  topInset,
  isHeaderElevated,
  inputRef,
  query,
  resultFilter,
  scrollProgress,
  onChangeText,
  onSubmit,
  onClear,
  onCancel,
  onFocusSearch,
  onFilterSelect,
}: SearchScreenHeaderProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  if (isSearchMode) {
    return (
      <View
        style={[
          styles.activeSearchHeader,
          { paddingTop: topInset + 6 },
          isHeaderElevated && styles.activeSearchHeaderElevated,
        ]}
      >
        <View style={styles.activeSearchBarRow}>
          <View style={styles.activeSearchFieldWrap}>
            <SearchHeaderField
              ref={inputRef}
              value={query}
              onChangeText={onChangeText}
              onSubmit={onSubmit}
              onClear={onClear}
              autoFocus={true}
              placeholder="Search songs, artists, playlists…"
              theme="dark"
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel search"
            onPress={onCancel}
            hitSlop={{ top: 12, bottom: 12, left: 10, right: 10 }}
            style={({ pressed }) => [styles.searchCancelButton, pressed && styles.searchCancelButtonPressed]}
          >
            <Text style={styles.searchCancelText}>Cancel</Text>
          </Pressable>
        </View>

        <View style={styles.headerScopeBarWrap}>
          <SearchFilterBar
            activeKey={resultFilter}
            onSelect={onFilterSelect}
            scrollProgress={scrollProgress}
          />
        </View>
      </View>
    );
  }

  return (
    <>
      <AppTopHeader
        topInset={topInset}
        elevated={isHeaderElevated}
        title="Search"
        left={<AppTopHeaderProfileButton />}
        right={<AppTopHeaderDownloadButton />}
      />
      <View style={[styles.searchBarRow, { paddingTop: topInset + APP_TOP_HEADER_HEIGHT + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search songs, artists, playlists"
          style={({ pressed }) => [styles.searchGlassButton, pressed && styles.searchGlassButtonPressed]}
          onPress={onFocusSearch}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <LiquidGlassView
            style={styles.liquidGlassBar}
            intensity={55}
            borderRadius={24}
          >
            <Ionicons name="search" size={19} color={Colors.darkMode ? "rgba(255, 255, 255, 0.70)" : Colors.subtext} style={styles.searchIcon} />
            <Text style={styles.inactiveSearchText} numberOfLines={1}>
              Search songs, artists, playlists…
            </Text>
          </LiquidGlassView>
        </Pressable>
      </View>
    </>
  );
}

function SearchScreenView() {
  const styles = useStyles();
  const params = useLocalSearchParams<{ q?: string | string[]; name?: string | string[] }>();
  const searchEngine = useSearchEngine(params);
  const inputRef = useRef<TextInputInstance>(null);
  const navSwipe = useOptionalNavSwipe();

  const {
    isOnline,
    topInset,
    query,
    isSearchMode,
    isHeaderElevated,
    showSearchSuggestions,
    showFocusedRecentSearches,
    showBrowse,
    suggestions,
    recentSearches,
    browseCategories,
    resultFilter,
    searchLoading,
    searchError,
    retrySearch,
    searchDisplayQuery,
    submittedQuery,
    songResults,
    artistResults,
    playlistResults,
    handleHeaderScroll,
    handleChangeText,
    handleSubmitSearch,
    handleClear,
    handleActivateSearchMode,
    handleCancelSearchMode,
    handleGenrePress,
    handleSuggestionPress,
    handleSuggestionFillPress,
    handleRecentSearchPress,
    handleMenuSearchQuery,
    handleRemoveRecentSearch,
    handleClearRecentSearches,
    handleResultFilterSelect,
    handleSongResultPress,
    handleArtistPress,
    handlePlaylistPress,
  } = searchEngine;

  const onFocusSearch = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    handleActivateSearchMode();
  }, [handleActivateSearchMode]);

  const scrollProgress = useSharedValue(getSearchTabIndex(resultFilter));
  const showResultsView = Boolean(submittedQuery);

  useEffect(() => {
    if (!showResultsView) {
      scrollProgress.value = withTiming(getSearchTabIndex(resultFilter), { duration: 180 });
      navSwipe?.setInnerPagerBoundary("search", { blockPrev: false, blockNext: false });
    }
  }, [navSwipe, resultFilter, scrollProgress, showResultsView]);

  const handleFilterSelect = useCallback(
    (filter: ResultFilter) => {
      Keyboard.dismiss();
      handleResultFilterSelect(filter);
    },
    [handleResultFilterSelect]
  );

  const onCancelSearch = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    Keyboard.dismiss();
    inputRef.current?.blur();
    handleCancelSearchMode();
  }, [handleCancelSearchMode]);

  if (!isOnline && query.length === 0) {
    return (
      <MainTabSwipeSurface route="search">
        <View style={styles.container}>
          <AppTopHeader
            topInset={topInset}
            elevated={false}
            title="Search"
            left={<AppTopHeaderProfileButton />}
            right={<AppTopHeaderDownloadButton />}
          />
          <OfflineScreen
            message="Search requires an internet connection."
            hideDownloadsButton={false}
          />
        </View>
      </MainTabSwipeSurface>
    );
  }

  return (
    <MainTabSwipeSurface route="search">
      <View style={styles.container}>
        {!isOnline && <OfflineBanner />}

        <SearchScreenHeader
          isSearchMode={isSearchMode}
          topInset={topInset}
          isHeaderElevated={isHeaderElevated}
          inputRef={inputRef}
          query={query}
          resultFilter={resultFilter}
          scrollProgress={scrollProgress}
          onChangeText={handleChangeText}
          onSubmit={handleSubmitSearch}
          onClear={handleClear}
          onCancel={onCancelSearch}
          onFocusSearch={onFocusSearch}
          onFilterSelect={handleFilterSelect}
        />

        {showSearchSuggestions ? (
          <SearchSuggestionsSection
            topInset={topInset}
            headerHeight={isSearchMode ? 0 : undefined}
            suggestions={suggestions}
            onScroll={handleHeaderScroll}
            onSuggestionPress={handleSuggestionPress}
            onSuggestionFillPress={handleSuggestionFillPress}
          />
        ) : showFocusedRecentSearches ? (
          <SearchRecentSection
            topInset={topInset}
            headerHeight={isSearchMode ? 0 : undefined}
            recentSearches={recentSearches}
            onScroll={handleHeaderScroll}
            onRecentSearchPress={handleRecentSearchPress}
            onRemoveRecentSearch={handleRemoveRecentSearch}
            onClearRecentSearches={handleClearRecentSearches}
          />
        ) : showBrowse ? (
          <SearchBrowseSection
            browseCategories={browseCategories}
            onScroll={handleHeaderScroll}
            onGenrePress={handleGenrePress}
          />
        ) : (
          <SearchResultsSection
            topInset={topInset}
            headerHeight={isSearchMode ? 0 : undefined}
            resultFilter={resultFilter}
            onSelectFilter={handleFilterSelect}
            scrollProgress={scrollProgress}
            searchQuery={submittedQuery}
            searchLoading={searchLoading}
            searchError={searchError}
            onRetry={retrySearch}
            searchDisplayQuery={searchDisplayQuery}
            songResults={songResults}
            artistResults={artistResults}
            playlistResults={playlistResults}
            onScroll={handleHeaderScroll}
            onSongPress={handleSongResultPress}
            onArtistPress={handleArtistPress}
            onPlaylistPress={handlePlaylistPress}
            onSearchQuery={handleMenuSearchQuery}
          />
        )}
      </View>
    </MainTabSwipeSurface>
  );
}

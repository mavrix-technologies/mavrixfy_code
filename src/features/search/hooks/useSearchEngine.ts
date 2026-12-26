import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Keyboard, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppTopHeaderScrollElevation } from "@/components/AppTopHeader";
import { useNetwork, useOnReconnect } from "@/contexts/NetworkContext";
import { usePlayerRowActions } from "@/contexts/PlayerContext";
import { FALLBACK_CONTENT_COUNTRY, getCountryDisplayName, useContentCountry } from "@/lib/countryPreferences";
import { logSearch } from "@/lib/analytics";
import { startPerfTrace } from "@/lib/performance";
import { logger } from "@/lib/logger";
import { getBestImageUrl, type Song } from "@/lib/musicData";
import { searchRepository } from "@/lib/searchRepository";
import {
  type ArtistResult,
  type PlaylistResult,
  type ResultFilter,
} from "@/lib/searchResults";
import { searchYouTubeMusic, searchYouTubeSuggestions } from "@/services/youtube/YouTubeMusic";
import {
  addSearchHistoryItem,
  addSongSearchHistoryItem,
  clearSearchHistory,
  getSearchHistory,
  removeSearchHistoryItem,
  subscribeHistoryClear,
} from "@/lib/storage";
import {
  getBrowseCategoriesForCountry,
  getRouteSearchQuery,
  normalizeRecentSearchLabel,
  type RecentSearchItem,
  toRecentSearchItems
} from "../types";

import {
  createInitialSearchState,
  type SearchScreenAction,
  searchScreenReducer,
  type SearchScreenState,
} from "./searchEngineReducer";

export {
  createInitialSearchState, searchScreenReducer, type SearchScreenAction, type SearchScreenState
};

export function useSearchEngine(params: { q?: string | string[]; name?: string | string[] }) {
  const insets = useSafeAreaInsets();
  const { push: routerPush } = useRouter();
  const { isOnline } = useNetwork();
  const { playSong } = usePlayerRowActions();
  const { country } = useContentCountry();

  const routeSearchQuery = getRouteSearchQuery(params);
  const [state, dispatch] = useReducer(
    searchScreenReducer,
    routeSearchQuery,
    createInitialSearchState
  );
  const {
    query,
    results,
    searchDisplayQuery,
    resultFilter,
    searchLoading,
    searchError,
    isSearchMode,
    submittedQuery,
  } = state;
  const [recentSearches, setRecentSearches] = useState<RecentSearchItem[]>([]);
  const [suggestionResult, setSuggestionResult] = useState<{ query: string; items: string[] } | null>(null);
  const historyRevision = useRef(0);

  const {
    isHeaderElevated,
    handleHeaderScroll,
    resetHeaderElevation,
  } = useAppTopHeaderScrollElevation();

  const appliedRouteSearchQueryRef = useRef(routeSearchQuery);
  const activeSearchAbortRef = useRef<AbortController | null>(null);
  const activeSuggestionAbortRef = useRef<AbortController | null>(null);
  const activePrefetchControllersRef = useRef<AbortController[]>([]);
  const prefetchedQueryRef = useRef<string>("");

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const browseCategories = useMemo(() => getBrowseCategoriesForCountry(country), [country]);

  const cancelActiveSearchWork = useCallback(() => {
    activeSearchAbortRef.current?.abort();
    activeSearchAbortRef.current = null;
    activeSuggestionAbortRef.current?.abort();
    activeSuggestionAbortRef.current = null;
    if (activePrefetchControllersRef.current.length > 0) {
      activePrefetchControllersRef.current.forEach((ctrl) => ctrl.abort());
      activePrefetchControllersRef.current = [];
    }
  }, []);

  useEffect(() => subscribeHistoryClear(history => {
    if (history !== "search") return;
    historyRevision.current++;
    cancelActiveSearchWork();
    setRecentSearches([]);
    dispatch({ type: "CLEAR_SEARCH" });
  }), [cancelActiveSearchWork]);

  const performSearch = useCallback(async (searchQuery: string) => {
    if (!searchQuery) return;
    cancelActiveSearchWork();
    const controller = new AbortController();
    activeSearchAbortRef.current = controller;
    dispatch({ type: "SET_SEARCH_LOADING", loading: true });
    const searchTrace = startPerfTrace("search_results_load", { filter: resultFilter });
    let outcome = "error";
    let resultsCount = 0;
    try {
      const results = await searchYouTubeMusic(searchQuery, resultFilter, controller.signal, country);
      if (!controller.signal.aborted) {
        resultsCount =
          results.songs.length +
          results.artists.length +
          results.playlists.length +
          results.albums.length;
        outcome = "youtube";
        logSearch(searchQuery, resultsCount);
        dispatch({ type: "SEARCH_SUCCESS", results, displayQuery: searchQuery });
        // Silently warm sibling tabs in the background so swiping to Artists or
        // Playlists renders instantaneously from searchYouTubeMusic's cache.
        const prefetchKey = `${country}:${searchQuery.trim().toLowerCase()}`;
        if (prefetchedQueryRef.current !== prefetchKey && resultFilter !== "all") {
          prefetchedQueryRef.current = prefetchKey;
          const siblingFilters: ResultFilter[] = (["songs", "artists", "playlists"] as const)
            .filter((tab) => tab !== resultFilter);
          activePrefetchControllersRef.current = siblingFilters.map((tab) => {
            const prefetchController = new AbortController();
            void searchYouTubeMusic(searchQuery, tab, prefetchController.signal, country).catch(() => {});
            return prefetchController;
          });
        }
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      logger.warn("[Search] Primary YouTube search failed:", error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      const shouldRetryFallbackRegion =
        country !== FALLBACK_CONTENT_COUNTRY &&
        !/timed out|timeout|network|failed to fetch|offline|429|rate.?limit/i.test(errorMessage);
      // 1. Retry once with FALLBACK_CONTENT_COUNTRY if YouTube rejected the region gl (HTTP 400).
      // Skip on timeouts/network errors so we fall through to searchRepository immediately.
      if (shouldRetryFallbackRegion) {
        try {
          const retried = await searchYouTubeMusic(searchQuery, resultFilter, controller.signal, FALLBACK_CONTENT_COUNTRY);
          if (!controller.signal.aborted) {
            resultsCount =
              retried.songs.length +
              retried.artists.length +
              retried.playlists.length +
              retried.albums.length;
            outcome = "youtube_fallback_region";
            logSearch(searchQuery, resultsCount);
            dispatch({ type: "SEARCH_SUCCESS", results: retried, displayQuery: searchQuery });
            return;
          }
        } catch (retryError) {
          if (controller.signal.aborted) return;
          logger.warn("[Search] Fallback-region YouTube search failed:", retryError);
        }
      }
      // 2. Fall back to the multi-catalog repository (JioSaavn / iTunes / Spotify)
      // so users never hit a dead "Could not load songs." screen on transient errors.
      try {
        const fallback = await searchRepository(searchQuery, resultFilter, controller.signal);
        if (controller.signal.aborted) return;
        const hasFallbackResults =
          fallback.songs.length > 0 ||
          fallback.artists.length > 0 ||
          fallback.playlists.length > 0 ||
          fallback.albums.length > 0;
        if (hasFallbackResults) {
          resultsCount =
            fallback.songs.length +
            fallback.artists.length +
            fallback.playlists.length +
            fallback.albums.length;
          outcome = "catalog_fallback";
          logSearch(searchQuery, resultsCount);
          dispatch({ type: "SEARCH_SUCCESS", results: fallback, displayQuery: searchQuery });
          return;
        }
      } catch (fallbackError) {
        if (controller.signal.aborted) return;
        logger.warn("[Search] Fallback catalog search failed:", fallbackError);
      }
      if (!controller.signal.aborted) {
        outcome = "failed";
        dispatch({ type: "SEARCH_FAILED", displayQuery: searchQuery });
      }
    } finally {
      void searchTrace.then((trace) =>
        trace.stop({ results_count: resultsCount }, { outcome: controller.signal.aborted ? "aborted" : outcome })
      );
      if (activeSearchAbortRef.current === controller) activeSearchAbortRef.current = null;
    }
  }, [cancelActiveSearchWork, country, resultFilter]);

  const [trackedCountry, setTrackedCountry] = useState(country);
  if (trackedCountry !== country) {
    setTrackedCountry(country);
    setSuggestionResult(null);
  }

  useEffect(() => {
    void performSearch(submittedQuery);
    return cancelActiveSearchWork;
  }, [performSearch, submittedQuery, cancelActiveSearchWork]);

  const handleChangeText = useCallback((text: string) => {
    if (text === query) return;
    cancelActiveSearchWork();
    dispatch({ type: "SET_QUERY", query: text });
  }, [cancelActiveSearchWork, query]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!isSearchMode || submittedQuery || !trimmed || !isOnline) {
      activeSuggestionAbortRef.current?.abort();
      activeSuggestionAbortRef.current = null;
      return;
    }

    const controller = new AbortController();
    activeSuggestionAbortRef.current?.abort();
    activeSuggestionAbortRef.current = controller;

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const next = await searchYouTubeSuggestions?.(trimmed, controller.signal, country);
          if (!controller.signal.aborted && Array.isArray(next)) {
            setSuggestionResult({ query: trimmed, items: next });
          }
        } catch {
          if (!controller.signal.aborted) {
            setSuggestionResult({ query: trimmed, items: [] });
          }
        } finally {
          if (activeSuggestionAbortRef.current === controller) {
            activeSuggestionAbortRef.current = null;
          }
        }
      })();
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
      if (activeSuggestionAbortRef.current === controller) {
        activeSuggestionAbortRef.current = null;
      }
    };
  }, [country, isOnline, isSearchMode, query, submittedQuery]);

  const suggestionQuery = query.trim();
  const suggestions = isSearchMode && !submittedQuery && isOnline && suggestionQuery && suggestionResult?.query === suggestionQuery
    ? suggestionResult.items
    : [];

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const revision = historyRevision.current;

      void getSearchHistory()
        .then((items) => {
          if (isActive && revision === historyRevision.current) {
            setRecentSearches(toRecentSearchItems(items));
          }
        })
        .catch(() => undefined);

      return () => {
        isActive = false;
      };
    }, [])
  );

  useOnReconnect(useCallback(() => {
    void performSearch(submittedQuery);
  }, [performSearch, submittedQuery]));

  const rememberRecentSearch = useCallback((label: string) => {
    const normalized = normalizeRecentSearchLabel(label);
    if (!normalized) return;

    setRecentSearches((prev) => {
      const nextItem: RecentSearchItem = {
        id: `q_${encodeURIComponent(normalized.toLowerCase()).slice(0, 100)}`,
        label: normalized,
        type: "query",
        icon: "time-outline",
      };
      const filtered = prev.filter(
        (item) => item.label.toLowerCase() !== normalized.toLowerCase()
      );
      return [nextItem, ...filtered].slice(0, 12);
    });

    void addSearchHistoryItem(normalized)
      .then((items) => setRecentSearches(toRecentSearchItems(items)))
      .catch(() => undefined);
  }, []);

  const selectQuery = useCallback((raw: string, resetFilter = false) => {
    const next = normalizeRecentSearchLabel(raw);
    if (!next) return;
    cancelActiveSearchWork();
    resetHeaderElevation();
    Keyboard.dismiss();
    rememberRecentSearch(next);
    dispatch({ type: "SELECT_QUERY", query: next, resetFilter });
    if (next === submittedQuery && (!resetFilter || resultFilter === "songs")) void performSearch(next);
  }, [cancelActiveSearchWork, performSearch, rememberRecentSearch, resetHeaderElevation, resultFilter, submittedQuery]);

  useEffect(() => {
    if (!routeSearchQuery || routeSearchQuery === appliedRouteSearchQueryRef.current) return;
    appliedRouteSearchQueryRef.current = routeSearchQuery;
    selectQuery(routeSearchQuery);
  }, [routeSearchQuery, selectQuery]);

  const handleGenrePress = useCallback((genre: string) => {
    const regionName = getCountryDisplayName(country);
    const localizedQuery = genre.toLowerCase().includes(regionName.toLowerCase())
      ? genre
      : `${genre} ${regionName}`;
    selectQuery(localizedQuery);
  }, [country, selectQuery]);
  const handleMenuSearchQuery = useCallback((value: string) => selectQuery(value, true), [selectQuery]);
  const handleRecentSearchPress = useCallback((item: RecentSearchItem) => {
    if (item.type === "song" && item.song) {
      playSong(item.song, [item.song]);
      void addSongSearchHistoryItem(item.song)
        .then(items => setRecentSearches(toRecentSearchItems(items)))
        .catch(() => undefined);
      return;
    }
    selectQuery(item.label);
  }, [playSong, selectQuery]);

  const handleRemoveRecentSearch = useCallback((id: string) => {
    setRecentSearches((prev) => prev.filter((item) => item.id !== id));
    void removeSearchHistoryItem(id)
      .then((items) => setRecentSearches(toRecentSearchItems(items)))
      .catch(() => undefined);
  }, []);

  const handleClearRecentSearches = useCallback(() => {
    void clearSearchHistory()
      .then(items => setRecentSearches(toRecentSearchItems(items)))
      .catch(() => undefined);
  }, []);

  const handleResultFilterSelect = useCallback((filter: ResultFilter) => {
    if (filter === resultFilter) return;
    cancelActiveSearchWork();
    resetHeaderElevation();
    dispatch({ type: "SET_RESULT_FILTER", filter });
  }, [cancelActiveSearchWork, resetHeaderElevation, resultFilter]);

  const handleSubmitSearch = useCallback(() => selectQuery(query), [query, selectQuery]);

  const handleClear = useCallback(() => {
    cancelActiveSearchWork();
    dispatch({ type: "CLEAR_SEARCH" });
  }, [cancelActiveSearchWork]);

  const handleActivateSearchMode = useCallback(() => {
    resetHeaderElevation();
    dispatch({ type: "ACTIVATE_SEARCH_MODE" });
  }, [resetHeaderElevation]);

  const handleCancelSearchMode = useCallback(() => {
    cancelActiveSearchWork();
    resetHeaderElevation();
    dispatch({ type: "CANCEL_SEARCH_MODE" });
  }, [cancelActiveSearchWork, resetHeaderElevation]);

  const {
    songs: songResults,
    artists: artistResults,
    playlists: playlistResults,
  } = results;

  const trimmedQuery = query.trim();
  const showSearchSuggestions = isSearchMode && !submittedQuery && trimmedQuery.length > 0;
  const showFocusedRecentSearches = isSearchMode && !submittedQuery && trimmedQuery.length === 0;
  const showBrowse = !isSearchMode && trimmedQuery.length === 0;
  const handleSuggestionPress = useCallback((suggestion: string) => selectQuery(suggestion), [selectQuery]);
  const handleSuggestionFillPress = useCallback((suggestion: string) => {
    cancelActiveSearchWork();
    dispatch({ type: "SET_QUERY", query: suggestion });
  }, [cancelActiveSearchWork]);
  const handleSongResultPress = useCallback(
    (song: Song) => {
      const activeQueue = songResults.length > 0 ? songResults : [song];
      playSong(song, activeQueue);
      void addSongSearchHistoryItem(song)
        .then((items) => setRecentSearches(toRecentSearchItems(items)))
        .catch(() => undefined);
    },
    [playSong, songResults]
  );

  const handleArtistPress = useCallback(
    (artist: ArtistResult) => {
      routerPush(
        {
          pathname: "/artist/[id]",
          params: {
            id: artist.id,
            name: artist.name,
            image: getBestImageUrl(artist.image),
          },
        },
        {
          withAnchor: true,
          dangerouslySingular: () => "artist-profile",
        }
      );
    },
    [routerPush]
  );

  const handlePlaylistPress = useCallback(
    (playlist: PlaylistResult, meta: string) => {
      const isSpotify = playlist.id.startsWith("pl_") || playlist.id.startsWith("sp_");
      const isYouTube = playlist.id.startsWith("youtube_");
      routerPush(
        {
          pathname: "/playlist/[id]",
          params: {
            id: String(playlist.id).trim(),
            jiosaavn: String(!isYouTube),
            youtube: String(isYouTube),
            spotify: String(isSpotify),
            firestore: "false",
            link: playlist.url || "",
            title: playlist.name,
            description: playlist.description || meta,
            cover: getBestImageUrl(playlist.image),
            songCount: String(Math.max(0, playlist.songCount || 0)),
          },
        },
        {
          withAnchor: true,
          dangerouslySingular: () => "playlist-details",
        }
      );
    },
    [routerPush]
  );


  return {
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
    retrySearch: () => void performSearch(submittedQuery),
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
  };
}

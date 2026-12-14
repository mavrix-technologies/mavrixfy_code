import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Keyboard, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppTopHeaderScrollElevation } from "@/components/AppTopHeader";
import { useNetwork, useOnReconnect } from "@/contexts/NetworkContext";
import { usePlayerRowActions } from "@/contexts/PlayerContext";
import { getBestImageUrl, type Song } from "@/lib/musicData";
import {
  type ArtistResult,
  type PlaylistResult,
  type ResultFilter,
} from "@/lib/searchResults";
import { searchYouTubeMusic } from "@/services/youtube/YouTubeMusic";
import {
  addSearchHistoryItem,
  addSongSearchHistoryItem,
  clearSearchHistory,
  getSearchHistory,
  removeSearchHistoryItem,
  subscribeHistoryClear,
} from "@/lib/storage";
import {
  getRouteSearchQuery,
  normalizeRecentSearchLabel,
  type RecentSearchItem,
  STITCH_BROWSE_CATEGORIES,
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
  const historyRevision = useRef(0);

  const {
    isHeaderElevated,
    handleHeaderScroll,
    resetHeaderElevation,
  } = useAppTopHeaderScrollElevation();

  const appliedRouteSearchQueryRef = useRef(routeSearchQuery);
  const activeSearchAbortRef = useRef<AbortController | null>(null);

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const browseCategories = STITCH_BROWSE_CATEGORIES;

  const cancelActiveSearchWork = useCallback(() => {
    activeSearchAbortRef.current?.abort();
    activeSearchAbortRef.current = null;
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
    try {
      const results = await searchYouTubeMusic(searchQuery, resultFilter, controller.signal);
      if (!controller.signal.aborted) dispatch({ type: "SEARCH_SUCCESS", results, displayQuery: searchQuery });
    } catch {
      if (!controller.signal.aborted) dispatch({ type: "SEARCH_FAILED", displayQuery: searchQuery });
    } finally {
      if (activeSearchAbortRef.current === controller) activeSearchAbortRef.current = null;
    }
  }, [cancelActiveSearchWork, resultFilter]);

  useEffect(() => {
    void performSearch(submittedQuery);
    return cancelActiveSearchWork;
  }, [performSearch, submittedQuery, cancelActiveSearchWork]);

  const handleChangeText = useCallback((text: string) => {
    if (text === query) return;
    cancelActiveSearchWork();
    dispatch({ type: "SET_QUERY", query: text });
  }, [cancelActiveSearchWork, query]);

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

  const handleGenrePress = useCallback((genre: string) => selectQuery(genre), [selectQuery]);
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

  const showFocusedRecentSearches = isSearchMode && !submittedQuery;
  const showBrowse = !isSearchMode && query.trim().length === 0;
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
    showFocusedRecentSearches,
    showBrowse,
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

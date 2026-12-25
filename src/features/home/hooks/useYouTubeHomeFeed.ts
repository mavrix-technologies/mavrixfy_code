import { useCallback, useEffect, useState } from "react";
import { useFocusEffect } from "expo-router";
import { AppState } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useNetwork } from "@/contexts/NetworkContext";
import { getAccountScope, isCurrentAccount } from "@/lib/accountScope";
import { useContentCountry } from "@/lib/countryPreferences";
import type { Song } from "@/lib/musicData";
import { getRecentlyPlayed, subscribeHistoryClear } from "@/lib/storage";
import { clearYouTubeHomeCache, isYouTubeSong, youTubeAvailable } from "@/services/youtube/YouTubeMusic";
import { readHomeFeedCache, recommendationsCacheKey, writeHomeFeedCache } from "./homeFeedCache";
import { getYouTubeHomeRecommendations, type YouTubeRecommendationFeed } from "@/services/youtube/YouTubeHomeRecommendations";

const HOME_STALE_MS = 20 * 60 * 1000;

function subscribeHomeCacheHydration(
  account: string,
  country: string,
  generation: number,
  queryClient: ReturnType<typeof useQueryClient>,
  onHydrated: (state: { account: string; country: string; generation: number }) => void
): () => void {
  const controller = new AbortController();
  const accountScope = getAccountScope();
  const homeKey = ["youtube-home", account, country, accountScope.generation];

  void readHomeFeedCache<YouTubeRecommendationFeed>(recommendationsCacheKey(account, country))
    .then(cached => {
      if (!controller.signal.aborted && isCurrentAccount(accountScope) && cached && !queryClient.getQueryData(homeKey)) {
        queryClient.setQueryData(homeKey, cached.data, { updatedAt: cached.at });
      }
    })
    .catch(() => {})
    .finally(() => {
      if (!controller.signal.aborted && isCurrentAccount(accountScope)) {
        onHydrated({ account, country, generation });
      }
    });

  return () => {
    controller.abort();
  };
}

export function useYouTubeHomeFeed() {
  const { user } = useAuth();
  const { isOnline } = useNetwork();
  const { country } = useContentCountry();
  const account = user?.id || "guest";
  const queryClient = useQueryClient();
  const [history, setHistory] = useState<{ account: string; seeds: Song[] }>();
  const scope = getAccountScope();
  const [cacheReady, setCacheReady] = useState<{ account: string; country: string; generation: number }>();
  const [focused, setFocused] = useState(false);
  const [appActive, setAppActive] = useState(() => (AppState?.currentState ?? "active") === "active");
  useEffect(() => {
    const subscription = AppState?.addEventListener?.("change", state => {
      setAppActive(state === "active");
    });
    return () => subscription?.remove?.();
  }, []);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    let active = true;
    const refreshHistory = () => {
      const historyScope = getAccountScope();
      if (historyScope.generation !== scope.generation) return;
      void getRecentlyPlayed().then(items => {
        if (!active || !isCurrentAccount(historyScope)) return;
        const seeds = items.filter(item => item.type === "song" && item.data &&
          typeof item.data.id === "string" && typeof item.data.artist === "string" && isYouTubeSong(item.data))
          .sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 20).map(item => item.data as Song);
        setHistory(previous => previous?.account === account &&
          previous.seeds.map(song => song.id).join(",") === seeds.map(song => song.id).join(",")
          ? previous : { account, seeds });
      }).catch(() => { if (active && isCurrentAccount(historyScope)) setHistory({ account, seeds: [] }); });
    };
    refreshHistory();
    return () => { active = false; setFocused(false); };
  }, [account, scope.generation]));
  useEffect(() => subscribeHistoryClear(history => {
    if (history === "listening") setHistory({ account, seeds: [] });
  }), [account]);
  const seeds = history?.account === account ? history.seeds : undefined;
  const hydrated = cacheReady?.account === account && cacheReady.country === country && cacheReady.generation === scope.generation;
  const queryKey = ["youtube-home", account, country, scope.generation];
  const home = useQuery({
    queryKey,
    queryFn: ({ signal }) => {
      const existing = queryClient.getQueryState?.(queryKey);
      const lastAt = Math.max(existing?.dataUpdatedAt ?? 0, existing?.errorUpdatedAt ?? 0);
      if (lastAt > 0 && Date.now() - lastAt >= HOME_STALE_MS) {
        clearYouTubeHomeCache("home");
      }
      return getYouTubeHomeRecommendations(seeds || [], signal, partial => {
        if (!signal.aborted) queryClient.setQueryData(queryKey, (previous: typeof partial | undefined) => previous ?? partial);
      }, country);
    },
    // History feeds the next explicit refresh, without replacing visible shelves
    // or creating a new network request when returning from a playlist.
    placeholderData: (previous, previousQuery) => previousQuery?.queryKey[1] === account &&
      previousQuery?.queryKey[2] === country && previousQuery?.queryKey[3] === scope.generation ? previous : undefined,
    enabled: youTubeAvailable() && isOnline && hydrated && seeds !== undefined,
    staleTime: HOME_STALE_MS,
    gcTime: 30 * 60 * 1000,
    retry: 1,
    refetchInterval: query => {
      if (!focused || !hydrated || !isOnline || !youTubeAvailable() || !appActive || seeds === undefined) return false;
      const lastAt = Math.max(query.state.dataUpdatedAt, query.state.errorUpdatedAt);
      if (!lastAt) return false;
      const remaining = HOME_STALE_MS - (Date.now() - lastAt);
      return remaining <= 0 ? 500 : remaining;
    },
    refetchOnReconnect: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });
  useEffect(
    () => subscribeHomeCacheHydration(account, country, scope.generation, queryClient, setCacheReady),
    [account, country, scope.generation, queryClient]
  );
  useEffect(() => {
    if (home.data && !home.isFetching && home.isSuccess && !home.isPlaceholderData)
      void writeHomeFeedCache(recommendationsCacheKey(account, country), home.data, home.dataUpdatedAt);
  }, [account, country, home.data, home.dataUpdatedAt, home.isFetching, home.isSuccess, home.isPlaceholderData]);
  return { ...home, country };
}

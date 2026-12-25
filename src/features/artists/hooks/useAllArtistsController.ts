import { ArtistCard, getAllPopularArtists, searchArtists } from "@/data/providers/ArtistProvider";
import { triggerImpact } from "@/lib/haptics";
import { getBestImageUrl } from "@/lib/musicData";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const SEARCH_DEBOUNCE_MS = 300;

export function useAllArtistsController() {
  const { push: routerPush } = useRouter();

  const [query, setQuery] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState("All");
  const [popular, setPopular] = useState<ArtistCard[]>([]);
  const [searchResults, setSearchResults] = useState<ArtistCard[]>([]);
  const [loadingPopular, setLoadingPopular] = useState(true);
  const [loadingSearch, setLoadingSearch] = useState(false);

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const selectedArtistsRef = useRef<Map<string, ArtistCard> | null>(null);
  if (selectedArtistsRef.current === null) {
    selectedArtistsRef.current = new Map<string, ArtistCard>();
  }

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchIdRef = useRef(0);
  const navigatingRef = useRef(false);

  const clearArtistSearch = useCallback(() => {
    setSearchResults([]);
    setLoadingSearch(false);
  }, []);

  const startArtistSearch = useCallback(() => {
    setLoadingSearch(true);
  }, []);

  const finishArtistSearch = useCallback((id: number, results: ArtistCard[]) => {
    if (searchIdRef.current !== id) return;
    setSearchResults(results);
    setLoadingSearch(false);
  }, []);

  useEffect(() => {
    let active = true;
    getAllPopularArtists()
      .then((data) => { if (active) setPopular(data); })
      .catch(() => { if (active) setPopular([]); })
      .finally(() => { if (active) setLoadingPopular(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const id = ++searchIdRef.current;
    const controller = new AbortController();
    const trimmed = query.trim();
    if (!trimmed) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      clearArtistSearch();
      return;
    }
    startArtistSearch();
    debounceRef.current = setTimeout(async () => {
      try {
        if (searchIdRef.current !== id) return;
        const results = await searchArtists(trimmed, controller.signal);
        if (searchIdRef.current === id) {
          finishArtistSearch(id, results);
        }
      } catch {
        finishArtistSearch(id, []);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      controller.abort();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [clearArtistSearch, finishArtistSearch, query, startArtistSearch]);

  const toggleSelect = useCallback((artist: ArtistCard) => {
    void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(artist.id)) next.delete(artist.id);
      else next.add(artist.id);
      return next;
    });
    const nextArtists = new Map(selectedArtistsRef.current!);
    if (nextArtists.has(artist.id)) nextArtists.delete(artist.id);
    else nextArtists.set(artist.id, artist);
    selectedArtistsRef.current = nextArtists;
  }, []);

  const openArtist = useCallback(
    (artist: ArtistCard) => {
      if (navigatingRef.current) return;
      navigatingRef.current = true;
      void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
      const img = artist.image?.length ? getBestImageUrl(artist.image) : "";
      routerPush(
        { pathname: "/artist/[id]", params: { id: artist.id, name: artist.name, image: img } },
        { withAnchor: true, dangerouslySingular: () => "artist-profile" }
      );
      setTimeout(() => {
        navigatingRef.current = false;
      }, 600);
    },
    [routerPush]
  );

  const handleCardPress = useCallback(
    (artist: ArtistCard) => {
      if (selectMode) toggleSelect(artist);
      else openArtist(artist);
    },
    [selectMode, toggleSelect, openArtist]
  );

  const handleCardLongPress = useCallback((artist: ArtistCard) => {
    void triggerImpact(Haptics.ImpactFeedbackStyle.Medium);
    setSelectMode(true);
    setSelectedIds(new Set([artist.id]));
    selectedArtistsRef.current = new Map([[artist.id, artist]]);
  }, []);

  const cancelSelect = useCallback(() => {
    void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    setSelectMode(false);
    setSelectedIds(new Set());
    selectedArtistsRef.current = new Map();
  }, []);

  const handleHeaderToggleSelect = useCallback(() => {
    if (selectMode) cancelSelect();
    else setSelectMode(true);
  }, [selectMode, cancelSelect]);

  const openMix = useCallback(() => {
    const selected = Array.from(selectedArtistsRef.current!.values());
    if (selected.length === 0) return;
    void triggerImpact(Haptics.ImpactFeedbackStyle.Medium);
    const ids = selected.map((a) => a.id).join(",");
    const names = selected.map((a) => a.name).join(",");
    const images = selected.map((a) => getBestImageUrl(a.image)).join(",");
    routerPush({ pathname: "/artist-mix", params: { ids, names, images } });
  }, [routerPush]);

  const handleClearQuery = useCallback(() => {
    setQuery("");
  }, []);

  const availableLanguages = useMemo(() => {
    const langs = new Set<string>(["All"]);
    for (const a of popular) {
      if (a.dominantLanguage) {
        const titleCase =
          a.dominantLanguage.charAt(0).toUpperCase() + a.dominantLanguage.slice(1).toLowerCase();
        langs.add(titleCase);
      }
    }
    return Array.from(langs);
  }, [popular]);

  const baseList = query.trim() ? searchResults : popular;
  const displayList = useMemo(() => {
    if (selectedLanguage === "All" || query.trim()) return baseList;
    return baseList.filter(
      (a) => a.dominantLanguage?.toLowerCase() === selectedLanguage.toLowerCase()
    );
  }, [baseList, selectedLanguage, query]);

  const isSearching = query.trim().length > 0;
  const showLoader = isSearching ? loadingSearch : loadingPopular;

  return {
    query,
    setQuery,
    handleClearQuery,
    selectedLanguage,
    setSelectedLanguage,
    popular,
    selectMode,
    selectedIds,
    availableLanguages,
    displayList,
    isSearching,
    showLoader,
    handleCardPress,
    handleCardLongPress,
    cancelSelect,
    handleHeaderToggleSelect,
    openMix,
  };
}

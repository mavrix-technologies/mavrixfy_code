import Ionicons from "@expo/vector-icons/Ionicons";
import BottomSheet,{
BottomSheetBackdrop,
BottomSheetFlatList,
type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import { ImpactFeedbackStyle } from "expo-haptics";
import { Image } from "expo-image";
import {
forwardRef,
memo,
useCallback,
useImperativeHandle,
useMemo,
useRef,
useState,
} from "react";
import {
ActivityIndicator,
Pressable,
StyleSheet,
Text,
TextInput,
View,
} from "react-native";

import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { useLikedSongs,usePlayerBrowse } from "@/contexts/PlayerContext";
import { getCatalogSongs,searchCatalog } from "@/lib/catalogService";
import { triggerImpact } from "@/lib/haptics";
import { Song } from "@/lib/musicData";
import { getApiUrl } from "@/lib/query-client";
import { showGlobalToast } from "@/utils/globalToast";

import { type AddSongsBottomSheetRef } from "@/lib/addSongsSheetRef";
import { parseApiSong } from "@/lib/searchRepository";
export type { AddSongsBottomSheetRef };

const AddSongsBottomSheet = memo(
  forwardRef<AddSongsBottomSheetRef, object>((_, ref) => {
  const Colors = useAppColors();
  const s = useS();
    const sheetRef = useRef<BottomSheet>(null);
    const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [isSheetMounted, setIsSheetMounted] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [loading, setLoading] = useState(false);
    const [songs, setSongs] = useState<Song[]>([]);

    const { likedSongIds, isLiked, toggleLike } = useLikedSongs();
    const { playSong } = usePlayerBrowse();

    const loadInitialSongs = useCallback(async () => {
      try {
        setLoading(true);
        const catalog = await getCatalogSongs().catch(() => []);
        
        // Fetch trending songs from API for suggestion list
        const apiUrl = getApiUrl().replace(/\/+$/, "");
        const res = await fetch(`${apiUrl}/api/search/songs?query=trending hindi songs&limit=50`).catch(
          () => null
        );
        let apiSongs: Song[] = [];
        if (res && res.ok) {
          const json = await res.json().catch(() => null);
          const results = json?.data?.results || json?.results || json?.data || [];
          if (Array.isArray(results)) {
            apiSongs = results.flatMap((item: any) => {
              const parsed = parseApiSong(item);
              return parsed ? [parsed] : [];
            });
          }
        }

        // Deduplicate songs by id
        const merged = [...catalog];
        const seen = new Set(catalog.map((s) => s.id));
        for (const s of apiSongs) {
          if (!seen.has(s.id)) {
            seen.add(s.id);
            merged.push(s);
          }
        }

        setSongs(merged);
      } catch {
        // Keep current
      } finally {
        setLoading(false);
      }
    }, []);

    const expandSheet = useCallback(() => {
      setIsSheetMounted(true);
      void loadInitialSongs();
      setTimeout(() => {
        sheetRef.current?.snapToIndex(0);
      }, 50);
    }, [loadInitialSongs]);

    const closeSheet = useCallback(() => {
      setIsSheetMounted(false);
      setSearchQuery("");
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        expand: expandSheet,
        collapse: closeSheet,
        close: closeSheet,
      }),
      [closeSheet, expandSheet]
    );

    const snapPoints = useMemo(() => ["85%"], []);

    const performSearch = async (query: string) => {
      if (!query.trim()) {
        void loadInitialSongs();
        return;
      }

      try {
        setLoading(true);
        const qTerm = query.trim();

        // 1. Server catalog search
        const catalogResults = await searchCatalog(qTerm).catch(() => []);

        // 2. JioSaavn song search
        const apiUrl = getApiUrl().replace(/\/+$/, "");
        const res = await fetch(
          `${apiUrl}/api/search/songs?query=${encodeURIComponent(qTerm)}&limit=100`
        ).catch(() => null);

        let apiSongs: Song[] = [];
        if (res && res.ok) {
          const json = await res.json().catch(() => null);
          const results = json?.data?.results || json?.results || json?.data || [];
          if (Array.isArray(results)) {
            apiSongs = results.flatMap((item: any) => {
              const parsed = parseApiSong(item);
              return parsed ? [parsed] : [];
            });
          }
        }

        // Combine & deduplicate
        const merged = [...catalogResults];
        const seen = new Set(catalogResults.map((s) => s.id));
        for (const s of apiSongs) {
          if (!seen.has(s.id)) {
            seen.add(s.id);
            merged.push(s);
          }
        }

        setSongs(merged);
      } catch {
        // Keep existing
      } finally {
        setLoading(false);
      }
    };

    const handleSearchTextChange = (text: string) => {
      setSearchQuery(text);
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
      searchTimeoutRef.current = setTimeout(() => {
        void performSearch(text);
      }, 300);
    };

    const renderBackdrop = useCallback(
      (props: BottomSheetBackdropProps) => (
        <BottomSheetBackdrop
          {...props}
          appearsOnIndex={0}
          disappearsOnIndex={-1}
          pressBehavior="close"
        />
      ),
      []
    );

    const isSongLiked = useCallback(
      (songId: string) =>
        isLiked ? isLiked(songId) : Array.isArray(likedSongIds) ? (likedSongIds as string[]).includes(songId) : false,
      [isLiked, likedSongIds]
    );

    const handleToggleAdd = (song: Song) => {
      void triggerImpact(ImpactFeedbackStyle.Medium);
      const currentlyLiked = isSongLiked(song.id);
      toggleLike(song);
      showGlobalToast(currentlyLiked ? "Removed from Liked Songs" : "Added to Liked Songs");
    };

    const renderSongItem = ({ item }: { item: Song }) => {
      const liked = isSongLiked(item.id);
      return (
        <Pressable
          style={s.songRow}
          onPress={() => {
            void triggerImpact(ImpactFeedbackStyle.Light);
            playSong(item);
          }}
        >
          <Image
            source={{ uri: item.coverUrl }}
            style={s.artwork}
            contentFit="cover"
            transition={200}
          />
          <View style={s.songMeta}>
            <Text style={s.songTitle} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={s.songArtist} numberOfLines={1}>
              {item.artist}
            </Text>
          </View>

          <Pressable
            style={[s.addBtn, liked && s.addBtnActive]}
            onPress={(e) => {
              e.stopPropagation();
              handleToggleAdd(item);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={liked ? `Remove ${item.title} from liked songs` : `Add ${item.title} to liked songs`}
          >
            <Ionicons
              name={liked ? "checkmark" : "add"}
              size={20}
              color={liked ? Colors.onPrimaryFill : Colors.text}
            />
          </Pressable>
        </Pressable>
      );
    };

    if (!isSheetMounted) {
      return null;
    }

    return (
      <BottomSheet
        ref={sheetRef}
        index={0}
        snapPoints={snapPoints}
        animateOnMount
        enablePanDownToClose
        enableDynamicSizing={false}
        backdropComponent={renderBackdrop}
        backgroundStyle={s.sheetBackground}
        handleIndicatorStyle={s.handleIndicator}
        onClose={closeSheet}
        style={{ zIndex: 999 }}
      >
        <View style={s.container}>
          {/* Header */}
          <View style={s.header}>
            <Text style={s.headerTitle}>Add songs</Text>
            <Pressable style={s.closeBtn} onPress={closeSheet} hitSlop={8}>
              <Ionicons name="close" size={22} color={Colors.text} />
            </Pressable>
          </View>

          {/* Search Bar */}
          <View style={s.searchContainer}>
            <Ionicons name="search" size={18} color={Colors.darkMode ? "#8A8A8A" : Colors.subtext} style={s.searchIcon} />
            <TextInput
              style={s.searchInput}
              placeholder="Search songs or artists..."
              placeholderTextColor={Colors.darkMode ? "#8A8A8A" : Colors.subtext}
              value={searchQuery}
              onChangeText={handleSearchTextChange}
              autoCorrect={false}
            />
            {searchQuery ? (
              <Pressable onPress={() => handleSearchTextChange("")} hitSlop={6}>
                <Ionicons name="close-circle" size={18} color={Colors.darkMode ? "#8A8A8A" : Colors.subtext} />
              </Pressable>
            ) : null}
          </View>

          {/* Section Header */}
          <Text style={s.sectionHeader}>
            {searchQuery.trim() ? "Search results" : "Suggested songs"}
          </Text>

          {/* Song List */}
          {loading ? (
            <View style={s.centerContainer}>
              <ActivityIndicator size="small" color={Colors.primary} />
            </View>
          ) : songs.length === 0 ? (
            <View style={s.centerContainer}>
              <Text style={s.emptyText}>
                {searchQuery ? "No songs found" : "No suggestions available"}
              </Text>
            </View>
          ) : (
            <BottomSheetFlatList
              data={songs}
              keyExtractor={(item) => item.id}
              renderItem={renderSongItem}
              contentContainerStyle={s.listContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      </BottomSheet>
    );
  })
);

AddSongsBottomSheet.displayName = "AddSongsBottomSheet";

export default AddSongsBottomSheet;

const useS = createThemedStyles(Colors => StyleSheet.create({
  sheetBackground: {
    backgroundColor: Colors.darkMode ? "#181C24" : Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  handleIndicator: {
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.28)" : Colors.cardBorderStrong,
    width: 36,
    height: 4,
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    marginBottom: 8,
  },
  headerTitle: {
    color: Colors.text,
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.08)" : Colors.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.background,
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: Colors.text,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  sectionHeader: {
    color: Colors.darkMode ? "#A0AEC0" : Colors.subtext,
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 12,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  listContent: {
    paddingBottom: 40,
  },
  songRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.darkMode ? "rgba(255, 255, 255, 0.06)" : Colors.cardBorder,
  },
  artwork: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: Colors.darkMode ? "#242C38" : Colors.surface,
  },
  songMeta: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  songTitle: {
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    marginBottom: 3,
  },
  songArtist: {
    color: Colors.darkMode ? "#8A8A8A" : Colors.subtext,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.12)" : Colors.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnActive: {
    backgroundColor: Colors.primaryFill,
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyText: {
    color: Colors.darkMode ? "#8A8A8A" : Colors.subtext,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
}));

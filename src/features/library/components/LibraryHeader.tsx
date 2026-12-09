import { NavLikedIcon } from "@/components/OfficialNavIcons";
import LiquidGlassChip from "@/components/LiquidGlassChip";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { LiquidGlassView } from "@/components/LiquidGlassView";
import { type FollowedArtist } from "@/lib/followedArtists";
import type { SavedCollection } from "@/lib/savedCollections";
import Ionicons from "@expo/vector-icons/Ionicons";
import { memo } from "react";
import { Pressable,StyleSheet,Text,View } from "react-native";
import { ArtistRow } from "./ArtistRow";
import { SavedCollectionRow } from "./SavedCollectionRow";

export type Filter = "playlists" | "artists" | "favorite" | null;
export type ViewMode = "list" | "grid";

interface LibraryHeaderProps {
  topPadding: number;
  filter: Filter;
  viewMode: ViewMode;
  likedSongCount: number;
  followedArtists: FollowedArtist[];
  savedCollections: SavedCollection[];
  onSelectFilter: (filter: Filter) => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onOpenLikedSongs: () => void;
  onOpenArtist: (artist: FollowedArtist) => void;
  onBrowseArtists: () => void;
  onOpenSavedCollection: (collection: SavedCollection) => void;
}

export const LibraryHeader = memo(function LibraryHeader({
  topPadding,
  filter,
  viewMode,
  likedSongCount,
  followedArtists,
  savedCollections,
  onSelectFilter,
  onChangeViewMode,
  onOpenLikedSongs,
  onOpenArtist,
  onBrowseArtists,
  onOpenSavedCollection,
}: LibraryHeaderProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const showArtistsSection = filter === null || filter === "artists";
  const showSavedSection = filter !== "artists";

  return (
    <View style={[styles.headerBlock, { paddingTop: topPadding }]}>
      {/* Filter Chips & View Mode Toggle */}
      <View style={styles.controlsRow}>
        <View style={styles.filterChips}>
          <LiquidGlassChip
            label="Playlists"
            active={filter === "playlists"}
            onPress={() => onSelectFilter(filter === "playlists" ? null : "playlists")}
          />
          <LiquidGlassChip
            label="Artists"
            active={filter === "artists"}
            onPress={() => onSelectFilter(filter === "artists" ? null : "artists")}
          />
        </View>
        <LiquidGlassView borderRadius={12} glassStyle="clear" intensity={35} style={styles.viewToggle}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="List view"
            accessibilityState={{ selected: viewMode === "list" }}
            style={[styles.toggleBtn, viewMode === "list" && styles.toggleBtnActive]}
            onPress={() => onChangeViewMode("list")}
          >
            <Ionicons
              name="list"
              size={18}
              color={viewMode === "list" ? Colors.primary : Colors.subtext}
            />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Grid view"
            accessibilityState={{ selected: viewMode === "grid" }}
            style={[styles.toggleBtn, viewMode === "grid" && styles.toggleBtnActive]}
            onPress={() => onChangeViewMode("grid")}
          >
            <Ionicons
              name="grid"
              size={18}
              color={viewMode === "grid" ? Colors.primary : Colors.subtext}
            />
          </Pressable>
        </LiquidGlassView>
      </View>

      {/* Elegant Liked Songs Card */}
      <Pressable
        style={({ pressed }) => [styles.likedCard, pressed && styles.likedCardPressed]}
        android_ripple={{ color: Colors.subtext }}
        onPress={onOpenLikedSongs}
      >
        <LiquidGlassView
          pointerEvents="none"
          borderRadius={16}
          glassStyle="regular"
          intensity={50}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.likedContent}>
          <NavLikedIcon size={28} color={Colors.primary} isFocused />
          <View style={styles.likedTextSection}>
            <Text style={styles.likedTitle}>Liked Songs</Text>
            <Text style={styles.likedSubtitle}>{likedSongCount.toLocaleString()} songs</Text>
          </View>
        </View>
        <View style={styles.likedPlayBtn}>
          <Ionicons name="play" size={18} color={Colors.onPrimaryFill} style={{ marginLeft: 2 }} />
        </View>
      </Pressable>

      {/* Followed Artists Section - Minimalist */}
      {showArtistsSection && followedArtists.length > 0 ? (
        <View style={styles.artistsSection}>
          <Text style={styles.sectionTitle}>Following</Text>
          {followedArtists.map((artist) => (
            <ArtistRow key={artist.id} artist={artist} onPress={onOpenArtist} />
          ))}
        </View>
      ) : null}

      {showSavedSection && savedCollections.length > 0 ? (
        <View style={styles.artistsSection}>
          <Text style={styles.sectionTitle}>Saved Collections</Text>
          {savedCollections.map((collection) => (
            <SavedCollectionRow key={collection.id} collection={collection} onPress={onOpenSavedCollection} />
          ))}
        </View>
      ) : null}
    </View>
  );
});

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  headerBlock: {
    paddingHorizontal: 20,
    paddingBottom: 18,
  },
  controlsRow: {
    marginTop: 8,
    marginBottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  filterChips: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  viewToggle: {
    flexDirection: "row",
    backgroundColor: "transparent",
    borderRadius: 12,
    padding: 3,
    gap: 2,
    overflow: "hidden",
  },
  toggleBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleBtnActive: {
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.14)" : "rgba(255, 255, 255, 0.85)",
  },
  likedCard: {
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "transparent",
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  likedCardPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }],
  },
  likedContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    flex: 1,
  },
  likedTextSection: {
    flex: 1,
  },
  likedTitle: {
    color: Colors.text,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.3,
    fontFamily: "Inter_700Bold",
  },
  likedSubtitle: {
    color: Colors.darkMode ? "#8E99A8" : Colors.subtext,
    fontSize: 12.5,
    lineHeight: 16,
    marginTop: 2,
    fontFamily: "Inter_400Regular",
  },
  likedPlayBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryFill,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
  artistsSection: {
    marginTop: 28,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
    fontFamily: "Inter_700Bold",
    marginBottom: 14,
  },
}));

import AppTopHeader,{
APP_TOP_HEADER_HEIGHT,
AppTopHeaderIconButton,
AppTopHeaderProfileButton,
useAppTopHeaderScrollElevation,
} from "@/components/AppTopHeader";
import { NavSearchIcon } from "@/components/OfficialNavIcons";
import OfflineBanner from "@/components/OfflineBanner";
import SongRowSkeleton from "@/components/SongRowSkeleton";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { useNetwork } from "@/contexts/NetworkContext";
import { useLikedSongs } from "@/contexts/PlayerContext";
import { type FollowedArtist } from "@/lib/followedArtists";
import { getSavedCollections, type SavedCollection } from "@/lib/savedCollections";
import { triggerImpact } from "@/lib/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import React,{ useCallback,useMemo,useState } from "react";
import { FlatList,RefreshControl,StyleSheet,Text,View,type ListRenderItemInfo } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CreatePlaylistModal } from "../components/CreatePlaylistModal";
import { CreatePlaylistListItem,CreatePlaylistTile } from "../components/CreatePlaylistTile";
import { LibraryFooter } from "../components/LibraryFooter";
import {
Filter,
LibraryHeader,
ViewMode,
} from "../components/LibraryHeader";
import { PlaylistGridItem } from "../components/PlaylistGridItem";
import {
DisplayPlaylist,
PlaylistListItem,
} from "../components/PlaylistListItem";
import { useLibraryData } from "../hooks/useLibraryData";
import { MainTabSwipeSurface } from "@/features/navigation/MainTabSwipeSurface";

type CreateTileItem = { id: "__library_create_tile__"; isCreateTile: true };
type LibraryListItem = DisplayPlaylist | CreateTileItem;

const CREATE_TILE_ID = "__library_create_tile__";

function isCreateTileItem(item: LibraryListItem): item is CreateTileItem {
  return (item as CreateTileItem).isCreateTile === true;
}

const LibraryEmptyState = React.memo(({ onAddPress }: { onAddPress: () => void }) => {
  const Colors = useAppColors();
  const styles = useStyles();
  return (
  <View style={styles.emptyState}>
    <Ionicons name="albums-outline" size={40} color={Colors.subtext} />
    <Text style={styles.emptyTitle}>No playlists yet</Text>
    <View style={styles.emptyButton}>
      <Text style={styles.emptyButtonText} onPress={onAddPress}>
        Create Playlist
      </Text>
    </View>
  </View>
);
});
LibraryEmptyState.displayName = "LibraryEmptyState";

const LibraryTopActions = React.memo(function LibraryTopActions({ onSearch, onCreate }: {
  onSearch: () => void; onCreate: () => void;
}) {
  const Colors = useAppColors();
  const styles = useStyles();
  return <View style={styles.topHeaderActions}>
    <AppTopHeaderIconButton variant="glass" customIcon={<NavSearchIcon size={20} color={Colors.darkMode ? "#F8FBF9" : Colors.text} />}
      accessibilityLabel="Search library" onPress={onSearch} haptic={false} />
    <AppTopHeaderIconButton variant="glass" iconName="add" accessibilityLabel="Create playlist" onPress={onCreate}
      iconSize={26} iconColor={Colors.darkMode ? "#F8FBF9" : Colors.text} haptic={true} />
  </View>;
});

export function LibraryScreen() {
  const Colors = useAppColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { isOnline } = useNetwork();
  const { likedSongsCount } = useLikedSongs();
  const [filter, setFilter] = useState<Filter>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [savedCollections, setSavedCollections] = useState<SavedCollection[]>([]);
  const { isHeaderElevated, handleHeaderScroll } = useAppTopHeaderScrollElevation();

  const {
    playlists,
    followedArtists,
    isLoading,
    refreshing,
    showCreateModal,
    setShowCreateModal,
    newPlaylistName,
    setNewPlaylistName,
    newPlaylistDescription,
    setNewPlaylistDescription,
    selectedImage,
    isUploadingImage,
    resetCreateModal,
    handleRefresh,
    handleSelectImage,
    handleCreatePlaylist,
    handleDeletePlaylist,
  } = useLibraryData();

  const topInset = insets.top;

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void getSavedCollections()
        .then((items) => { if (active) setSavedCollections(items); })
        .catch(() => { if (active) setSavedCollections([]); });
      return () => { active = false; };
    }, [])
  );

  const handleAddPress = useCallback(() => {
    void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    setShowCreateModal(true);
  }, [setShowCreateModal]);

  const openLibrarySearch = useCallback(() => {
    void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    router.navigate("/(tabs)/search");
  }, []);

  const openLikedSongs = useCallback(() => {
    void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    router.navigate("/(tabs)/liked-songs");
  }, []);

  const openLibraryPlaylist = useCallback((playlist: DisplayPlaylist) => {
    void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: "/playlist/[id]",
      params: {
        id: playlist.id,
        firestore: playlist.isFirestore ? "true" : "false",
        jiosaavn: "false",
        title: playlist.name,
        description: playlist.description || "",
        cover: playlist.coverUrl || "",
        songCount: String(playlist.songs?.length || 0),
      },
    });
  }, []);

  const openArtistProfile = useCallback((artist: FollowedArtist) => {
    void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: "/artist/[id]",
      params: { id: artist.id, name: artist.name, image: artist.image },
    });
  }, []);

  const openSavedCollection = useCallback((collection: SavedCollection) => {
    void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    if (collection.route === "artist-mix") {
      router.push({ pathname: "/artist-mix", params: collection.params });
      return;
    }
    router.push({ pathname: "/playlist/[id]", params: { ...collection.params, id: collection.params.id || "" } });
  }, []);

  const openBrowseArtists = useCallback(() => {
    void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    router.push("/artists");
  }, []);

  const openDownloads = useCallback(() => {
    void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    router.push("/downloaded-songs");
  }, []);

  const totalTrackCount = useMemo(
    () =>
      playlists.reduce((count, playlist) => {
        return count + (playlist.songs?.length || 0);
      }, 0),
    [playlists]
  );

  const listData = useMemo<LibraryListItem[]>(() => {
    if (filter === "artists") return [];

    return [
      ...playlists,
      { id: CREATE_TILE_ID, isCreateTile: true },
    ];
  }, [playlists, filter]);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<LibraryListItem>) => {
      if (isCreateTileItem(item)) {
        if (viewMode === "grid") {
          return <CreatePlaylistTile onPress={handleAddPress} />;
        }
        return <CreatePlaylistListItem onPress={handleAddPress} />;
      }
      if (viewMode === "grid") {
        return (
          <PlaylistGridItem
            item={item}
            onPress={openLibraryPlaylist}
            onLongPress={handleDeletePlaylist}
          />
        );
      }
      return (
        <PlaylistListItem
          item={item}
          onPress={openLibraryPlaylist}
          onLongPress={handleDeletePlaylist}
        />
      );
    },
    [viewMode, handleAddPress, openLibraryPlaylist, handleDeletePlaylist]
  );

  const keyExtractor = useCallback(
    (item: LibraryListItem) =>
      isCreateTileItem(item) ? item.id : `${item.id}-${item.isFirestore ? "cloud" : "local"}`,
    []
  );

  const headerActions = useMemo(() => (
    <LibraryTopActions onSearch={openLibrarySearch} onCreate={handleAddPress} />
  ), [openLibrarySearch, handleAddPress]);

  const listHeader = useMemo(
    () => (
      <LibraryHeader
        topPadding={topInset + APP_TOP_HEADER_HEIGHT + 12}
        filter={filter}
        viewMode={viewMode}
        likedSongCount={likedSongsCount}
        followedArtists={followedArtists}
        savedCollections={savedCollections}
        onSelectFilter={setFilter}
        onChangeViewMode={setViewMode}
        onOpenLikedSongs={openLikedSongs}
        onOpenArtist={openArtistProfile}
        onBrowseArtists={openBrowseArtists}
        onOpenSavedCollection={openSavedCollection}
      />
    ),
    [
      topInset,
      filter,
      viewMode,
      likedSongsCount,
      followedArtists,
      savedCollections,
      openLikedSongs,
      openArtistProfile,
      openBrowseArtists,
      openSavedCollection,
    ]
  );

  const listFooter = useMemo(
    () => (
      <LibraryFooter
        totalTrackCount={totalTrackCount}
        playlistCount={playlists.length}
        onNavigateDownloads={openDownloads}
      />
    ),
    [totalTrackCount, playlists.length, openDownloads]
  );


  return (isLoading && playlists.length === 0 ? (
    <MainTabSwipeSurface route="library">
      <View style={styles.container}>
        <LinearGradient
          colors={[Colors.backgroundGradientStart, Colors.background, Colors.background]}
          style={StyleSheet.absoluteFillObject}
        />
        <AppTopHeader
          topInset={topInset}
          elevated={false}
          title="Your Library"
          left={<AppTopHeaderProfileButton />}
          leftWidth={88}
          rightWidth={88}
          right={headerActions}
        />
        <View style={[styles.listContent, { paddingTop: topInset + APP_TOP_HEADER_HEIGHT + 16, paddingHorizontal: 16 }]}>
          <SongRowSkeleton count={6} />
        </View>
      </View>
    </MainTabSwipeSurface>
  ) : (
    <MainTabSwipeSurface route="library">
    <View style={styles.container}>
      <LinearGradient
        colors={[Colors.backgroundGradientStart, Colors.background, Colors.background]}
        style={StyleSheet.absoluteFillObject}
      />
      {!isOnline && <OfflineBanner />}

      <FlatList
        key={viewMode}
        data={listData}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        numColumns={viewMode === "grid" ? 2 : 1}
        columnWrapperStyle={viewMode === "grid" ? styles.gridColumn : undefined}
        style={styles.scrollView}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={<LibraryEmptyState onAddPress={handleAddPress} />}
        ListFooterComponent={listFooter}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
            progressViewOffset={topInset + APP_TOP_HEADER_HEIGHT}
          />
        }
        onScroll={handleHeaderScroll}
        scrollEventThrottle={16}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        removeClippedSubviews={false}
      />

      <AppTopHeader
        topInset={topInset}
        elevated={isHeaderElevated}
        title="Your Library"
        left={<AppTopHeaderProfileButton />}
        leftWidth={88}
        rightWidth={88}
        right={headerActions}
      />

      <CreatePlaylistModal
        visible={showCreateModal}
        name={newPlaylistName}
        description={newPlaylistDescription}
        selectedImage={selectedImage}
        isUploadingImage={isUploadingImage}
        onChangeName={setNewPlaylistName}
        onChangeDescription={setNewPlaylistDescription}
        onSelectImage={handleSelectImage}
        onSubmit={handleCreatePlaylist}
        onClose={resetCreateModal}
      />
    </View>
    </MainTabSwipeSurface>
  ));}

export default LibraryScreen;

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingScreen: {
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: {
    color: Colors.subtext,
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  scrollView: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 214,
  },
  topHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  gridColumn: {
    paddingHorizontal: 20,
    justifyContent: "space-between",
  },
  emptyState: {
    marginTop: 40,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  emptyTitle: {
    color: Colors.text,
    fontSize: 20,
    letterSpacing: -0.3,
    fontFamily: "Inter_700Bold",
  },
  emptyButton: {
    marginTop: 12,
    borderRadius: 24,
    backgroundColor: Colors.primaryFill,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  emptyButtonText: {
    color: Colors.black,
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
}));

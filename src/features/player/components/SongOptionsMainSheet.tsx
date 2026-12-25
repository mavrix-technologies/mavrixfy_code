import DownloadButton from "@/components/DownloadButton";
import { useAppColors } from "@/contexts/AppearanceContext";
import type { Song } from "@/lib/musicData";
import Ionicons from "@expo/vector-icons/Ionicons";
import { MusicArtwork } from "@/components/MusicArtwork";
import { useCallback } from "react";
import {
FlatList,
Platform,
Pressable,
Text,
View,
} from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import { useStyles } from "../styles/songOptionsStyles";
import {
type SongOptionMenuItem,
MainMenuOptionRow,
} from "./SongOptionsSubComponents";

export interface SongOptionsMainSheetProps {
  song: Song;
  menuItems: SongOptionMenuItem[];
  canShowDownload: boolean;
  bottomPad: number;
  androidSheetSwipeGesture: any;
  onDismiss: () => void;
}

export function SongOptionsMainSheet({
  song,
  menuItems,
  canShowDownload,
  bottomPad,
  androidSheetSwipeGesture,
  onDismiss,
}: SongOptionsMainSheetProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const renderItem = useCallback(
    ({ item }: { item: SongOptionMenuItem }) => <MainMenuOptionRow item={item} />,
    []
  );

  return (
    <View style={styles.root}>
      {Platform.OS === "android" && (
        <Pressable
          style={styles.backdrop}
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="Dismiss options"
        >
          <View pointerEvents="none" />
        </Pressable>
      )}
      <View style={styles.sheet}>
        <GestureDetector gesture={androidSheetSwipeGesture}>
          <View style={styles.headerContent}>
            <View style={styles.grabber} />
            <View style={styles.songHeader}>
              {song.coverUrl ? (
                <MusicArtwork
                  recyclingKey={`options-${song.id}`}
                  uri={song.coverUrl}
                  size={64}
                  style={styles.artwork}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.artwork, styles.artworkFallback]}>
                  <Ionicons name="musical-note" size={22} color={Colors.darkMode ? "#AFAFAF" : Colors.subtext} />
                </View>
              )}
              <View style={styles.songText}>
                <Text style={styles.songTitle} numberOfLines={1}>{song.title}</Text>
                <Text style={styles.songSubtitle} numberOfLines={1}>
                  {song.artist || "Unknown Artist"}
                  {song.album ? ` • ${song.album}` : ""}
                </Text>
              </View>
            </View>
          </View>
        </GestureDetector>

        <View style={styles.divider} />

        <FlatList
          data={menuItems}
          keyExtractor={(item) => item.label}
          renderItem={renderItem}
          style={styles.menu}
          contentContainerStyle={[styles.menuContent, { paddingBottom: bottomPad }]}
          showsVerticalScrollIndicator={false}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={5}
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
          ListHeaderComponent={
            canShowDownload ? (
              <DownloadButton song={song} size={22} showLabel={true} />
            ) : undefined
          }
        />
      </View>
    </View>
  );
}

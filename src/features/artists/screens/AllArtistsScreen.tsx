import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { ArtistCard } from "@/data/providers/ArtistProvider";
import { safeGoBack } from "@/utils/navigation";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback, useMemo } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AllArtistsFloatingMixBar } from "../components/AllArtistsFloatingMixBar";
import { AllArtistsHeader } from "../components/AllArtistsHeader";
import { AllArtistsSearch } from "../components/AllArtistsSearch";
import { ArtistLanguageFilters } from "../components/ArtistLanguageFilters";
import { ArtistProfileCard } from "../components/ArtistProfileCard";
import { useAllArtistsController } from "../hooks/useAllArtistsController";

const NUM_COLUMNS = 3;
const HORIZONTAL_PAD = 16;
const GAP = 14;
const keyExtractor = (item: ArtistCard) => `artist-grid-${item.id}`;

export function AllArtistsScreen() {
  const Colors = useAppColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const c = useAllArtistsController();

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Math.max(120, insets.bottom + 100);
  const floatingBarBottom = Platform.OS === "web" ? 16 : Math.max(72, insets.bottom + 64);
  const cardWidth = Math.floor(
    (width - HORIZONTAL_PAD * 2 - GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS
  );

  const renderCard = useCallback(
    ({ item }: { item: ArtistCard }) => (
      <ArtistProfileCard
        artist={item}
        cardWidth={cardWidth}
        isSelected={c.selectedIds.has(item.id)}
        selectMode={c.selectMode}
        onPress={c.handleCardPress}
        onLongPress={c.handleCardLongPress}
      />
    ),
    [cardWidth, c.handleCardPress, c.handleCardLongPress, c.selectedIds, c.selectMode]
  );

  const listEmpty = useMemo(() => {
    if (c.showLoader) return undefined;
    return (
      <View style={styles.center}>
        <Ionicons name="person-outline" size={48} color={Colors.darkMode ? "rgba(255,255,255,0.2)" : Colors.subtext} />
        <Text style={styles.emptyTitle}>
          {c.isSearching ? `No artists found for "${c.query}"` : "No artists found"}
        </Text>
        <Text style={styles.emptySubtitle}>Try searching for another name or keyword</Text>
      </View>
    );
  }, [c.showLoader, c.isSearching, c.query, styles, Colors]);

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <AllArtistsHeader
        selectMode={c.selectMode}
        selectedCount={c.selectedIds.size}
        totalCount={c.popular.length}
        onBack={c.selectMode ? c.cancelSelect : safeGoBack}
        onToggleSelect={c.handleHeaderToggleSelect}
      />
      <AllArtistsSearch query={c.query} onChangeText={c.setQuery} onClear={c.handleClearQuery} />
      {!c.isSearching && c.availableLanguages.length > 1 && (
        <ArtistLanguageFilters
          languages={c.availableLanguages}
          selectedLanguage={c.selectedLanguage}
          onSelectLanguage={c.setSelectedLanguage}
        />
      )}
      {c.selectMode && (
        <View style={styles.hintWrap}>
          <Ionicons name="information-circle-outline" size={14} color={Colors.darkMode ? "rgba(255,255,255,0.4)" : Colors.subtext} />
          <Text style={styles.selectHint}>Tap artists to select and create a personalized mix</Text>
        </View>
      )}
      {c.showLoader ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={c.displayList}
          renderItem={renderCard}
          keyExtractor={keyExtractor}
          numColumns={NUM_COLUMNS}
          columnWrapperStyle={styles.row}
          contentContainerStyle={[
            styles.gridContent,
            { paddingHorizontal: HORIZONTAL_PAD, paddingBottom: bottomInset },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={5}
          removeClippedSubviews={Platform.OS === "android"}
          ListEmptyComponent={listEmpty}
        />
      )}
      {c.selectMode && (
        <AllArtistsFloatingMixBar bottom={floatingBarBottom} count={c.selectedIds.size} onPress={c.openMix} />
      )}
    </View>
  );
}

const useStyles = createThemedStyles((Colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    hintWrap: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      marginBottom: 10,
      paddingHorizontal: 20,
    },
    selectHint: {
      color: Colors.darkMode ? "rgba(255, 255, 255, 0.45)" : Colors.subtext,
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
    },
    gridContent: { paddingTop: 4, paddingBottom: 140 },
    row: { gap: 14, marginBottom: 18 },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 80,
      gap: 10,
      paddingHorizontal: 32,
    },
    emptyTitle: {
      color: Colors.text,
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      textAlign: "center",
    },
    emptySubtitle: {
      color: Colors.darkMode ? "rgba(255, 255, 255, 0.4)" : Colors.subtext,
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
    },
  })
);

export default AllArtistsScreen;

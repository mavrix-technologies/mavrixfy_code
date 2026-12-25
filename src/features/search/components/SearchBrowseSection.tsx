import AdMobNativeVideo from "@/components/AdMobNativeVideo";
import { useAppColors } from "@/contexts/AppearanceContext";
import { createChillLightAmbientColor } from "@/lib/colorMath";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import React,{ useCallback } from "react";
import {
FlatList,
Pressable,
ScrollView,
Text,
View,
} from "react-native";
import { useStyles } from "../styles/searchStyles";
import {
type BrowseCategory,
type RecentSearchItem,
CARD_ROTATION_PATTERN,
} from "../types";

export function BrowseCategoryCard({
  category,
  index,
  onPress,
}: {
  category: BrowseCategory;
  index: number;
  onPress: (title: string) => void;
}) {
  const Colors = useAppColors();
  const styles = useStyles();
  const handlePress = useCallback(() => onPress(category.title), [category.title, onPress]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Browse ${category.title}`}
      accessibilityHint={`Search ${category.title} music`}
      style={({ pressed }) => [
        styles.browseCard,
        {
          backgroundColor: Colors.darkMode
            ? category.color
            : createChillLightAmbientColor(category.color, Colors.surface, {
                chromaMix: 0.25,
                tintLightness: 0.56,
              }),
        },
        pressed && styles.browseCardPressed,
      ]}
      onPress={handlePress}
    >
      <Text style={styles.browseCardTitle}>{category.title}</Text>
      {category.imageUrl ? (
        <Image
          source={{ uri: category.imageUrl }}
          style={[
            styles.browseCardImage,
            { transform: [{ rotate: `${CARD_ROTATION_PATTERN[index % CARD_ROTATION_PATTERN.length]}deg` }] },
          ]}
          contentFit="cover"
          transition={100}
        />
      ) : (
        <View
          style={[
            styles.browseCardImage,
            {
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(255,255,255,0.16)",
              borderRadius: 12,
              transform: [{ rotate: `${CARD_ROTATION_PATTERN[index % CARD_ROTATION_PATTERN.length]}deg` }],
            },
          ]}
        >
          <Ionicons
            name={category.icon || "musical-notes-outline"}
            size={34}
            color="rgba(255,255,255,0.9)"
          />
        </View>
      )}
    </Pressable>
  );
}

export interface SearchBrowseSectionProps {
  browseCategories: BrowseCategory[];
  onScroll: (event: any) => void;
  onGenrePress: (genreName: string) => void;
}

export const SearchBrowseSection = React.memo(function SearchBrowseSection({
  browseCategories,
  onScroll,
  onGenrePress,
}: SearchBrowseSectionProps) {
  const styles = useStyles();
  return (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={[styles.content, { paddingBottom: 146 }]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}
    >
      <AdMobNativeVideo />

      <View style={styles.browseSection}>
        <Text style={styles.browseTitle}>Browse all</Text>
        <View style={styles.browseGridList}>
          {browseCategories.filter((_, index) => index % 2 === 0).map((category, row) => (
            <View key={category.id} style={styles.browseGridRow}>
              <BrowseCategoryCard category={category} index={row * 2} onPress={onGenrePress} />
              {browseCategories[row * 2 + 1] ? (
                <BrowseCategoryCard
                  category={browseCategories[row * 2 + 1]}
                  index={row * 2 + 1}
                  onPress={onGenrePress}
                />
              ) : null}
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
});

export interface SearchRecentSectionProps {
  topInset: number;
  headerHeight?: number;
  recentSearches: RecentSearchItem[];
  onScroll: (event: any) => void;
  onRecentSearchPress: (item: RecentSearchItem) => void;
  onRemoveRecentSearch: (id: string) => void;
  onClearRecentSearches: () => void;
}

export const SearchRecentSection = React.memo(function SearchRecentSection({
  topInset,
  headerHeight,
  recentSearches,
  onScroll,
  onRecentSearchPress,
  onRemoveRecentSearch,
  onClearRecentSearches,
}: SearchRecentSectionProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const renderItem = useCallback(
    ({ item }: { item: RecentSearchItem }) => (
      <Pressable
        key={item.id}
        accessibilityRole="button"
        accessibilityLabel={item.subtitle ? `${item.label}, ${item.subtitle}` : item.label}
        accessibilityHint={item.type === "song" ? "Double tap to play song" : "Double tap to search again"}
        style={({ pressed }) => [styles.recentRow, pressed && styles.recentRowPressed]}
        onPress={() => onRecentSearchPress(item)}
      >
        {item.imageUrl ? (
          <Image
            source={{ uri: item.imageUrl }}
            style={[styles.recentThumb, item.type === "artist" && styles.recentThumbRound]}
            contentFit="cover"
            transition={100}
          />
        ) : (
          <View style={[styles.recentThumb, styles.recentThumbRound, styles.recentThumbFallback]}>
            <Ionicons name={item.icon ?? "search"} size={24} color={Colors.subtext} />
          </View>
        )}
        <View style={styles.recentInfo}>
          <Text style={styles.recentLabel} numberOfLines={1}>{item.label}</Text>
          {item.subtitle ? (
            <Text style={styles.recentSubtitle} numberOfLines={1}>{item.subtitle}</Text>
          ) : null}
        </View>
        <Pressable
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${item.label} from recent searches`}
          style={styles.recentActionBtn}
          onPress={(e) => { e.stopPropagation(); onRemoveRecentSearch(item.id); }}
        >
          <Ionicons name="close" size={18} color={Colors.subtext} />
        </Pressable>
      </Pressable>
    ),
    [Colors, onRecentSearchPress, onRemoveRecentSearch, styles]
  );

  return (
    <FlatList
      style={styles.scrollView}
      contentContainerStyle={[
        styles.content,
        { paddingTop: headerHeight ?? topInset + 64, paddingBottom: 146 },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}
      data={recentSearches}
      keyExtractor={(item) => item.id}
      initialNumToRender={12}
      maxToRenderPerBatch={10}
      windowSize={5}
      ListHeaderComponent={<Text style={styles.recentTitle}>Recent searches</Text>}
      ListFooterComponent={recentSearches.length ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear recent searches" style={styles.recentRow} onPress={onClearRecentSearches}>
          <Text style={styles.recentLabel}>Clear recent searches</Text>
        </Pressable>
      ) : undefined}
      ListEmptyComponent={
        <View style={styles.recentEmpty}>
          <Ionicons name="search-outline" size={34} color={Colors.subtext} />
          <Text style={styles.recentEmptyText}>No recent searches</Text>
        </View>
      }
      renderItem={renderItem}
    />
  );
});

export interface SearchSuggestionsSectionProps {
  topInset: number;
  headerHeight?: number;
  suggestions: string[];
  onScroll: (event: any) => void;
  onSuggestionPress: (suggestion: string) => void;
  onSuggestionFillPress: (suggestion: string) => void;
}

export const SearchSuggestionsSection = React.memo(function SearchSuggestionsSection({
  topInset,
  headerHeight,
  suggestions,
  onScroll,
  onSuggestionPress,
  onSuggestionFillPress,
}: SearchSuggestionsSectionProps) {
  const Colors = useAppColors();
  const styles = useStyles();

  const renderItem = useCallback(
    ({ item }: { item: string }) => (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item}
        accessibilityHint="Double tap to search"
        style={({ pressed }) => [styles.suggestionRow, pressed && styles.recentRowPressed]}
        onPress={() => onSuggestionPress(item)}
      >
        <View style={styles.suggestionIconWrap}>
          <Ionicons name="search" size={18} color={Colors.subtext} />
        </View>
        <View style={styles.recentInfo}>
          <Text style={styles.recentLabel} numberOfLines={1}>{item}</Text>
        </View>
        <Pressable
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Fill search with ${item}`}
          style={styles.recentActionBtn}
          onPress={(e) => {
            e.stopPropagation();
            onSuggestionFillPress(item);
          }}
        >
          <Ionicons name="arrow-up" size={18} color={Colors.subtext} style={styles.suggestionFillIcon} />
        </Pressable>
      </Pressable>
    ),
    [Colors.subtext, onSuggestionFillPress, onSuggestionPress, styles]
  );

  return (
    <FlatList
      style={styles.scrollView}
      contentContainerStyle={[
        styles.content,
        { paddingTop: headerHeight ?? topInset + 64, paddingBottom: 146 },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}
      data={suggestions}
      keyExtractor={(item) => item}
      initialNumToRender={12}
      maxToRenderPerBatch={10}
      windowSize={5}
      renderItem={renderItem}
    />
  );
});

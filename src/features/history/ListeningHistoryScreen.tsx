import LiquidGlassChip from "@/components/LiquidGlassChip";
import { NativeStackHeader } from "@/components/NativeStackHeader";
import { SearchHeaderField } from "@/components/SearchHeaderField";
import SongRow from "@/components/SongRow";
import { useAuth } from "@/contexts/AuthContext";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { getAccountScope, isCurrentAccount } from "@/lib/accountScope";
import { getRecentlyPlayed, subscribeHistoryClear, type RecentlyPlayedItem } from "@/lib/storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, StyleSheet, Text, View, type ListRenderItemInfo } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { filterListeningHistory, historySong } from "./listeningHistory";

const historyKeyExtractor = (item: RecentlyPlayedItem) => item.id;

export function ListeningHistoryScreen() {
  const Colors = useAppColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const scope = getAccountScope();
  const [data, setData] = useState<{ owner: string | null; generation: number; items: RecentlyPlayedItem[] } | null>(null);
  const [query, setQuery] = useState("");
  const [days, setDays] = useState(0);
  const [error, setError] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    const owner = getAccountScope();
    if (owner.accountId !== (user?.id ?? null)) return;
    let cleared = false;
    const unsubscribe = subscribeHistoryClear(history => {
      if (history !== "listening" || !isCurrentAccount(owner)) return;
      cleared = true;
      setData({ owner: owner.accountId, generation: owner.generation, items: [] });
    });
    setData(null); setError(false); setQuery("");
    void getRecentlyPlayed().then(items => {
      if (active && !cleared && isCurrentAccount(owner)) setData({ owner: owner.accountId, generation: owner.generation, items });
    }).catch(() => { if (active && !cleared && isCurrentAccount(owner)) setError(true); });
    return () => { active = false; unsubscribe(); };
  }, [user?.id]));
  const expectedOwner = user?.id ?? null;
  const items = useMemo(() => data?.owner === scope.accountId && data?.owner === expectedOwner && data.generation === scope.generation ? data.items : [], [data, scope.accountId, scope.generation, expectedOwner]);
  const filtered = useMemo(() => filterListeningHistory(items, query, days), [items, query, days]);
  const queue = useMemo(() => filtered.map(historySong), [filtered]);
  const bottomPadding = Math.max(150, insets.bottom + 126);
  const contentContainerStyle = useMemo(() => ({ paddingBottom: bottomPadding }), [bottomPadding]);
  const renderHistoryItem = useCallback(
    ({ item, index }: ListRenderItemInfo<RecentlyPlayedItem>) => (
      <SongRow
        song={queue[index]}
        queue={queue}
        queueKey="listening-history"
        subtitle={`${historySong(item).artist} · ${new Date(item.lastPlayed).toLocaleString()}`}
      />
    ),
    [queue]
  );
  return <View style={styles.screen}>
    <NativeStackHeader title="Listening history" />
    <View style={styles.controls}>
      <Text style={styles.note}>Recent saved songs · latest play per song</Text>
      <SearchHeaderField
        value={query}
        onChangeText={setQuery}
        onClear={() => setQuery("")}
        placeholder="Song, artist, or date (YYYY-MM-DD)"
        accessibilityLabel="Search listening history"
        theme={Colors.darkMode ? "dark" : "light"}
      />
      <View style={styles.filters}>{[[0, "All saved"], [7, "7 days"], [30, "30 days"]].map(([value, label]) => (
        <LiquidGlassChip
          key={value}
          label={String(label)}
          active={days === value}
          onPress={() => setDays(Number(value))}
        />
      ))}</View>
    </View>
    <FlatList data={filtered} keyExtractor={historyKeyExtractor} keyboardShouldPersistTaps="handled"
      contentContainerStyle={contentContainerStyle}
      renderItem={renderHistoryItem}
      initialNumToRender={14}
      maxToRenderPerBatch={12}
      windowSize={5}
      ListEmptyComponent={<Text style={styles.empty}>{error ? "History could not be loaded. Reopen this screen to retry." : !data ? "Loading history…" : query || days ? "No songs match these filters." : "Your recently played songs will appear here."}</Text>} />
  </View>;
}
const useStyles = createThemedStyles(Colors => StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background }, controls: { padding: 16, gap: 12 },
  note: { color: Colors.darkMode ? "#9FAAB6" : Colors.subtext, fontSize: 12 },
  filters: { flexDirection: "row", gap: 10 }, empty: { padding: 24, color: Colors.darkMode ? "#9FAAB6" : Colors.subtext, textAlign: "center" },
}));

import { useEffect, useState } from "react";
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SearchHeaderField } from "@/components/SearchHeaderField";
import { MusicArtwork } from "@/components/MusicArtwork";
import Animated, { FadeIn, FadeOut, ReduceMotion } from "react-native-reanimated";
import { useAppColors } from "@/contexts/AppearanceContext";
import { ArtistProfileCard } from "@/features/artists/components/ArtistProfileCard";
import { searchArtists, type ArtistCard } from "@/data/providers/ArtistProvider";
import { searchRepository } from "@/lib/searchRepository";
import { getBestImageUrl, type Song } from "@/lib/musicData";
import { cleanChoice } from "../musicTaste";
import { artistPortraits } from "../artistPortraits";

type Item = { value: string; artist?: ArtistCard; song?: Song };
const lower = (value: string) => value.toLowerCase().trim();
const seeds = artistPortraits.map(artist => ({ value: artist.name, key: lower(artist.name), artist }));

function songItems(songs: Song[], preferred?: string): Item[] {
  return songs.flatMap(song => {
    if (!song.title || !song.artist) return [];
    const credits = song.artist.split(/,| & /).map(name => name.trim());
    const primary = credits.find(artist => preferred && lower(artist) === lower(preferred)) ?? credits[0];
    const name = cleanChoice(song.title + " — " + song.artist) || cleanChoice(song.title + " — " + primary);
    return name ? [{ value: name, song }] : [];
  });
}

export function TasteMediaPicker({ kind, values, firstArtist, onToggle }: {
  kind: "artists" | "songs"; values: string[]; firstArtist?: string; onToggle: (item: string, image?: string) => void;
}) {
  const c = useAppColors();
  const artists = kind === "artists";
  const [input, setInput] = useState("");
  const [width, setWidth] = useState(0);
  const [loaded, setLoaded] = useState<{ query: string; items: Item[] }>();
  const [remembered, setRemembered] = useState<Record<string, Item>>({});
  const term = cleanChoice(input);
  const query = term || (!artists && !input.trim() ? firstArtist || "Top songs India" : "");
  const remote = query.length >= 2;
  const loading = remote && loaded?.query !== query;
  const termLower = lower(term);
  const local = artists ? (termLower ? seeds.filter(item => item.key.indexOf(termLower) !== -1) : seeds) : [];
  const hits = remote && loaded?.query === query ? loaded.items : [];
  const unique = new Map<string, Item>();
  for (const item of local) {
    const key = lower(item.value);
    if (!unique.has(key)) unique.set(key, item);
  }
  for (const item of hits) {
    const key = lower(item.value);
    if (!unique.has(key)) unique.set(key, item);
  }
  const items = [...unique.values()].slice(0, 15);
  const selectedSet = new Set(values.map(lower));
  const columns = width >= 520 ? 4 : width < 285 ? 2 : 3;
  const cardWidth = Math.max(1, Math.floor((width - (columns - 1) * 16) / columns));

  useEffect(() => {
    if (!remote) return;
    const controller = new AbortController();
    const apply = (rows: Item[]) => {
      if (!controller.signal.aborted) setLoaded({ query, items: rows });
    };
    const timeout = setTimeout(() => {
      controller.abort();
      setLoaded(prev => prev?.query === query ? prev : { query, items: [] });
    }, 8500);
    const run = setTimeout(async () => {
      try {
        if (artists) {
          const results = await searchArtists(query, controller.signal);
          apply(results.flatMap(artist => cleanChoice(artist.name) ? [{ value: cleanChoice(artist.name), artist }] : []));
        } else {
          const rows = (songs: Song[]) => {
            const preferred = term ? undefined : firstArtist;
            const result = songItems(songs, preferred);
            if (!preferred) return result;
            const matches = (item: Item) => Number(lower(item.song?.artist ?? "").includes(lower(preferred)));
            return result.sort((a, b) => matches(b) - matches(a));
          };
          const results = await searchRepository(query, "songs", controller.signal, partial => {
            if (partial.songs.length) apply(rows(partial.songs));
          });
          if (results.songs.length) apply(rows(results.songs));
          else setLoaded(prev => prev?.query === query ? prev : { query, items: [] });
        }
      } catch {
        if (!controller.signal.aborted) setLoaded(prev => prev?.query === query ? prev : { query, items: [] });
      } finally { clearTimeout(timeout); }
    }, term ? 350 : 0);
    return () => { clearTimeout(run); clearTimeout(timeout); controller.abort(); };
  }, [artists, firstArtist, query, remote, term]);

  const select = (item: Item) => {
    const existing = values.find(v => lower(v) === lower(item.value));
    if (!existing && values.length < 6) {
      setRemembered(prev => ({ ...prev, [item.value]: item }));
      Keyboard.dismiss();
      setInput("");
    }
    onToggle(existing ?? item.value, item.artist ? getBestImageUrl(item.artist.image) : item.song?.coverUrl);
  };
  const pinned = values.filter(v => !unique.has(lower(v)));
  const label = artists ? "Search artists" : "Search songs or artists";
  const display: Item[] = !input.trim() ? [...pinned.map(value => remembered[value] ?? { value }), ...items] : items;
  return (
    <View style={s.section} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      <SearchHeaderField value={input} onChangeText={setInput} onClear={() => setInput("")}
        placeholder={label} accessibilityLabel={label} theme={c.darkMode ? "dark" : "light"}
        style={{ height: 44, backgroundColor: c.darkMode ? c.surfaceLight : c.surface, borderRadius: 18 }} />
      {!!input.trim() && pinned.length ? <View style={s.selection}>{pinned.map(value =>
        <Pressable key={value} accessibilityRole="button" accessibilityLabel={"Remove " + value}
          style={s.remove} onPress={() => onToggle(value)}>
          <Text style={[s.name, { color: c.text, flexShrink: 1 }]}>{value}</Text>
          <Ionicons name="close" size={16} color={c.subtext} />
        </Pressable>
      )}</View> : null}
      {loading && <ActivityIndicator color={c.subtext} size="small" />}
      {artists ? (
        <View style={s.grid}>
          {width > 0 && display.map(item => (
            <ArtistProfileCard key={lower(item.value)} picker cardWidth={cardWidth}
              artist={item.artist ?? { id: item.value, name: item.value, image: [] }}
              isSelected={selectedSet.has(lower(item.value))} onPress={() => select(item)} />
          ))}
        </View>
      ) : (
        <View>
          {display.map(item => {
            const selected = selectedSet.has(lower(item.value));
            const [name, artist] = item.value.split(" — ");
            return (
              <Pressable key={lower(item.value)} accessibilityRole="button" accessibilityState={{ selected }}
                onPress={() => select(item)} style={({ pressed }) => [s.track, { opacity: pressed ? 0.65 : 1 }]}>
                <MusicArtwork uri={item.song?.coverUrl} size={54} style={s.art} contentFit="cover" />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text numberOfLines={1} style={[s.name, { color: selected ? c.primary : c.text }]}>{name}</Text>
                  {!!artist && <Text numberOfLines={1} style={[s.meta, { color: c.subtext }]}>{artist}</Text>}
                </View>
                <Animated.View key={String(selected)} entering={FadeIn.duration(160).reduceMotion(ReduceMotion.System)}
                  exiting={FadeOut.duration(100).reduceMotion(ReduceMotion.System)}>
                  <Ionicons name={selected ? "remove" : "add"} color={selected ? c.primary : c.subtext} size={23} />
                </Animated.View>
              </Pressable>
            );
          })}
        </View>
      )}
      {!loading && !items.length && !display.length && <Text style={{ color: c.subtext }}>No matches. Try a different spelling or add a name.</Text>}
      {!!term && !unique.has(lower(term)) && !selectedSet.has(lower(term)) && (
        <Pressable style={s.manual} accessibilityRole="button" onPress={() => select({ value: term })}>
          <Ionicons name="add" size={21} color={c.text} />
          <Text style={[s.name, { color: c.text, flexShrink: 1 }]}>Add “{term}”</Text>
        </Pressable>
      )}
      {!!input.trim() && !term && <Text style={{ color: c.error }}>Use a name of up to 70 characters without links or contact details.</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  section: { gap: 18 },
  remove: { maxWidth: "100%", flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36 },
  meta: { fontFamily: "Inter_400Regular", fontSize: 13 },
  selection: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 12 },
  track: { flexDirection: "row", alignItems: "center", gap: 13, paddingVertical: 7 },
  name: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  art: { height: 54, width: 54, borderRadius: 10 },
  manual: { flexDirection: "row", gap: 8, alignItems: "center", minHeight: 44 },
});

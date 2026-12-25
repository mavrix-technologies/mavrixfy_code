import type { Song } from "@/lib/musicData";
import { searchRepository } from "@/lib/searchRepository";
import { matchesOfficialJioSaavnFallback, normalizeRecordingTitle, searchDirectJioSaavnSongs, stripOfficialTitleNoise } from "@/services/audio/preferredJioSaavnStream";
import { normalizeQueryList, redactContactDetails, type AiChatStage, type AiChatTurn, type AiMusicPlan, type AiTrace, type AiUserTasteProfile } from "./assistantTypes";
import {
  answerSongFact,
  appHelp,
  bareSongTitle,
  catalogSearchTerms,
  matchesSong,
  namedRequest,
  namedResult,
  normalizeSongName,
  personalMix,
  personalMixRequest,
  recordingKey,
  requestedSongCount,
  songFactRequest,
} from "./assistantIntent";

const CATALOG_LIMIT = 55;
const CATALOG_TIMEOUT_MS = 4500;

export async function retrieveCatalog(
  terms: readonly string[],
  languages?: readonly string[],
  signal?: AbortSignal,
  titleLookup?: { title: string; artist?: string },
): Promise<Song[]> {
  if (!terms.length || signal?.aborted) return [];
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  const timeout = setTimeout(onAbort, CATALOG_TIMEOUT_MS);
  try {
    const searches = Promise.all(terms.map(async term => {
      let partial: Song[] = [];
      try {
        const result = await searchRepository(term, "songs", controller.signal,
          result => { partial = result.songs; }, languages?.length ? { preferredLanguages: languages } : undefined);
        return result.songs;
      } catch {
        return partial;
      }
    }));
    if (titleLookup) {
      const { title, artist } = titleLookup;
      const keyForTitle = (value: string) => {
        const stripped = stripOfficialTitleNoise(value) || value;
        return /\p{M}/u.test(stripped) ? normalizeSongName(stripped) : normalizeRecordingTitle(stripped);
      };
      const titleKey = keyForTitle(title);
      const exact = (song: Song) => song.id && song.artist && titleKey && keyForTitle(song.title) === titleKey &&
        (!artist || matchesSong(song, `${song.title} - ${artist}`));
      const direct = await searchDirectJioSaavnSongs(terms[0], controller.signal).catch(() => []);
      if (signal?.aborted) throw new Error("Request cancelled.");
      const directMatches = direct.filter(exact).sort((a, b) => (b.playCount ?? 0) - (a.playCount ?? 0));
      if (directMatches.length) {
        if (artist) return [directMatches[0]];
        const topPlays = directMatches[0].playCount ?? 0;
        const minPlays = topPlays > 0 ? Math.max(10_000, topPlays * 0.02) : 0;
        const picked = new Map<string, Song>();
        for (const item of directMatches) {
          if (picked.size > 0 && (item.playCount ?? 0) < minPlays) continue;
          const key = recordingKey(item);
          if (!picked.has(key)) picked.set(key, item);
          if (picked.size >= 5) break;
        }
        return [...picked.values()];
      }
      const matches = (await searches).flatMap(songs => songs.filter(exact));
      const best = matches.find(song => song.id.startsWith("itunes_")) ?? matches[0];
      return best ? [best] : [];
    }
    const catalog = new Map<string, Song>();
    for (const songs of await searches) {
      for (const song of songs.slice(0, CATALOG_LIMIT / terms.length)) {
        if (!song.id || !song.title || !song.artist) continue;
        const key = recordingKey(song);
        if (!catalog.has(key)) catalog.set(key, song);
      }
    }
    return Array.from(catalog.values()).slice(0, CATALOG_LIMIT);
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", onAbort);
    controller.abort();
  }
}

export async function resolveAiSongQueries(
  queries: readonly string[],
  preferredLanguages?: readonly string[],
  signal?: AbortSignal,
  options?: { targetCount?: number; catalog?: readonly Song[]; live?: boolean; onTrace?: AiTrace; liveTracks?: AiMusicPlan["liveTracks"] },
): Promise<Song[]> {
  const targetCount = options?.targetCount ?? 25;
  const picks = new Map<string, Song>();
  const inputs = options?.live && options.liveTracks?.length
    ? options.liveTracks : normalizeQueryList(queries).slice(0, Math.min(50, targetCount * 2));
  const deadline = Date.now() + 12_000;
  // Resolve each named track independently in parallel batches. A search hit for another song does not count.
  for (let i = 0; i < inputs.length && picks.size < targetCount && !signal?.aborted; i += 8) {
    if (Date.now() >= deadline && (options?.live || picks.size >= 20)) break;
    const batch = inputs.slice(i, i + 8);
    const results = await Promise.allSettled(batch.map(async query => {
      if (options?.live) {
        const split = typeof query === "string" ? /^(.*)\s+[-\u2013\u2014]\s+(.+)$/u.exec(query) : null;
        const title = typeof query === "string" ? split?.[1]?.trim() : query.title;
        const artist = typeof query === "string" ? split?.[2]?.trim() : query.artist;
        if (!title || !artist) return undefined;
        const expected = { title, artist, duration: 0 } as Song;
        const isMatch = (song: Song) => song.id && song.artist && matchesOfficialJioSaavnFallback(expected, song);
        const titleOnly = stripOfficialTitleNoise(title) || title;
        const search = `${titleOnly} ${artist.split(/\s*[,&]\s*/u)[0]}`;
        const lookupSignal = signal ?? new AbortController().signal;
        const lookup = async (term: string) => {
          const hits = await searchDirectJioSaavnSongs(term, lookupSignal).catch(() => null);
          options.onTrace?.("JioSaavn", term + " · " + (hits ? hits.length + " hits" : "lookup failed"));
          return hits ?? [];
        };
        const direct = await lookup(search);
        const match = direct.find(isMatch);
        if (match || lookupSignal.aborted) return match;
        const byTitle = await lookup(titleOnly);
        const titleMatch = byTitle.find(isMatch);
        if (titleMatch || lookupSignal.aborted) return titleMatch;
        const result = await searchRepository(search, "songs", lookupSignal);
        options.onTrace?.("Catalog fallback", search + " · " + result.songs.length + " hits");
        return result.songs.find(isMatch);
      }
      if (typeof query !== "string") return undefined;
      const knownSong = options?.catalog?.find(song => matchesSong(song, query));
      if (knownSong) return knownSong;
      const result = await searchRepository(query, "songs", signal, undefined,
        preferredLanguages?.length ? { preferredLanguages } : undefined);
      return result.songs.find(song => song.id && matchesSong(song, query));
    }));
    for (const [index, result] of results.entries()) {
      if (options?.onTrace) {
        const input = batch[index];
        const name = typeof input === "string" ? input : input.title + " — " + input.artist;
        const song = result.status === "fulfilled" ? result.value : undefined;
        options.onTrace(result.status === "rejected" ? "Lookup failed" : song ? "Matched" : "No match",
          name + (song ? " → " + song.title + " · " + song.artist : ""));
      }
      if (result.status === "fulfilled" && result.value) {
        const key = recordingKey(result.value);
        if (!picks.has(key)) picks.set(key, result.value);
      }
    }
  }
  return [...picks.values()].slice(0, targetCount);
}

export async function askMavrixfyLocalSearch(params: {
  prompt: string;
  languages?: readonly string[];
  currentSongTitle?: string;
  history?: readonly AiChatTurn[];
  tasteProfile?: AiUserTasteProfile;
  excludeSongs?: readonly Song[];
  limit?: number;
  signal?: AbortSignal;
  onProgress?: (stage: AiChatStage) => void;
}): Promise<{ plan: AiMusicPlan; songs: Song[] }> {
  const prompt = params.prompt.trim();
  const help = appHelp(prompt);
  if (help) return { plan: help, songs: [] };

  const named = namedRequest(prompt);
  const fact = songFactRequest(prompt);
  const bareTitle = bareSongTitle(prompt);
  const titleLookup = fact ?? named ?? (bareTitle ? { title: bareTitle, artist: undefined } : undefined);
  const isPlaylist = /\b(playlist|mix)\b/i.test(prompt);
  const targetCount = params.limit ?? requestedSongCount(prompt, isPlaylist ? "create_playlist" : "suggest_songs");

  params.onProgress?.("checking-catalog");
  const terms = titleLookup
    ? [[titleLookup.title, titleLookup.artist].filter(Boolean).join(" ")]
    : catalogSearchTerms(
      redactContactDetails(prompt),
      params.languages,
      params.history?.map(turn => ({ ...turn, content: redactContactDetails(turn.content) })),
      params.currentSongTitle,
      params.tasteProfile
    );

  let catalog = await retrieveCatalog(
    terms.length ? terms : [prompt],
    titleLookup ? undefined : params.languages,
    params.signal,
    titleLookup
  );
  if (params.signal?.aborted) throw new Error("Request cancelled.");

  if (!catalog.length && prompt && !titleLookup) {
    const fallback = await searchRepository(
      prompt,
      "songs",
      params.signal,
      undefined,
      params.languages?.length ? { preferredLanguages: [...params.languages] } : undefined
    ).catch(() => ({ songs: [] as Song[] }));
    catalog = fallback.songs;
  }

  if (params.excludeSongs?.length) {
    const excludeIds = new Set(params.excludeSongs.map(s => s.id));
    const excludeKeys = new Set(params.excludeSongs.map(recordingKey));
    catalog = catalog.filter(s => !excludeIds.has(s.id) && !excludeKeys.has(recordingKey(s)));
  }

  if (params.tasteProfile && personalMixRequest(prompt) && catalog.length) {
    const picked = personalMix(catalog, params.tasteProfile, Math.min(targetCount || 12, 30));
    if (picked.length >= 1) {
      return {
        plan: {
          action: "suggest_songs",
          playlistTitle: "Your Mav mix",
          reply: `Picked ${picked.length} ${picked.length === 1 ? "song" : "songs"} from your music preferences.`,
          queries: [],
        },
        songs: picked,
      };
    }
  }

  if (titleLookup) {
    if (named) return namedResult(named, catalog);
    if (fact) {
      if (catalog.length) {
        return {
          plan: { action: "suggest_songs", reply: answerSongFact(catalog[0], fact.fact), queries: [] },
          songs: catalog.slice(0, 1),
        };
      }
      return {
        plan: { action: "chat", reply: `I couldn't verify ${fact.title} in the catalog. Try the exact title and artist.`, queries: [] },
        songs: [],
      };
    }
    if (catalog.length) {
      const first = catalog[0];
      return {
        plan: {
          action: "suggest_songs",
          playlistTitle: catalog.length > 1 ? "Song matches" : "Song match",
          reply: catalog.length > 1 ? `I found ${catalog.length} songs titled ${first.title}.` : `I found ${first.title} by ${first.artist}.`,
          queries: [],
        },
        songs: catalog.slice(0, Math.max(1, targetCount || 10)),
      };
    }
  }

  const finalSongs = catalog.slice(0, Math.min(Math.max(1, targetCount || 12), 30));
  if (!finalSongs.length) {
    return {
      plan: { action: "chat", reply: `No songs found for "${prompt}". Try a song title, artist, or mood.`, queries: [] },
      songs: [],
    };
  }

  const cleanTitle = prompt.length > 36 ? prompt.slice(0, 36).trim() : prompt;
  return {
    plan: {
      action: isPlaylist ? "create_playlist" : "suggest_songs",
      playlistTitle: cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1),
      reply: `Found ${finalSongs.length} ${finalSongs.length === 1 ? "song" : "songs"} for "${prompt}".`,
      queries: [],
    },
    songs: finalSongs,
  };
}

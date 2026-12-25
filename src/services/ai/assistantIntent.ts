import type { Song } from "@/lib/musicData";
import type { AiChatTurn, AiMusicAction, AiMusicPlan, AiUserTasteProfile } from "./assistantTypes";
import { APP_GUIDE } from "./assistantTypes";

export const PROMPT_FILLER_WORDS = new Set([
  "a",
  "an",
  "the",
  "me",
  "my",
  "for",
  "of",
  "to",
  "in",
  "on",
  "with",
  "and",
  "or",
  "some",
  "please",
  "can",
  "you",
  "make",
  "create",
  "build",
  "give",
  "suggest",
  "recommend",
  "find",
  "play",
  "queue",
  "add",
  "songs",
  "song",
  "tracks",
  "track",
  "music",
  "playlist",
  "mix",
  "best",
  "top",
  "good",
  "nice",
  "similar",
  "like",
  "more",
  "need",
  "want",
  "show",
  "get",
  "send",
  "tell",
  "hear",
  "listen",
  "bring",
  "drop",
  "share",
  "other",
  "another",
  "different",
  "version",
  "versions",
  "only",
  "just",
  "few",
  "aur",
  "chahiye",
  "dikhao",
  "bhejo",
  "karo",
  "do",
]);

const CONVERSATIONAL_PATTERNS = [
  /^(hi+|hlo+|hello+|hey+|heyy+|yo+|sup|namaste|kem\s*cho|kaise\s*ho|kya\s*haal)$/i,
  /^(good\s*(morning|afternoon|evening|night)|gm|gn)$/i,
  /^(how\s*are\s*you|what'?s\s*up|who\s*are\s*you|what\s*can\s*you\s*do|help(\s*me)?)$/i,
  /^(thanks?|thank\s*you|thx|ok+|okay|cool|nice|great|awesome|bye)$/i,
];

const MUSIC_INTENT_PATTERN =
  /\b(song|songs|music|track|tracks|playlist|mix|play|queue|artist|singer|album|mood|vibe|chill|lofi|lo-fi|gym|workout|drive|party|study|focus|romantic|sad|happy|bollywood|punjabi|hindi|gujarati|english|indie|rock|pop|rap|bhajan|garba|gaana|gaane|gane|geet|bajao|chalao|lagao|sunao|bhakti|aarti|ghazal|gazal|qawwali|sufi|bhangra|instrumental|lyrics|trending|chart)\b/i;

export function isConversationalPrompt(prompt: string): boolean {
  const trimmed = prompt.trim();
  if (!trimmed) return true;
  if (MUSIC_INTENT_PATTERN.test(trimmed)) return false;
  return CONVERSATIONAL_PATTERNS.some((re) => re.test(trimmed.replace(/[!.?]+$/, "")));
}

export function requestedSongCount(prompt: string, action: AiMusicAction): number {
  if (action === "chat") return 0;
  const count = /\b(\d{1,2})(?:\s+|-[ ]*)(?:[\p{L}\p{N}-]+\s+){0,5}(?:songs?|tracks?|playlists?|mix|gaane|gane|geet)\b/iu.exec(prompt)?.[1] ??
    /\b(?:playlist|mix)\s+of\s+(\d{1,2})\b/i.exec(prompt)?.[1];
  if (count) return Math.min(50, Math.max(1, Number(count)));
  if (action === "play_song" || action === "queue_song") return 1;
  return action === "create_playlist" ? 30 : 25;
}

export function appHelp(prompt: string): AiMusicPlan | undefined {
  if (!/^(how (do i|can i|to)|where (is|are|can i)|help (me )?with)\b/i.test(prompt)) return;
  const topics: [RegExp, keyof typeof APP_GUIDE.help][] = [
    [/\b(gemini|api key)\b/i, "keys"], [/\b(voice mode|voice assistant|talk to mav)\b/i, "voice"],
    [/\b(theme|dark mode|light mode|appearance)\b/i, "appearance"],
    [/\b(lyrics|karaoke)\b/i, "lyrics"], [/\b(downloaded songs|download (a |my )?songs?)\b/i, "downloads"],
    [/\b(import (a |my )?(playlist|songs?|csv|txt)|import tab)\b/i, "import"],
    [/\b(view|open|see|reorder|find)\b.*\b(queue|up next)\b/i, "queue"],
    [/\bsave (a |my |this )?mix\b/i, "mixes"],
  ];
  const topic = topics.find(([pattern]) => pattern.test(prompt));
  if (topic) return { action: "chat", queries: [], reply: APP_GUIDE.help[topic[1]] };
}

function cleanCommand(prompt: string) {
  return prompt.trim().replace(/^(?:(?:hey\s+)?mav[,\s]+|please\s+|(?:can|could|would) you\s+)+/i, "")
    .replace(/[?!.।]+$/u, "").trim();
}

export function namedRequest(prompt: string) {
  const action = requestedPlaybackAction(prompt);
  const request = cleanCommand(prompt);
  if (!action && !/^(?:find|search for)\s+/i.test(request)) return;
  const name = request.replace(/^(?:play|start playing|queue|add|find|search for)\s+/i, "")
    .replace(/\s+(?:to (?:my |the )?(?:queue|up next)|bajao|chalao|lagao|sunao|बजाओ|चलाओ|सुनाओ|लगाओ|queue me add karo|up next me daalo)$/iu, "")
    .replace(/^(?:the )?(?:song|track)\s+(?!\d)/i, "").trim();
  const [rawTitle, artist] = name.split(/\s+(?:by|[-–—])\s+/iu, 2);
  const title = rawTitle.replace(/^["“]|["”]$/g, "").trim();
  if (!title || title.length > 110 || /^(?:some|any|my|the next|a song|something|top \d+|more|similar|me|songs|music|this|it|that|trending|a playlist)\b/i.test(title)) return;
  return { title, artist, action: action ?? "suggest_songs" as const };
}

export function requestedPlaybackAction(prompt: string): "play_song" | "queue_song" | undefined {
  const request = cleanCommand(prompt);
  if (/^(?:queue\s+\S|add\s+.+\s+to\s+(?:my\s+|the\s+)?(?:queue|up next)\b)/i.test(request) || /\b(?:queue\s+me\s+add\s+karo|up\s+next\s+me\s+daalo)\b/i.test(request)) {
    return "queue_song";
  }
  if (/^(?:play|start playing)\s+\S/i.test(request) || /^[\p{L}\p{N}][\p{L}\p{M}\p{N}\s'-]{0,100}\s+(?:bajao|chalao|lagao|sunao|बजाओ|चलाओ|सुनाओ|लगाओ)$/iu.test(request)) {
    return "play_song";
  }
  return undefined;
}

export function personalMixRequest(prompt: string) {
  return /^(?:(?:please |can you )?(?:play |suggest |recommend |make |give me |build )?(?:some |a |me )?(?:music|songs?|something|mix|playlist|recommendations?) (?:for me|i might like|based on my taste)|my (?:mix|vibe)|mere liye (?:gaane|songs|mix)(?: batao)?|मेरे लिए गाने)[.!?।]*$/i.test(prompt.trim());
}

// Only rank open-ended personal requests. Never reorder charts or named songs.
export function personalMix(catalog: readonly Song[], profile: AiUserTasteProfile, limit = 12) {
  const has = (values: readonly string[] | undefined, text: string) =>
    values?.some(v => (" " + text + " ").includes(" " + normalizeSongName(v) + " "));
  const favoriteSet = new Set(profile.favorites?.map(normalizeSongName) ?? []);
  const eraSet = new Set(profile.eras ?? []);
  const ranked = catalog.flatMap(song => {
    const artist = normalizeSongName(song.artist || "");
    const title = normalizeSongName(song.title || "");
    if (!artist || !title || !song.id) return [];
    const style = normalizeSongName(song.genre || "");
    const mood = normalizeSongName([song.mood ?? ""].flat().join(" "));
    const description = [title, artist, style, mood].join(" ");
    if (has(profile.avoid, description) || profile.avoid?.some(value =>
      (value === "Remixes" && /\bremix\b/.test(title)) ||
      (value === "Covers" && /\bcover\b/.test(title)) ||
      (value === "Live recordings" && /\blive\b/.test(title)) ||
      (value === "Explicit lyrics" && /\bexplicit\b/.test(description)))) return [];
    const known = has(profile.topArtists, artist);
    const favorite = favoriteSet.has(title) || favoriteSet.has(title + " " + artist);
    if (profile.discovery?.[0] === "New artists" && (known || favorite)) return [];
    const year = Number(song.year);
    const era = year >= 1980 && year < 2000 ? Math.floor(year / 10) % 10 + "0s"
      : year >= 2000 ? Math.floor(year / 10) + "0s" : year > 0 ? "Before 1980" : "";
    const score = (known ? 5 : 0) + (favorite ? 6 : 0) + (has(profile.genres, style) ? 3 : 0)
      + (has(profile.moods, mood) ? 2 : 0) + (eraSet.has(era) ? 2 : 0)
      + (has(profile.dominantLanguages, normalizeSongName(song.language ?? "")) ? 1 : 0);
    return score >= 2 ? [{ song, score, artist }] : [];
  }).sort((a, b) => b.score - a.score);
  const picked = new Map<string, Song>();
  const counts = new Map<string, number>();
  for (const { song, artist } of ranked) {
    const key = recordingKey(song);
    if (picked.has(key) || (counts.get(artist) ?? 0) >= (profile.discovery?.[0] === "Familiar favorites" ? 6 : 2)) continue;
    picked.set(key, song);
    counts.set(artist, (counts.get(artist) ?? 0) + 1);
    if (picked.size === limit) break;
  }
  return [...picked.values()];
}

export function catalogSearchTerms(
  prompt: string,
  languages?: readonly string[],
  history?: readonly AiChatTurn[],
  currentSongTitle?: string,
  tasteProfile?: AiUserTasteProfile,
): string[] {
  if (isConversationalPrompt(prompt) || /^(?:how|what|where|why|who|when)\b/i.test(prompt)) return [];

  const cleaned = prompt
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .split(/\s+/)
    .filter(word => word && !PROMPT_FILLER_WORDS.has(word.toLowerCase()) && !/^\d+$/.test(word))
    .join(" ");
  const lastRequest =
    history?.slice().reverse().find(turn =>
      turn.role === "user" && MUSIC_INTENT_PATTERN.test(turn.content))?.content ??
    history?.slice().reverse().find(turn =>
      turn.role === "user" &&
      !isConversationalPrompt(turn.content) &&
      !/^(?:more|aur|next|another|other|similar)$/i.test(turn.content.trim()))?.content;
  const followUp = /\b(more|similar|again|like this|slower|faster|aur|zyada|is jaisa|another|other|version|versions)\b/i.test(prompt);
  const personal = /\b(my taste|my vibe|my history|for me)\b/i.test(prompt);
  if (!followUp && tasteProfile && personalMixRequest(prompt)) {
    const era = tasteProfile.eras?.[0];
    const genre = tasteProfile.genres?.[0];
    const lang = tasteProfile.dominantLanguages?.[0];
    const topic = [lang, genre, tasteProfile.moods?.[0], era].filter(Boolean).join(" ");
    const known = tasteProfile.discovery?.[0] !== "New artists" ? tasteProfile.topArtists?.[0] : undefined;
    const queries = [known, topic, tasteProfile.discovery?.[0] === "New artists" ? undefined : tasteProfile.favorites?.[0]].filter((v): v is string => Boolean(v));
    if (queries.length) return [...new Set(queries)];
  }
  const anchor = followUp ? lastRequest ?? currentSongTitle : personal ? tasteProfile?.topArtists?.[0] : undefined;
  const topic = [anchor, cleaned].filter(Boolean).join(" ").trim();
  if (!topic) return [];

  const direct = requestedPlaybackAction(prompt);
  const language = languages?.[0];
  return [...new Set([topic, ...(direct || !language ? [] : [`${topic} ${language} songs`])])];
}

export function bareSongTitle(prompt: string): string | undefined {
  const title = prompt.trim();
  const quoted = /^["“](.+)["”]$/u.exec(title)?.[1]?.trim();
  if (quoted) return quoted;
  if (/^[\p{L}\p{N}][\p{L}\p{M}\p{N}'’-]*$/u.test(title) &&
    !isConversationalPrompt(title) && !MUSIC_INTENT_PATTERN.test(title)) return title;
  return undefined;
}

type SongFact = "artist" | "album" | "year" | "duration";

export function songFactRequest(prompt: string): { title: string; artist?: string; fact: SongFact } | undefined {
  const text = prompt.trim().replace(/[?!]+$/, "");
  const requests: readonly [SongFact, RegExp][] = [
    ["artist", /^who (?:sings?|sang|performs?|recorded) (.+)$/iu],
    ["album", /^(?:what|which) album is (.+?) (?:on|from)$/iu],
    ["year", /^(?:when|what year) (?:was (.+?) released|did (.+?) (?:come out|release))$/iu],
    ["duration", /^how long is (.+)$/iu],
  ];
  for (const [fact, pattern] of requests) {
    const match = pattern.exec(text);
    const subject = match?.[1] ?? match?.[2];
    if (!subject) continue;
    const name = subject.replace(/^the (?:song|track)\s+/iu, "").trim();
    const quoted = /^["“](.+?)["”](?:\s+by\s+(.+))?$/iu.exec(name);
    if (quoted) return { fact, title: quoted[1], artist: quoted[2]?.trim() };
    const qualified = fact === "artist" ? null : /^(.+)\s+by\s+(.+)$/iu.exec(name);
    return { fact, title: qualified?.[1] ?? name, artist: qualified?.[2] };
  }
  return undefined;
}

export function answerSongFact(song: Song, fact: SongFact): string {
  const track = `${song.title} by ${song.artist}`;
  switch (fact) {
    case "artist": return `The catalog lists ${song.artist} as the artist for ${song.title}.`;
    case "album": if (song.album) return `The catalog lists ${track} on ${song.album}.`; break;
    case "year": if (/^\d{4}$/.test(song.year ?? "")) return `This catalog release of ${track} is dated ${song.year}.`; break;
    case "duration": {
      if (Number.isFinite(song.duration) && song.duration > 0) {
        const seconds = Math.round(song.duration);
        return `${track} runs ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}.`;
      }
      break;
    }
  }
  return `I found ${track}, but its ${fact === "year" ? "release year" : fact} is missing from the catalog.`;
}

export function normalizeSongName(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}

export function recordingKey(song: Song): string {
  const names = (song.artist || "").split(/\s*(?:,|\s+&\s+)\s*/u).map(normalizeSongName).filter(Boolean).sort();
  return `${normalizeSongName(song.title)}:${names.join(",")}`;
}

export function matchesSong(song: Song, query: string): boolean {
  const parts = query.split(/\s+[-\u2013\u2014]\s+/u);
  const title = normalizeSongName(parts[0]);
  const artist = normalizeSongName(parts.slice(1).join(" "));
  if (!song.title || !title || normalizeSongName(song.title) !== title) return false;
  const sourceArtists = normalizeSongName(song.artist || "");
  return !artist || ` ${sourceArtists} `.includes(` ${artist} `) ||
    Boolean(sourceArtists && ` ${artist} `.includes(` ${sourceArtists} `));
}

export function namedResult(request: NonNullable<ReturnType<typeof namedRequest>>, matches: Song[], ready?: (plan: AiMusicPlan) => void) {
  const first = matches[0];
  const action = !first ? "chat" : !request.artist && matches.length > 1 ? "suggest_songs" : request.action;
  const songs = action === "suggest_songs" ? matches : matches.slice(0, 1);
  const reply = !first ? "I could not verify that track. Please check the title and artist."
    : action === "play_song" ? "Playing " + first.title + " by " + first.artist + "."
    : action === "queue_song" ? "Adding " + first.title + " to Up Next."
    : matches.length > 1 ? "Which version of " + first.title + " would you like?"
    : "I found " + first.title + " by " + first.artist + ".";
  const plan: AiMusicPlan = { action, reply, queries: [] };
  ready?.(plan);
  return { plan, songs };
}

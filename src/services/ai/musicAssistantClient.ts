import type { Song } from "@/lib/musicData";
import { searchRepository } from "@/lib/searchRepository";
import { matchesOfficialJioSaavnFallback, normalizeRecordingTitle, searchDirectJioSaavnSongs, stripOfficialTitleNoise } from "@/services/audio/preferredJioSaavnStream";

export type AiMusicAction =
  | "suggest_songs"
  | "create_playlist"
  | "play_song"
  | "queue_song"
  | "chat";

export interface AiChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AiUserTasteProfile {
  dominantLanguages?: readonly string[];
  topArtists?: readonly string[];
}

export interface AiMusicPlan {
  action: AiMusicAction;
  reply: string;
  vibeSummary?: string;
  mood?: string;
  energy?: string;
  playlistTitle?: string;
  playlistDescription?: string;
  tags?: string[];
  followUpSuggestions?: string[];
  queries: string[];
  songIds?: string[];
  liveProvider?: "google" | "apple-chart";
  liveTracks?: { title: string; artist: string }[];
  searchedAt?: string;
  searchDurationMs?: number;
  searchQueries?: string[];
  sources?: { title: string; url: string }[];
  searchSuggestions?: string;
}

export type AiChatStage = "checking-catalog" | "thinking" | "searching-google" | "checking-chart" | "matching-tracks";

const VALID_ACTIONS = new Set<AiMusicAction>([
  "suggest_songs",
  "create_playlist",
  "play_song",
  "queue_song",
  "chat",
]);

const PLACEHOLDER_QUERIES = new Set([
  "song - artist",
  "track - artist",
  "artist - song",
  "song name - artist name",
  "title - artist",
]);

function normalizeQueryList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const q = String(item || "").trim();
    const lower = q.toLowerCase();
    if (q.length < 4 || PLACEHOLDER_QUERIES.has(lower) || seen.has(lower)) continue;
    seen.add(lower);
    out.push(q);
    if (out.length >= 50) break;
  }
  return out;
}

function normalizeStringArray(raw: unknown, maxItems: number): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const items = raw
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .slice(0, maxItems);
  return items.length ? items : undefined;
}

/** Normalizes a parsed plan object returned by either Vercel `/api/chat` or Gradio SSE. */
export function normalizeAiPlanObject(
  parsedObj: Record<string, unknown>
): AiMusicPlan {
  const action = parsedObj.action as AiMusicAction;
  if (!VALID_ACTIONS.has(action) || typeof parsedObj.reply !== "string" || !parsedObj.reply.trim()) {
    throw new Error("Mavrixfy AI returned an incomplete response.");
  }

  const optionalStr = (key: string) => {
    const v = parsedObj[key];
    return typeof v === "string" && v.trim() ? v.trim() : undefined;
  };
  const liveProvider = parsedObj.liveProvider === "google" || parsedObj.liveProvider === "apple-chart" ? parsedObj.liveProvider : undefined;
  const sources = liveProvider && Array.isArray(parsedObj.sources) ? parsedObj.sources.flatMap(source => {
    try {
      if (typeof source?.url !== "string" || typeof source.title !== "string") return [];
      const url = new URL(source.url);
      if (url.protocol !== "https:" || url.username || url.password) return [];
      return [{ title: source.title.slice(0, 100), url: url.href }];
    } catch {
      return [];
    }
  }).slice(0, 20) : undefined;
  const liveTracks = liveProvider && Array.isArray(parsedObj.liveTracks) ? parsedObj.liveTracks.flatMap(track =>
    typeof track?.title === "string" && track.title.trim() && typeof track.artist === "string" && track.artist.trim()
      ? [{ title: track.title.trim().slice(0, 220), artist: track.artist.trim().slice(0, 220) }]
      : []).slice(0, 20) : undefined;
  const duration = parsedObj.searchDurationMs;
  const searchDurationMs = typeof duration === "number" && Number.isFinite(duration) && duration >= 0 ? duration : undefined;

  return {
    action,
    reply: parsedObj.reply.trim(),
    vibeSummary: optionalStr("vibeSummary"),
    mood: optionalStr("mood"),
    energy: optionalStr("energy")?.toLowerCase(),
    playlistTitle: optionalStr("playlistTitle"),
    playlistDescription: optionalStr("playlistDescription"),
    tags: normalizeStringArray(parsedObj.tags, 4),
    followUpSuggestions: normalizeStringArray(parsedObj.followUpSuggestions, 5),
    queries: normalizeQueryList(parsedObj.queries),
    songIds: normalizeStringArray(parsedObj.songIds, 50),
    ...(liveProvider ? { liveProvider, sources, liveTracks, searchedAt: optionalStr("searchedAt"), searchDurationMs } : {}),
    ...(liveProvider === "google" ? {
      searchSuggestions: optionalStr("searchSuggestions"),
      searchQueries: normalizeStringArray(parsedObj.searchQueries, 5),
    } : {}),
  };
}

/** Extracts the JSON payload returned by Gradio `/gradio_api/call/chat/<event_id>` SSE output. */
export function parseGradioSseResponse(sseText: string): AiMusicPlan {
  const lines = sseText.split(/\r?\n/);
  let lastDataPayload = "";
  let inErrorEvent = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("event:")) {
      inErrorEvent = trimmed.slice(6).trim().toLowerCase() === "error";
      continue;
    }
    if (trimmed.startsWith("data:")) {
      lastDataPayload = trimmed.slice(5).trim();
    }
  }

  if (inErrorEvent || !lastDataPayload) {
    if (inErrorEvent && lastDataPayload) {
      try {
        const errObj = JSON.parse(lastDataPayload) as { error?: string; title?: string };
        const detail = [errObj.title, errObj.error].filter(Boolean).join(": ");
        if (detail) {
          throw new Error(detail);
        }
      } catch (e) {
        if (e instanceof Error && e.message !== "AI Space returned an empty or error event.") {
          throw e;
        }
      }
    }
    throw new Error("AI Space returned an empty or error event.");
  }

  const parsedArray = JSON.parse(lastDataPayload) as unknown;
  const rawInner = Array.isArray(parsedArray) ? String(parsedArray[0] ?? "") : String(parsedArray ?? "");
  const jsonMatch = rawInner.match(/\{[\s\S]*\}/);
  try {
    const parsedObj = (jsonMatch ? JSON.parse(jsonMatch[0]) : JSON.parse(rawInner)) as Record<string, unknown>;
    return normalizeAiPlanObject(parsedObj);
  } catch {
    throw new Error("AI returned an unreadable response.");
  }
}

function isLocalPrivateUrl(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(url);
}

function isAbortLikeError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    err.name === "AbortError" ||
    msg.includes("aborted") ||
    msg.includes("canceled") ||
    msg.includes("cancelled")
  );
}

export class AiChatRequestError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

async function readChatStream(response: Response, onProgress?: (stage: AiChatStage) => void): Promise<AiMusicPlan> {
  const reader = response.body?.getReader();
  if (!reader) throw new AiChatRequestError("Ask AI could not read the reply.");
  const decoder = new TextDecoder();
  let pending = "";
  let result: AiMusicPlan | undefined;
  try {
    while (!result) {
      const { done, value } = await reader.read();
      pending += done ? decoder.decode() + "\n" : decoder.decode(value, { stream: true });
      if (pending.length > 512_000) throw new AiChatRequestError("Ask AI returned an oversized reply.");
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.stage === "thinking" || event.stage === "searching-google" || event.stage === "checking-chart") {
          onProgress?.(event.stage);
        } else if (event.result) {
          result = normalizeAiPlanObject(event.result);
          break;
        } else if (typeof event.error === "string") {
          throw new AiChatRequestError(event.error, typeof event.code === "string" ? event.code : undefined);
        }
      }
      if (done) break;
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  if (!result) throw new AiChatRequestError("Ask AI returned an incomplete reply.");
  return result;
}

async function requestChatApi(params: {
  fetchFn: typeof fetch;
  baseUrl: string;
  prompt: string;
  languagesCsv: string;
  contextObj: Record<string, unknown>;
  signal: AbortSignal;
  getGeminiKey?: () => Promise<string | null>;
  getIdToken?: () => Promise<string>;
  onProgress?: (stage: AiChatStage) => void;
}): Promise<AiMusicPlan> {
  const apiUrl = params.baseUrl.endsWith("/api/chat")
    ? params.baseUrl
    : `${params.baseUrl}/api/chat`;
  const personalKey = await params.getGeminiKey?.();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (params.onProgress) headers.Accept = "application/x-ndjson, application/json";
  const secure = /^https:\/\//i.test(apiUrl);
  if (personalKey) {
    if (!secure) {
      throw new AiChatRequestError("Personal Gemini keys require a secure Ask AI server.", "AI_PERSONAL_KEY_UNSUPPORTED");
    }
    headers["X-Gemini-API-Key"] = personalKey;
  } else if (secure && params.getIdToken) {
    headers.Authorization = `Bearer ${await params.getIdToken()}`;
  }
  const res = await params.fetchFn(apiUrl, {
    method: "POST",
    headers,
    redirect: "error",
    body: JSON.stringify({
      prompt: params.prompt,
      languages: params.languagesCsv,
      context: params.contextObj,
    }),
    signal: params.signal,
  });
  if (!res.ok) {
    let errDetail = `AI request failed (${res.status})`;
    let code: string | undefined;
    try {
      const errJson = (await res.json()) as { error?: string; code?: string };
      if (errJson?.error) errDetail = errJson.error;
      code = errJson?.code;
    } catch {
      // keep status message
    }
    throw new AiChatRequestError(errDetail, code);
  }
  if (res.headers?.get("Content-Type")?.includes("application/x-ndjson")) {
    return readChatStream(res, params.onProgress);
  }
  const jsonObj = (await res.json()) as Record<string, unknown>;
  return normalizeAiPlanObject(jsonObj);
}

async function requestGradioSpace(params: {
  fetchFn: typeof fetch;
  baseUrl: string;
  prompt: string;
  languagesCsv: string;
  contextArg: string;
  signal: AbortSignal;
}): Promise<AiMusicPlan> {

  const postRes = await params.fetchFn(`${params.baseUrl}/gradio_api/call/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: [params.prompt, params.languagesCsv, params.contextArg] }),
    signal: params.signal,
  });
  if (!postRes.ok) {
    throw new Error(`AI request failed (${postRes.status})`);
  }
  const postJson = (await postRes.json()) as { event_id?: string };
  if (!postJson?.event_id) {
    throw new Error("Missing Gradio event_id");
  }

  const sseRes = await params.fetchFn(
    `${params.baseUrl}/gradio_api/call/chat/${encodeURIComponent(postJson.event_id)}`,
    {
      method: "GET",
      signal: params.signal,
    }
  );
  if (!sseRes.ok) {
    throw new Error(`AI stream failed (${sseRes.status})`);
  }
  const sseText = await sseRes.text();
  return parseGradioSseResponse(sseText);
}

const PROMPT_FILLER_WORDS = new Set([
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

function isConversationalPrompt(prompt: string): boolean {
  const trimmed = prompt.trim();
  if (!trimmed) return true;
  if (MUSIC_INTENT_PATTERN.test(trimmed)) return false;
  return CONVERSATIONAL_PATTERNS.some((re) => re.test(trimmed.replace(/[!.?]+$/, "")));
}

const CATALOG_LIMIT = 55;
const CATALOG_TIMEOUT_MS = 4500;
const APP_GUIDE = {
  name: "Mavrixfy",
  screens: ["Home", "Search", "Library", "Liked Songs", "Import", "Downloads", "Now Playing", "Queue", "Profile > Appearance"],
  actions: ["play a verified song", "add tracks to Up Next", "save a mix to Library with user confirmation"],
  help: {
    appearance: "Open Profile > Appearance to select Light, Dark, or System.",
    search: "Search can find songs, artists, albums, and playlists.",
    import: "The Import tab accepts CSV and TXT files and matches the tracks to Mavrixfy Music.",
    downloads: "Use Download in a song's options, then open Downloaded Songs from Profile or the download icon.",
    queue: "Use the queue button in the mini-player or Now Playing to see and reorder upcoming songs.",
  },
};

export function requestedSongCount(prompt: string, action: AiMusicAction): number {
  if (action === "chat") return 0;
  const count = /\b(\d{1,2})(?:\s+|-[ ]*)(?:[\p{L}\p{N}-]+\s+){0,5}(?:songs?|tracks?|playlists?|mix|gaane|gane|geet)\b/iu.exec(prompt)?.[1] ??
    /\b(?:playlist|mix)\s+of\s+(\d{1,2})\b/i.exec(prompt)?.[1];
  if (count) return Math.min(50, Math.max(1, Number(count)));
  if (action === "play_song" || action === "queue_song") return 1;
  return action === "create_playlist" ? 30 : 25;
}

export function requestedPlaybackAction(prompt: string): "play_song" | "queue_song" | undefined {
  const request = prompt.trim().replace(/^(?:please\s+|(?:can|could|would) you\s+)+/i, "");
  if (/^(?:queue\s+\S|add\s+.+\s+to\s+(?:my\s+|the\s+)?(?:queue|up next)\b)/i.test(request) || /\b(?:queue\s+me\s+add\s+karo|up\s+next\s+me\s+daalo)\b/i.test(request)) {
    return "queue_song";
  }
  if (/^(?:play|start playing)\s+\S/i.test(request) || /^[\p{L}\p{N}][\p{L}\p{N}\s'-]{1,60}\s+(?:bajao|chalao|lagao|sunao)$/iu.test(request)) {
    return "play_song";
  }
  return undefined;
}

function catalogSearchTerms(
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
  const anchor = followUp ? lastRequest ?? currentSongTitle : personal ? tasteProfile?.topArtists?.[0] : undefined;
  const topic = [anchor, cleaned].filter(Boolean).join(" ").trim();
  if (!topic) return [];

  const direct = requestedPlaybackAction(prompt);
  const language = languages?.[0];
  return [...new Set([topic, ...(direct || !language ? [] : [`${topic} ${language} songs`])])];
}

function bareSongTitle(prompt: string): string | undefined {
  const title = prompt.trim();
  const quoted = /^["“](.+)["”]$/u.exec(title)?.[1]?.trim();
  if (quoted) return quoted;
  if (/^[\p{L}\p{N}][\p{L}\p{M}\p{N}'’-]*$/u.test(title) &&
    !isConversationalPrompt(title) && !MUSIC_INTENT_PATTERN.test(title)) return title;
  return undefined;
}

type SongFact = "artist" | "album" | "year" | "duration";

function songFactRequest(prompt: string): { title: string; artist?: string; fact: SongFact } | undefined {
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

function answerSongFact(song: Song, fact: SongFact): string {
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

async function retrieveCatalog(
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
      const titleKey = normalizeRecordingTitle(title);
      const exact = (song: Song) => song.id && song.artist && normalizeRecordingTitle(song.title) === titleKey &&
        (!artist || matchesSong(song, `${song.title} - ${artist}`));
      const direct = await searchDirectJioSaavnSongs(terms[0], controller.signal).catch(() => []);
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

function requireAssistantUrl(baseUrl?: string): string {
  const url = (baseUrl ?? process.env.EXPO_PUBLIC_AI_API_URL ?? "").trim().replace(/\/+$/, "");
  if (!url) throw new Error("Mavrixfy AI server is not configured.");
  if (typeof __DEV__ !== "undefined" && !__DEV__ && !/^https:\/\//i.test(url)) {
    throw new Error("Mavrixfy AI server is not configured for this build.");
  }
  return url;
}

function redactContactDetails(text: string): string {
  return text
    .replace(/\b[\w.%+-]+@[\w.-]+\.[a-z]{2,}\b/gi, "[email]")
    .replace(/\+\d(?:[ .()-]*\d){7,14}(?!\d)/g, "[phone]");
}

export async function askMavrixfyAi(params: {
  prompt: string;
  languages?: readonly string[];
  recentTitles?: readonly string[];
  currentSongTitle?: string;
  history?: readonly AiChatTurn[];
  tasteProfile?: AiUserTasteProfile;
  baseUrl?: string;
  catalog?: readonly Song[];
  appContext?: boolean;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  getGeminiKey?: () => Promise<string | null>;
  getIdToken?: () => Promise<string>;
  onProgress?: (stage: AiChatStage) => void;
}): Promise<AiMusicPlan> {
  const fetchFn = params.fetchImpl ?? fetch;
  const configuredBaseUrl = requireAssistantUrl(params.baseUrl);
  params.onProgress?.("thinking");

  const isLocalTarget = isLocalPrivateUrl(configuredBaseUrl);
  const timeoutMs = isLocalTarget ? 35_000 : 60_000;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  if (params.signal?.aborted) onAbort();
  params.signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const languagesCsv = (params.languages?.length ? params.languages : ["hindi", "punjabi"]).join(", ");
    const prompt = redactContactDetails(params.prompt);
    const recentList = (params.recentTitles ?? []).slice(0, 6);
    const hasRichContext = Boolean(params.currentSongTitle || params.history?.length || params.tasteProfile || params.appContext);
    const contextObj = {
      ...(params.appContext ? {
        app: APP_GUIDE,
        requestedCount: requestedSongCount(params.prompt, requestedPlaybackAction(params.prompt) ?? (/\b(playlist|mix)\b/i.test(params.prompt) ? "create_playlist" : "suggest_songs")),
        ...(params.catalog?.length ? {
          catalogSongs: params.catalog.map(song => ({ id: song.id, title: song.title, artist: song.artist })),
          catalogInstruction: "Use these real Mavrixfy tracks when relevant. Return their songIds in order, or their exact title and artist as queries. Do not fill with unrelated tracks.",
        } : {}),
      } : {}),
      ...(params.currentSongTitle ? { currentSong: params.currentSongTitle } : {}),
      ...(recentList.length ? { recentSongs: recentList } : {}),
      ...(params.tasteProfile ? {
        tasteProfile: {
          topArtists: params.tasteProfile.topArtists?.slice(0, 8),
          dominantLanguages: params.tasteProfile.dominantLanguages?.slice(0, 5),
        }
      } : {}),
      ...(params.history?.length ? {
        history: params.history.slice(-6).map(turn => ({
          role: turn.role,
          content: redactContactDetails(turn.content).slice(0, 700),
        }))
      } : {}),
    };
    const contextArg = hasRichContext ? JSON.stringify(contextObj) : recentList.join(", ");

    if (!configuredBaseUrl.includes(".hf.space")) {
      return await requestChatApi({
        fetchFn,
        baseUrl: configuredBaseUrl,
        prompt,
        languagesCsv,
        contextObj,
        signal: controller.signal,
        getGeminiKey: params.getGeminiKey,
        getIdToken: params.getIdToken,
        onProgress: params.onProgress,
      });
    }

    if (await params.getGeminiKey?.()) {
      throw new AiChatRequestError("This Ask AI server does not support personal Gemini keys.", "AI_PERSONAL_KEY_UNSUPPORTED");
    }
    return await requestGradioSpace({
      fetchFn,
      baseUrl: configuredBaseUrl,
      prompt,
      languagesCsv,
      contextArg,
      signal: controller.signal,
    });
  } catch (err) {
    if (isAbortLikeError(err) && !params.signal?.aborted) {
      throw new Error("AI took too long to respond. Please try again.");
    }
    throw err;
  } finally {
    clearTimeout(timeout);
    params.signal?.removeEventListener("abort", onAbort);
  }
}

function normalizeSongName(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function recordingKey(song: Song): string {
  const names = (song.artist || "").split(/\s*(?:,|\s+&\s+)\s*/u).map(normalizeSongName).filter(Boolean).sort();
  return `${normalizeSongName(song.title)}:${names.join(",")}`;
}

function matchesSong(song: Song, query: string): boolean {
  const parts = query.split(/\s+[-\u2013\u2014]\s+/u);
  const title = normalizeSongName(parts[0]);
  const artist = normalizeSongName(parts.slice(1).join(" "));
  if (!song.title || !title || normalizeSongName(song.title) !== title) return false;
  const sourceArtists = normalizeSongName(song.artist || "");
  return !artist || ` ${sourceArtists} `.includes(` ${artist} `) ||
    Boolean(sourceArtists && ` ${artist} `.includes(` ${sourceArtists} `));
}

export async function resolveAiSongQueries(
  queries: readonly string[],
  preferredLanguages?: readonly string[],
  signal?: AbortSignal,
  options?: { targetCount?: number; catalog?: readonly Song[]; live?: boolean; liveTracks?: AiMusicPlan["liveTracks"] },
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
        const direct = await searchDirectJioSaavnSongs(search, lookupSignal).catch(() => []);
        const match = direct.find(isMatch);
        if (match || lookupSignal.aborted) return match;
        const byTitle = await searchDirectJioSaavnSongs(titleOnly, lookupSignal).catch(() => []);
        const titleMatch = byTitle.find(isMatch);
        if (titleMatch || lookupSignal.aborted) return titleMatch;
        const result = await searchRepository(search, "songs", lookupSignal);
        return result.songs.find(isMatch);
      }
      if (typeof query !== "string") return undefined;
      const knownSong = options?.catalog?.find(song => matchesSong(song, query));
      if (knownSong) return knownSong;
      const result = await searchRepository(query, "songs", signal, undefined,
        preferredLanguages?.length ? { preferredLanguages } : undefined);
      return result.songs.find(song => song.id && matchesSong(song, query));
    }));
    for (const result of results) {
      if (result.status === "fulfilled" && result.value) {
        const key = recordingKey(result.value);
        if (!picks.has(key)) picks.set(key, result.value);
      }
    }
  }
  return [...picks.values()].slice(0, targetCount);
}

export async function askMavrixfyMusic(params: Parameters<typeof askMavrixfyAi>[0]) {
  const fact = songFactRequest(params.prompt);
  const bareTitle = bareSongTitle(params.prompt);
  const titleLookup = fact ?? (bareTitle ? { title: bareTitle, artist: undefined } : undefined);
  const baseUrl = titleLookup ? params.baseUrl : requireAssistantUrl(params.baseUrl);
  params.onProgress?.("checking-catalog");
  const catalog = await retrieveCatalog(
    titleLookup ? [[titleLookup.title, titleLookup.artist].filter(Boolean).join(" ")] :
      catalogSearchTerms(redactContactDetails(params.prompt), params.languages, params.history?.map(turn => ({
        ...turn, content: redactContactDetails(turn.content),
      })), params.currentSongTitle, params.tasteProfile),
    titleLookup ? undefined : params.languages,
    params.signal,
    titleLookup,
  );
  if (params.signal?.aborted) throw new Error("Request cancelled.");
  if (titleLookup && catalog.length > 0) {
    const song = catalog[0];
    const reply = fact
      ? answerSongFact(song, fact.fact)
      : catalog.length > 1
        ? `I found ${catalog.length} songs titled ${song.title}.`
        : `I found ${song.title} by ${song.artist}.`;
    const followUpSuggestions = fact
      ? undefined
      : [
        `Other versions of ${song.title}`,
        `More songs by ${song.artist}`,
        `Songs similar to ${song.title}`,
      ];
    const plan: AiMusicPlan = {
      action: "suggest_songs",
      reply,
      playlistTitle: catalog.length > 1 ? "Song matches" : "Song match",
      queries: [],
      ...(followUpSuggestions ? { followUpSuggestions } : {}),
    };
    return { plan, songs: catalog };
  }
  if (fact) {
    const plan: AiMusicPlan = { action: "chat", reply: `I couldn't verify ${fact.title} in the catalog. Try the exact title and artist.`, queries: [] };
    return { plan, songs: [] as Song[] };
  }
  const modelPlan = await askMavrixfyAi({ ...params, baseUrl, appContext: true, catalog });
  if (modelPlan.liveProvider && modelPlan.sources?.length) {
    params.onProgress?.("matching-tracks");
    const songs = await resolveAiSongQueries(modelPlan.queries, undefined, params.signal, {
      targetCount: Math.min(20, requestedSongCount(params.prompt, "suggest_songs")),
      live: true, liveTracks: modelPlan.liveTracks,
    });
    return { plan: { ...modelPlan, action: "suggest_songs" as const }, songs };
  }
  const requestedAction = requestedPlaybackAction(params.prompt);
  const action = (modelPlan.action === "play_song" || modelPlan.action === "queue_song") && modelPlan.action !== requestedAction
    ? "suggest_songs"
    : modelPlan.action;
  const plan = { ...modelPlan, action };
  const targetCount = requestedSongCount(params.prompt, action);
  if (action === "chat") return { plan, songs: [] as Song[] };

  const candidates = new Map(catalog.map(song => [song.id, song]));
  const selected = new Map<string, Song>();
  for (const id of modelPlan.songIds ?? []) {
    const song = candidates.get(id);
    if (song) selected.set(recordingKey(song), song);
  }
  if (selected.size < targetCount) {
    if (modelPlan.queries.length) params.onProgress?.("matching-tracks");
    const matches = await resolveAiSongQueries(modelPlan.queries, params.languages, params.signal, { targetCount, catalog });
    for (const song of matches) {
      const key = recordingKey(song);
      if (!selected.has(key)) selected.set(key, song);
    }
  }
  if (action !== "play_song" && action !== "queue_song" && selected.size === 0) {
    for (const song of catalog) {
      if (selected.size >= targetCount) break;
      const key = recordingKey(song);
      if (song.id && !selected.has(key)) selected.set(key, song);
    }
  }
  const songs = [...selected.values()].slice(0, targetCount);
  if (!songs.length) {
    return {
      plan: {
        action: "chat" as const,
        reply: "I could not verify those tracks in Mavrixfy. Try an exact song title and artist, or ask for a different mix.",
        queries: [],
      },
      songs,
    };
  }
  return { plan, songs };
}

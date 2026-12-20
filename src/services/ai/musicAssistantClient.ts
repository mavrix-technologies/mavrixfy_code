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
  genres?: readonly string[];
  favorites?: readonly string[];
  moods?: readonly string[];
  moments?: readonly string[];
  times?: readonly string[];
  eras?: readonly string[];
  discovery?: readonly string[];
  avoid?: readonly string[];
  topArtists?: readonly string[];
}

function tasteContext(profile: AiUserTasteProfile) {
  const out: Record<string, string[]> = {};
  for (const key of ["topArtists", "dominantLanguages", "genres", "favorites", "moods", "moments", "times", "eras", "discovery", "avoid"] as const) {
    const values = profile[key]?.slice(0, key === "topArtists" ? 8 : 6)
      .map(v => redactContactDetails(v.trim()).slice(0, 70)).filter(Boolean);
    if (values?.length) out[key] = values;
  }
  return out;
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
  liveProvider?: "google" | "apple-chart" | "india-charts";
  liveTracks?: { title: string; artist: string }[];
  searchedAt?: string;
  searchDurationMs?: number;
  searchQueries?: string[];
  sources?: { title: string; url: string }[];
  searchSuggestions?: string;
}

export type AiTrace = (label: string, detail: string) => void;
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
  const sourceObj =
    parsedObj && typeof parsedObj === "object" && !Array.isArray(parsedObj)
      ? ((parsedObj.result && typeof parsedObj.result === "object" && !Array.isArray(parsedObj.result)
          ? parsedObj.result
          : parsedObj.plan && typeof parsedObj.plan === "object" && !Array.isArray(parsedObj.plan)
            ? parsedObj.plan
            : parsedObj) as Record<string, unknown>)
      : ({} as Record<string, unknown>);

  const queries = normalizeQueryList(sourceObj.queries);
  const songIds = normalizeStringArray(sourceObj.songIds, 50);
  const hasTracks = queries.length > 0 || Boolean(songIds?.length);
  const rawReply =
    typeof sourceObj.reply === "string" && sourceObj.reply.trim()
      ? sourceObj.reply.trim()
      : typeof sourceObj.text === "string" && sourceObj.text.trim()
        ? sourceObj.text.trim()
        : typeof sourceObj.message === "string" && sourceObj.message.trim()
          ? sourceObj.message.trim()
          : "";
  const rawAction = typeof sourceObj.action === "string" ? sourceObj.action.trim() : "";

  let action: AiMusicAction;
  if (VALID_ACTIONS.has(rawAction as AiMusicAction)) {
    action = rawAction as AiMusicAction;
  } else if (hasTracks) {
    if (/play/i.test(rawAction)) action = "play_song";
    else if (/queue/i.test(rawAction)) action = "queue_song";
    else if (/playlist|mix/i.test(rawAction)) action = "create_playlist";
    else action = "suggest_songs";
  } else if (rawReply) {
    action = "chat";
  } else {
    throw new Error("Mavrixfy AI returned an incomplete response.");
  }

  const reply =
    rawReply ||
    (action === "play_song"
      ? "Playing that for you."
      : action === "queue_song"
        ? "Added to your queue."
        : action === "create_playlist"
          ? "Here's a playlist for you."
          : "Here are some picks for you.");

  const optionalStr = (key: string) => {
    const v = sourceObj[key];
    return typeof v === "string" && v.trim() ? v.trim() : undefined;
  };
  const liveProvider = sourceObj.liveProvider === "google" || sourceObj.liveProvider === "apple-chart" || sourceObj.liveProvider === "india-charts" ? sourceObj.liveProvider : undefined;
  const sources = liveProvider && Array.isArray(sourceObj.sources) ? sourceObj.sources.flatMap(source => {
    try {
      if (typeof source?.url !== "string" || typeof source.title !== "string") return [];
      const url = new URL(source.url);
      if (url.protocol !== "https:" || url.username || url.password) return [];
      return [{ title: source.title.slice(0, 100), url: url.href }];
    } catch {
      return [];
    }
  }).slice(0, 20) : undefined;
  const liveTracks = liveProvider && Array.isArray(sourceObj.liveTracks) ? sourceObj.liveTracks.flatMap(track =>
    typeof track?.title === "string" && track.title.trim() && typeof track.artist === "string" && track.artist.trim()
      ? [{ title: track.title.trim().slice(0, 220), artist: track.artist.trim().slice(0, 220) }]
      : []).slice(0, 20) : undefined;
  const duration = sourceObj.searchDurationMs;
  const searchDurationMs = typeof duration === "number" && Number.isFinite(duration) && duration >= 0 ? duration : undefined;

  return {
    action,
    reply,
    vibeSummary: optionalStr("vibeSummary"),
    mood: optionalStr("mood"),
    energy: optionalStr("energy")?.toLowerCase(),
    playlistTitle: optionalStr("playlistTitle"),
    playlistDescription: optionalStr("playlistDescription"),
    tags: normalizeStringArray(sourceObj.tags, 4),
    followUpSuggestions: normalizeStringArray(sourceObj.followUpSuggestions, 5),
    queries,
    songIds,
    ...(liveProvider ? { liveProvider, sources, liveTracks, searchedAt: optionalStr("searchedAt"), searchDurationMs } : {}),
    ...(liveProvider === "google" ? {
      searchSuggestions: optionalStr("searchSuggestions"),
      searchQueries: normalizeStringArray(sourceObj.searchQueries, 5),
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

function parseNdjsonLine(
  line: string,
  onProgress?: (stage: AiChatStage) => void,
  onTrace?: AiTrace,
): AiMusicPlan | undefined {
  let trimmed = line.trim();
  if (!trimmed || trimmed.startsWith(":")) return undefined;
  if (trimmed.startsWith("data:")) trimmed = trimmed.slice(5).trim();
  if (!trimmed || trimmed === "[DONE]") return undefined;

  let event: Record<string, unknown>;
  try {
    event = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    return undefined;
  }

  if (onTrace && event.trace && typeof event.trace === "object") {
    const { label, detail, ms, local } = event.trace as Record<string, unknown>;
    if (typeof label === "string" && typeof detail === "string" && typeof ms === "number") {
      onTrace(label.slice(0, 90), (local ? "Local +" : "Worker +") + ms + "ms · " + detail.slice(0, 600));
    }
    return undefined;
  }
  if (event.stage === "thinking" || event.stage === "searching-google" || event.stage === "checking-chart") {
    onProgress?.(event.stage);
    return undefined;
  }
  if (event.result && typeof event.result === "object" && !Array.isArray(event.result)) {
    return normalizeAiPlanObject(event.result as Record<string, unknown>);
  }
  if (typeof event.error === "string") {
    throw new AiChatRequestError(event.error, typeof event.code === "string" ? event.code : undefined);
  }
  if ("action" in event || "reply" in event || "queries" in event || "plan" in event) {
    return normalizeAiPlanObject(event);
  }
  return undefined;
}

async function readChatStream(response: Response, onProgress?: (stage: AiChatStage) => void, onTrace?: AiTrace): Promise<AiMusicPlan> {
  const reader = typeof response.body?.getReader === "function" ? response.body.getReader() : null;
  if (!reader) {
    // React Native fetch responses often omit ReadableStream.getReader().
    const raw = await response.text();
    if (raw.length > 512_000) throw new AiChatRequestError("Mav AI returned an oversized reply.");
    let result: AiMusicPlan | undefined;
    for (const line of raw.split("\n")) {
      result = parseNdjsonLine(line, onProgress, onTrace);
      if (result) break;
    }
    if (!result && raw.trim().startsWith("{")) {
      try {
        result = normalizeAiPlanObject(JSON.parse(raw) as Record<string, unknown>);
      } catch {
        // Fall through to incomplete reply error
      }
    }
    if (!result) throw new AiChatRequestError("Mav AI returned an incomplete reply.");
    return result;
  }
  const decoder = new TextDecoder();
  let pending = "";
  let result: AiMusicPlan | undefined;
  try {
    while (!result) {
      const { done, value } = await reader.read();
      pending += done ? decoder.decode() + "\n" : decoder.decode(value, { stream: true });
      if (pending.length > 512_000) throw new AiChatRequestError("Mav AI returned an oversized reply.");
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        result = parseNdjsonLine(line, onProgress, onTrace);
        if (result) break;
      }
      if (done) break;
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  if (!result) throw new AiChatRequestError("Mav AI returned an incomplete reply.");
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
  getIdToken?: () => Promise<string | null>;
  onProgress?: (stage: AiChatStage) => void;
  onTrace?: AiTrace;
}): Promise<AiMusicPlan> {
  const apiUrl = params.baseUrl.endsWith("/api/chat")
    ? params.baseUrl
    : `${params.baseUrl}/api/chat`;
  const personalKey = await params.getGeminiKey?.();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const trace = __DEV__ ? params.onTrace : undefined;
  if (params.onProgress || trace) headers.Accept = "application/x-ndjson, application/json";
  const secure = /^https:\/\//i.test(apiUrl);
  if (personalKey) {
    if (!secure) {
      throw new AiChatRequestError("Personal Gemini keys require a secure Mav AI server.", "AI_PERSONAL_KEY_UNSUPPORTED");
    }
    headers["X-Gemini-API-Key"] = personalKey;
  } else if (secure && params.getIdToken) {
    const idToken = await params.getIdToken();
    if (idToken) headers.Authorization = `Bearer ${idToken}`;
  }
  trace?.("POST /api/chat", new URL(apiUrl).host + (personalKey ? " · personal key" : headers.Authorization ? " · signed in" : " · guest"));
  const res = await params.fetchFn(apiUrl, {
    method: "POST",
    headers,
    redirect: "error",
    body: JSON.stringify({
      prompt: params.prompt,
      languages: params.languagesCsv,
      context: params.contextObj,
      ...(trace ? { debugTrace: true } : {}),
    }),
    signal: params.signal,
  });
  trace?.("HTTP " + res.status, res.headers?.get("Content-Type") ?? "Unknown content type");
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
    let received = false;
    const plan = await readChatStream(res, params.onProgress, trace ? (label, detail) => {
      received = true;
      trace(label, detail);
    } : undefined);
    if (!received) trace?.("Worker trace unavailable", "Only client events and returned results are visible.");
    return plan;
  }
  trace?.("Worker trace unavailable", "Server returned JSON without progress events.");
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
    voice: "In Mav AI, open voice mode and tap the mic to speak or interrupt Mav. Mute turns off spoken replies.",
    keys: "Open Mav AI settings to add, replace or remove a personal Gemini key. It uses your Google quota for AI, not catalog playback. Never paste a key in chat.",
    lyrics: "Open Now Playing and expand Lyrics for full-screen karaoke when lyrics are available.",
    mixes: "Ask for a mix, then use the save option on the result and confirm to add it to Library.",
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

function appHelp(prompt: string): AiMusicPlan | undefined {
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

function namedRequest(prompt: string) {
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

function personalMixRequest(prompt: string) {
  return /^(?:(?:please |can you )?(?:play |suggest |recommend |make |give me |build )?(?:some |a |me )?(?:music|songs?|something|mix|playlist|recommendations?) (?:for me|i might like|based on my taste)|my (?:mix|vibe)|mere liye (?:gaane|songs|mix)(?: batao)?|मेरे लिए गाने)[.!?।]*$/i.test(prompt.trim());
}

// Only rank open-ended personal requests. Never reorder charts or named songs.
export function personalMix(catalog: readonly Song[], profile: AiUserTasteProfile, limit = 12) {
  const has = (values: readonly string[] | undefined, text: string) =>
    values?.some(v => (" " + text + " ").includes(" " + normalizeSongName(v) + " "));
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
    const favorite = profile.favorites?.some(v => normalizeSongName(v) === title || normalizeSongName(v) === title + " " + artist);
    if (profile.discovery?.[0] === "New artists" && (known || favorite)) return [];
    const year = Number(song.year);
    const era = year >= 1980 && year < 2000 ? Math.floor(year / 10) % 10 + "0s"
      : year >= 2000 ? Math.floor(year / 10) + "0s" : year > 0 ? "Before 1980" : "";
    const score = (known ? 5 : 0) + (favorite ? 6 : 0) + (has(profile.genres, style) ? 3 : 0)
      + (has(profile.moods, mood) ? 2 : 0) + (profile.eras?.includes(era) ? 2 : 0)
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

const DEFAULT_ASSISTANT_URL = "https://mavrixfy-ai.satvikpatel8373.workers.dev";

function requireAssistantUrl(baseUrl?: string): string {
  const url = (baseUrl ?? (process.env.EXPO_PUBLIC_AI_API_URL?.trim() || DEFAULT_ASSISTANT_URL))
    .trim().replace(/\/+$/, "");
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
  voiceMode?: boolean;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  getGeminiKey?: () => Promise<string | null>;
  getIdToken?: () => Promise<string | null>;
  onProgress?: (stage: AiChatStage) => void;
  onTrace?: AiTrace;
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
        tasteProfile: tasteContext(params.tasteProfile)
      } : {}),
      ...(params.voiceMode ? { voiceMode: true } : {}),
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
        onTrace: params.onTrace,
      });
    }

    if (await params.getGeminiKey?.()) {
      throw new AiChatRequestError("This Mav AI server does not support personal Gemini keys.", "AI_PERSONAL_KEY_UNSUPPORTED");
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
  return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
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

function namedResult(request: NonNullable<ReturnType<typeof namedRequest>>, matches: Song[], ready?: (plan: AiMusicPlan) => void) {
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

export async function askMavrixfyMusic(
  params: Parameters<typeof askMavrixfyAi>[0] & { localChartUrl?: string; onPlanReady?: (plan: AiMusicPlan) => void }
) {
  const trace = __DEV__ ? params.onTrace : undefined;
  const help = appHelp(params.prompt.trim());
  if (help) {
    trace?.("App help", "Verified local guide");
    params.onPlanReady?.(help);
    return { plan: help, songs: [] as Song[] };
  }
  const named = namedRequest(params.prompt);
  const fact = songFactRequest(params.prompt);
  const bareTitle = bareSongTitle(params.prompt);
  const titleLookup = fact ?? named ?? (bareTitle ? { title: bareTitle, artist: undefined } : undefined);
  const baseUrl = titleLookup ? params.baseUrl : requireAssistantUrl(params.baseUrl);
  params.onProgress?.("checking-catalog");
  const terms = __DEV__ && params.localChartUrl ? [] : titleLookup ? [[titleLookup.title, titleLookup.artist].filter(Boolean).join(" ")] :
      catalogSearchTerms(redactContactDetails(params.prompt), params.languages, params.history?.map(turn => ({
        ...turn, content: redactContactDetails(turn.content),
      })), params.currentSongTitle, params.tasteProfile);
  trace?.("Catalog queries", terms.join(" · ") || "No initial terms");
  const catalog = await retrieveCatalog(terms,
    titleLookup ? undefined : params.languages,
    params.signal,
    titleLookup,
  );
  if (params.signal?.aborted) throw new Error("Request cancelled.");
  trace?.("Catalog results", catalog.length + " candidates");
  if (params.tasteProfile && personalMixRequest(params.prompt)) {
    const songs = personalMix(catalog, params.tasteProfile, params.voiceMode ? 8 : 12);
    if (songs.length >= 3) {
      const plan: AiMusicPlan = { action: "suggest_songs", playlistTitle: "Your Mav mix",
        reply: "I picked " + songs.length + " songs using your music preferences.", queries: [] };
      trace?.("Personal mix", songs.length + " catalog matches · no model request");
      params.onPlanReady?.(plan);
      return { plan, songs };
    }
  }
  if (titleLookup && catalog.length > 0) {
    trace?.("Direct match", "No model request");
    const song = catalog[0];
    if (named) return namedResult(named, catalog, params.onPlanReady);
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
    params.onPlanReady?.(plan);
    return { plan, songs: catalog };
  }
  if (named?.artist) return namedResult(named, [], params.onPlanReady);
  if (fact) {
    const plan: AiMusicPlan = { action: "chat", reply: `I couldn't verify ${fact.title} in the catalog. Try the exact title and artist.`, queries: [] };
    params.onPlanReady?.(plan);
    return { plan, songs: [] as Song[] };
  }
  let modelPlan: AiMusicPlan;
  if (__DEV__ && params.localChartUrl) {
    trace?.("Local browser backend", params.localChartUrl);
    params.onProgress?.("checking-chart");
    const controller = new AbortController();
    const abort = () => controller.abort();
    params.signal?.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(abort, 25000);
    try {
      const request = params.fetchImpl ?? (await import("expo/fetch")).fetch;
      const response = await request(params.localChartUrl, {
        method: "POST", headers: { Accept: "application/x-ndjson" }, signal: controller.signal,
      });
      if (!response.ok || !response.headers.get("content-type")?.includes("ndjson")) {
        trace?.("Local search offline", "Restart Expo after installing the browser backend.");
        throw new Error("Restart Expo to load local browser search.");
      }
      modelPlan = await readChatStream(response, params.onProgress, trace);
      if (!modelPlan.liveProvider || !modelPlan.sources?.length) throw new Error("Missing chart sources");
    } catch (err) {
      if (params.signal?.aborted) throw err;
      trace?.("Browser search unavailable", "No verified chart response");
      if (!await params.getGeminiKey?.()) {
        throw new AiChatRequestError("Could not reach the local charts. Check the Expo connection and try again.", "LOCAL_CHART_OFFLINE");
      }
      trace?.("Gemini fallback", "Requesting a sourced web search using your saved key");
      modelPlan = await askMavrixfyAi({ ...params, baseUrl, appContext: true,
        history: undefined, currentSongTitle: undefined, tasteProfile: undefined,
        prompt: "Search Google for current India music charts: " + params.prompt });
      if (!modelPlan.liveProvider || !modelPlan.sources?.length) {
        modelPlan = { action: "chat", reply: "I couldn't verify a current India chart. Try again later.", queries: [] };
      }
    } finally {
      clearTimeout(timer);
      params.signal?.removeEventListener("abort", abort);
    }
  } else {
    modelPlan = await askMavrixfyAi({ ...params, baseUrl, appContext: true, catalog });
  }
  if (trace) {
    trace("Response", [modelPlan.action, modelPlan.liveProvider, modelPlan.searchDurationMs != null ? modelPlan.searchDurationMs + "ms search" : ""].filter(Boolean).join(" · "));
    for (const query of modelPlan.searchQueries ?? []) trace("Google query", query);
    for (const source of modelPlan.sources ?? []) trace("Source · " + source.title, source.url.split(/[?#]/)[0]);
    if (modelPlan.liveProvider) trace("Returned text", modelPlan.reply);
    if (modelPlan.queries.length) trace("Parsed tracks", modelPlan.queries.join("\n"));
  }
  if (modelPlan.liveProvider && modelPlan.sources?.length) {
    const livePlan = { ...modelPlan, action: "suggest_songs" as const };
    params.onPlanReady?.(livePlan);
    params.onProgress?.("matching-tracks");
    const songs = await resolveAiSongQueries(modelPlan.queries, undefined, params.signal, {
      targetCount: Math.min(params.voiceMode ? 8 : 20, requestedSongCount(params.prompt, "suggest_songs")),
      live: true, onTrace: trace, liveTracks: modelPlan.liveTracks,
    });
    return { plan: livePlan, songs };
  }
  const requestedAction = requestedPlaybackAction(params.prompt);
  const action = (modelPlan.action === "play_song" || modelPlan.action === "queue_song") && modelPlan.action !== requestedAction
    ? "suggest_songs"
    : modelPlan.action;
  const plan = { ...modelPlan, action };
  params.onPlanReady?.(plan);
  const rawTargetCount = requestedSongCount(params.prompt, action);
  const targetCount = params.voiceMode && action !== "play_song" && action !== "queue_song"
    ? Math.min(rawTargetCount, 8)
    : rawTargetCount;
  if (action === "chat") return { plan, songs: [] as Song[] };

  const candidates = new Map(catalog.map(song => [song.id, song]));
  const selected = new Map<string, Song>();
  for (const id of modelPlan.songIds ?? []) {
    const song = candidates.get(id);
    if (song) selected.set(recordingKey(song), song);
  }
  if (selected.size < targetCount) {
    if (modelPlan.queries.length) params.onProgress?.("matching-tracks");
    const matches = await resolveAiSongQueries(modelPlan.queries, params.languages, params.signal, { targetCount, catalog, onTrace: trace });
    for (const song of matches) {
      const key = recordingKey(song);
      if (!selected.has(key)) selected.set(key, song);
    }
  }
  if (action !== "play_song" && action !== "queue_song" && selected.size === 0 && !modelPlan.queries.length && !modelPlan.songIds?.length) {
    for (const song of catalog) {
      if (selected.size >= targetCount) break;
      const key = recordingKey(song);
      if (song.id && !selected.has(key)) selected.set(key, song);
    }
  }
  const songs = [...selected.values()].slice(0, targetCount);
  if (named && songs.length && !matchesSong(songs[0], named.title)) {
    return { plan: { ...plan, action: "suggest_songs" as const, reply: "Did you mean " + songs[0].title + " by " + songs[0].artist + "?" }, songs };
  }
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

async function buildAssistantAuthHeaders(params: {
  getGeminiKey?: () => Promise<string | null>;
  getIdToken?: () => Promise<string | null>;
}): Promise<Record<string, string>> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const geminiKey = (await params.getGeminiKey?.())?.trim();
  if (geminiKey) {
    headers["X-Gemini-API-Key"] = geminiKey;
  } else {
    const idToken = (await params.getIdToken?.())?.trim();
    if (idToken) headers.Authorization = `Bearer ${idToken}`;
  }
  return headers;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  externalSignal: AbortSignal | undefined,
  timeoutMs: number,
  timeoutMessage: string
): Promise<Response> {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (externalSignal?.aborted) {
    controller.abort();
  } else {
    externalSignal?.addEventListener("abort", onAbort, { once: true });
  }
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (isAbortLikeError(err) && !externalSignal?.aborted) {
      throw new AiChatRequestError(timeoutMessage, "TIMEOUT");
    }
    throw err;
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener("abort", onAbort);
  }
}

function isTransientFetchError(err: unknown): boolean {
  if (err instanceof AiChatRequestError) return err.code === "TIMEOUT";
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return msg.includes("network") || msg.includes("failed to fetch") || msg.includes("timed out");
}

function waitMs(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Request cancelled."));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error("Request cancelled."));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function postWithTimeoutAndRetry(
  url: string,
  headers: Record<string, string>,
  body: string,
  signal: AbortSignal | undefined,
  timeoutMs: number,
  timeoutMessage: string,
  fallbackError: string
): Promise<Response> {
  if ((headers["X-Gemini-API-Key"] || headers.Authorization) && !url.startsWith("https://")) {
    throw new AiChatRequestError("Voice credentials require HTTPS.", "AI_PERSONAL_KEY_UNSUPPORTED");
  }
  let response: Response | null = null;
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetchWithTimeout(
        url,
        { method: "POST", headers, body, redirect: "error" },
        signal,
        timeoutMs,
        timeoutMessage
      );
      if (response.ok || response.status < 500 || attempt === 1 || response.status === 503) {
        return response;
      }
    } catch (err) {
      lastError = err;
      if (signal?.aborted || err instanceof AiChatRequestError || !isTransientFetchError(err) || attempt === 1) {
        throw err;
      }
    }
    await waitMs(350, signal);
  }
  if (response) return response;
  throw lastError instanceof Error ? lastError : new AiChatRequestError(fallbackError);
}

export async function transcribeVoicePrompt(params: {
  audioBase64: string;
  mimeType?: string;
  baseUrl?: string;
  signal?: AbortSignal;
  getGeminiKey?: () => Promise<string | null>;
  getIdToken?: () => Promise<string | null>;
}): Promise<string> {
  const baseUrl = requireAssistantUrl(params.baseUrl);
  const endpoint = new URL("/api/transcribe", baseUrl).toString();
  const headers = await buildAssistantAuthHeaders(params);

  const response = await postWithTimeoutAndRetry(
    endpoint,
    headers,
    JSON.stringify({
      audioBase64: params.audioBase64,
      mimeType: params.mimeType || "audio/mp4",
    }),
    params.signal,
    15_000,
    "Voice transcription took too long.",
    "Could not transcribe voice input right now."
  );

  if (!response.ok) {
    const errPayload = await response.json().catch(() => ({} as Record<string, unknown>)) as {
      error?: unknown;
      code?: unknown;
    };
    const message = typeof errPayload.error === "string" && errPayload.error.trim()
      ? errPayload.error.trim()
      : "Could not transcribe voice input right now.";
    const code = typeof errPayload.code === "string" ? errPayload.code : undefined;
    throw new AiChatRequestError(message, code);
  }
  const payload = await response.json().catch(() => ({} as Record<string, unknown>)) as {
    transcript?: unknown;
  };
  return typeof payload.transcript === "string" ? payload.transcript.trim() : "";
}

export async function speakAssistantReply(params: {
  text: string;
  voiceName?: "Kore" | "Aoede" | "Puck" | "Charon" | "Fenrir";
  baseUrl?: string;
  signal?: AbortSignal;
  getGeminiKey?: () => Promise<string | null>;
  getIdToken?: () => Promise<string | null>;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const baseUrl = requireAssistantUrl(params.baseUrl);
  const endpoint = new URL("/api/speak", baseUrl).toString();
  const headers = await buildAssistantAuthHeaders(params);

  const response = await postWithTimeoutAndRetry(
    endpoint,
    headers,
    JSON.stringify({
      text: params.text,
      voiceName: params.voiceName || "Kore",
    }),
    params.signal,
    14_000,
    "Voice audio took too long.",
    "Could not generate AI voice right now."
  );

  if (!response.ok) {
    const errPayload = await response.json().catch(() => ({} as Record<string, unknown>)) as {
      error?: unknown;
      code?: unknown;
    };
    const message = typeof errPayload.error === "string" && errPayload.error.trim()
      ? errPayload.error.trim()
      : "Could not generate AI voice right now.";
    const code = typeof errPayload.code === "string" ? errPayload.code : undefined;
    throw new AiChatRequestError(message, code);
  }
  const payload = await response.json().catch(() => ({} as Record<string, unknown>)) as {
    audioBase64?: unknown;
    mimeType?: unknown;
  };
  if (typeof payload.audioBase64 !== "string" || !payload.audioBase64) {
    throw new AiChatRequestError("Could not generate AI voice right now.");
  }
  return {
    audioBase64: payload.audioBase64,
    mimeType: typeof payload.mimeType === "string" ? payload.mimeType : "audio/wav",
  };
}

export async function askMavrixfyVoiceAudio(params: {
  audioBase64: string;
  mimeType?: string;
  languages?: readonly string[];
  currentSongTitle?: string;
  history?: readonly AiChatTurn[];
  tasteProfile?: AiUserTasteProfile;
  baseUrl?: string;
  signal?: AbortSignal;
  getGeminiKey?: () => Promise<string | null>;
  getIdToken?: () => Promise<string | null>;
  localChartUrlFor?: (prompt: string) => string | undefined;
  onPlanReady?: (transcript: string, plan: AiMusicPlan) => void;
}): Promise<{ transcript: string; plan: AiMusicPlan; songs: Song[] }> {
  const baseUrl = requireAssistantUrl(params.baseUrl);
  const endpoint = new URL("/api/voice-chat", baseUrl).toString();
  const headers = await buildAssistantAuthHeaders(params);

  const response = await postWithTimeoutAndRetry(
    endpoint,
    headers,
    JSON.stringify({
      audioBase64: params.audioBase64,
      mimeType: params.mimeType || "audio/mp4",
      languages: (params.languages?.length ? params.languages : ["Hindi", "English"]).slice(0, 6).join(", "),
      context: {
        voiceMode: true,
        app: APP_GUIDE,
        ...(params.currentSongTitle ? { currentSong: params.currentSongTitle.slice(0, 240) } : {}),
        ...(params.tasteProfile ? {
          tasteProfile: tasteContext(params.tasteProfile),
        } : {}),
        ...(params.history?.length ? {
          history: params.history.slice(-4).map(turn => ({
            role: turn.role,
            content: redactContactDetails(turn.content).slice(0, 500),
          })),
        } : {}),
      },
    }),
    params.signal,
    24_000,
    "Voice response took too long.",
    "Mavrixfy AI could not complete the request."
  );

  if (!response.ok) {
    const errPayload = await response.json().catch(() => ({} as Record<string, unknown>)) as {
      error?: unknown;
      code?: unknown;
    };
    const message = typeof errPayload.error === "string" && errPayload.error.trim()
      ? errPayload.error.trim()
      : "Mavrixfy AI could not complete the request.";
    const code = typeof errPayload.code === "string" ? errPayload.code : undefined;
    if (!code && response.status >= 500) {
      throw new AiChatRequestError("Voice service could not process the audio. Try typing the song title.", "VOICE_SERVICE_ERROR");
    }
    throw new AiChatRequestError(message, code);
  }

  const raw = await response.json() as Record<string, unknown>;
  const transcript = typeof raw.transcript === "string" ? raw.transcript.trim() : "";
  if (!transcript) {
    return {
      transcript: "",
      plan: { action: "chat", reply: "", queries: [] },
      songs: [],
    };
  }

  return resolveVoiceTurn(transcript, raw, params);
}

export async function resolveVoiceTurn(transcript: string, raw: Record<string, unknown>,
  params: Parameters<typeof askMavrixfyVoiceAudio>[0]) {
  const finish = (plan: AiMusicPlan, songs: Song[]) => {
    if (params.signal?.aborted) throw new Error("Request cancelled.");
    params.onPlanReady?.(transcript, plan);
    return { transcript, plan, songs };
  };
  const help = appHelp(transcript);
  if (help) return finish(help, []);
  const localChartUrl = __DEV__ ? params.localChartUrlFor?.(transcript) : undefined;
  if (localChartUrl || (raw.liveSearch && typeof raw.liveSearch === "object")) {
    const result = await askMavrixfyMusic({ prompt: transcript, localChartUrl, voiceMode: true,
      signal: params.signal, getGeminiKey: params.getGeminiKey, getIdToken: params.getIdToken,
      history: params.history, languages: params.languages, baseUrl: params.baseUrl });
    if (!result.plan.liveProvider || !result.plan.sources?.length) {
      return finish({ action: "chat", reply: "I couldn't verify current results for that search.", queries: [] }, []);
    }
    return finish(result.plan, result.songs);
  }
  const named = namedRequest(transcript);
  if (named) {
    const matches = await retrieveCatalog([[named.title, named.artist].filter(Boolean).join(" ")], undefined, params.signal, named);
    if (matches.length || named.artist) {
      const result = namedResult(named, matches);
      return finish(result.plan, result.songs);
    }
  }
  const modelPlan = normalizeAiPlanObject(raw);
  const requestedAction = requestedPlaybackAction(transcript);
  if (named && !modelPlan.queries.length) return finish(namedResult(named, []).plan, []);
  const action = (modelPlan.action === "play_song" || modelPlan.action === "queue_song") && modelPlan.action !== requestedAction
    ? "suggest_songs"
    : modelPlan.action;
  const plan: AiMusicPlan = { ...modelPlan, action };

  if (action === "chat" && !named) return finish(plan, []);
  const targetCount = Math.min(requestedSongCount(transcript, action), 8);
  const songs = await resolveAiSongQueries(plan.queries, params.languages, params.signal, { targetCount });
  if (!songs.length) {
    return finish({ action: "chat", reply: "I couldn't match that song. Can you say the title and artist?", queries: [] }, []);
  }
  if (named && !matchesSong(songs[0], named.title)) {
    return finish({ action: "suggest_songs", reply: "Did you mean " + songs[0].title + " by " + songs[0].artist + "?", queries: plan.queries }, songs);
  }
  if (named) {
    const result = namedResult(named, songs);
    return finish(result.plan, result.songs);
  }
  return finish(plan, songs);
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

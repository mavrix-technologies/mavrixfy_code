import { isPrivateHost } from "@/lib/apiUrlPolicy";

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

export function tasteContext(profile: AiUserTasteProfile) {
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

export function normalizeQueryList(raw: unknown): string[] {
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

export function isLocalPrivateUrl(url: string): boolean {
  try {
    return isPrivateHost(new URL(url).hostname);
  } catch {
    return false;
  }
}

export function isAbortLikeError(err: unknown): boolean {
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

export function parseNdjsonLine(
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

export async function readChatStream(response: Response, onProgress?: (stage: AiChatStage) => void, onTrace?: AiTrace): Promise<AiMusicPlan> {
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

export const APP_GUIDE = {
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

export function redactContactDetails(text: string): string {
  return text
    .replace(/\b[\w.%+-]+@[\w.-]+\.[a-z]{2,}\b/gi, "[email]")
    .replace(/\+\d(?:[ .()-]*\d){7,14}(?!\d)/g, "[phone]");
}

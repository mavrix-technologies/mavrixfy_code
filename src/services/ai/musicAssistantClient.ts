import type { Song } from "@/lib/musicData";
import {
  AiChatRequestError,
  APP_GUIDE,
  isAbortLikeError,
  isLocalPrivateUrl,
  normalizeAiPlanObject,
  parseGradioSseResponse,
  readChatStream,
  redactContactDetails,
  tasteContext,
  type AiChatStage,
  type AiChatTurn,
  type AiMusicAction,
  type AiMusicPlan,
  type AiTrace,
  type AiUserTasteProfile,
} from "./assistantTypes";
import {
  answerSongFact,
  appHelp,
  bareSongTitle,
  catalogSearchTerms,
  matchesSong,
  namedRequest,
  namedResult,
  personalMix,
  personalMixRequest,
  recordingKey,
  requestedPlaybackAction,
  requestedSongCount,
  songFactRequest,
} from "./assistantIntent";
import { askMavrixfyLocalSearch, resolveAiSongQueries, retrieveCatalog } from "./assistantCatalog";
import {
  buildAssistantAuthHeaders,
  postWithTimeoutAndRetry,
  requestChatApi,
  requestGradioSpace,
  requireAssistantUrl,
  speakAssistantReply,
  transcribeVoicePrompt,
} from "./assistantTransport";

export {
  AiChatRequestError,
  askMavrixfyLocalSearch,
  normalizeAiPlanObject,
  parseGradioSseResponse,
  personalMix,
  requestedPlaybackAction,
  requestedSongCount,
  resolveAiSongQueries,
  speakAssistantReply,
  transcribeVoicePrompt,
  type AiChatStage,
  type AiChatTurn,
  type AiMusicAction,
  type AiMusicPlan,
  type AiTrace,
  type AiUserTasteProfile,
};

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

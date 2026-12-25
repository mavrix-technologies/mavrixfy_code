import {
  AiChatRequestError,
  isAbortLikeError,
  isLocalPrivateUrl,
  normalizeAiPlanObject,
  parseGradioSseResponse,
  readChatStream,
  type AiChatStage,
  type AiMusicPlan,
  type AiTrace,
} from "./assistantTypes";

const DEFAULT_ASSISTANT_URL = "https://mavrixfy-ai.satvikpatel8373.workers.dev";

export function requireAssistantUrl(baseUrl?: string): string {
  const url = (baseUrl ?? (process.env.EXPO_PUBLIC_AI_API_URL?.trim() || DEFAULT_ASSISTANT_URL))
    .trim().replace(/\/+$/, "");
  if (!url) throw new Error("Mavrixfy AI server is not configured.");
  if (typeof __DEV__ !== "undefined" && !__DEV__ && (!/^https:\/\//i.test(url) || isLocalPrivateUrl(url))) {
    throw new Error("Mavrixfy AI server is not configured for this build.");
  }
  return url;
}

export async function requestChatApi(params: {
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
  let host = apiUrl;
  try {
    host = new URL(apiUrl).host;
  } catch {
    host = apiUrl;
  }
  trace?.("POST /api/chat", host + (personalKey ? " · personal key" : headers.Authorization ? " · signed in" : " · guest"));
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

export async function requestGradioSpace(params: {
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

export async function buildAssistantAuthHeaders(params: {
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
  const { fetchWithTimeout: baseFetchWithTimeout } = await import("@/utils/asyncUtils");
  try {
    return await baseFetchWithTimeout(url, { ...init, signal: externalSignal }, timeoutMs);
  } catch (err) {
    if (isAbortLikeError(err) && !externalSignal?.aborted) {
      throw new AiChatRequestError(timeoutMessage, "TIMEOUT");
    }
    throw err;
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

export async function postWithTimeoutAndRetry(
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

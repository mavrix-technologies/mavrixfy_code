const SEARCH_URL = "https://youtube.googleapis.com/youtube/v3/search";
const RESULT_TYPES = new Set(["video", "channel", "playlist"]);

async function searchFailure(response, jsonResponse) {
  const body = await response.json().catch(() => null);
  const reasons = new Set([
    ...(body?.error?.errors ?? []).map(error => error.reason),
    ...(body?.error?.details ?? []).map(detail => detail.reason),
  ]);
  if (reasons.has("quotaExceeded") || reasons.has("dailyLimitExceeded")) {
    return jsonResponse({ code: "YOUTUBE_QUOTA_EXCEEDED", error: "YouTube search quota has been reached." }, 503);
  }
  if (reasons.has("accessNotConfigured") || reasons.has("SERVICE_DISABLED")) {
    return jsonResponse({ code: "YOUTUBE_API_DISABLED", error: "YouTube Data API v3 must be enabled for the search key’s project." }, 503);
  }
  if (reasons.has("API_KEY_INVALID") || reasons.has("keyInvalid")) {
    return jsonResponse({ code: "YOUTUBE_KEY_INVALID", error: "Google reported an invalid YouTube Data API key." }, 503);
  }
  if (reasons.has("API_KEY_SERVICE_BLOCKED") || reasons.has("API_KEY_IP_ADDRESS_BLOCKED") ||
      reasons.has("API_KEY_HTTP_REFERRER_BLOCKED") || reasons.has("API_KEY_ANDROID_APP_BLOCKED") ||
      reasons.has("API_KEY_IOS_APP_BLOCKED") || reasons.has("ipRefererBlocked")) {
    return jsonResponse({ code: "YOUTUBE_KEY_RESTRICTED", error: "The API key restrictions block this Worker from using YouTube Data API v3." }, 503);
  }
  if (response.status === 401 || response.status === 403) {
    return jsonResponse({ code: "YOUTUBE_CREDENTIALS_REJECTED", error: "Google rejected the YouTube search credentials." }, 503);
  }
  return jsonResponse({ code: "YOUTUBE_UPSTREAM_ERROR", error: "YouTube search is temporarily unavailable." }, response.status === 429 ? 429 : 503);
}

export async function searchYouTube(request, env, jsonResponse) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();
  const type = searchParams.get("type");
  if (!query || query.length > 200 || !RESULT_TYPES.has(type)) {
    return jsonResponse({ error: "Invalid search query or result type." }, 400);
  }

  const key = env.YOUTUBE_DATA_API_KEY?.trim();
  if (!key || !env.YOUTUBE_SEARCH_LIMITER) {
    return jsonResponse({ error: "YouTube search is unavailable." }, 503);
  }

  try {
    const rateKey = request.headers.get("CF-Connecting-IP") || "unknown";
    const { success } = await env.YOUTUBE_SEARCH_LIMITER.limit({ key: rateKey });
    if (!success) return jsonResponse({ error: "Search limit reached. Try again shortly." }, 429, { "Retry-After": "60" });
  } catch {
    return jsonResponse({ code: "YOUTUBE_LIMITER_UNAVAILABLE", error: "YouTube search is temporarily unavailable." }, 503);
  }

  const url = new URL(SEARCH_URL);
  url.search = new URLSearchParams({
    part: "snippet", q: query, type, order: "relevance", regionCode: "IN", maxResults: "25", key,
  }).toString();
  if (type === "video") url.searchParams.set("videoCategoryId", "10");
  const language = searchParams.get("language");
  if (language && /^[a-z]{2}(?:-[A-Z]{2})?$/.test(language)) url.searchParams.set("relevanceLanguage", language);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url.toString(), {
      redirect: "manual",
      signal: controller.signal,
    });
    if (!response.ok) return await searchFailure(response, jsonResponse);
    const data = await response.json();
    return jsonResponse({ items: data.items ?? [] });
  } catch {
    return jsonResponse({ code: "YOUTUBE_REQUEST_FAILED", error: "YouTube search is temporarily unavailable." }, 503);
  } finally {
    clearTimeout(timeout);
  }
}

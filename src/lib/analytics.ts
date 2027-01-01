import {
  sendAnalyticsEvent,
  setAnalyticsUserId,
  setAnalyticsUserProperties,
} from "./analyticsClient";

export type AnalyticsUserType = "guest" | "registered" | "admin";

let currentScreenName = "unknown";
let currentUserType: AnalyticsUserType = "guest";

export function getCurrentScreenName(): string {
  return currentScreenName;
}

export function getCurrentUserType(): AnalyticsUserType {
  return currentUserType;
}

export function logEvent(eventName: string, params?: Record<string, unknown>) {
  // Analytics is optional in browsers and development clients.
  void sendAnalyticsEvent(eventName, params).catch(() => {});
}

export function setUserProperties(properties: Record<string, string | number | null | undefined>) {
  const normalized: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (value === undefined) continue;
    normalized[key] = value === null ? null : String(value).slice(0, 36);
  }
  if (
    normalized.user_type === "guest" ||
    normalized.user_type === "registered" ||
    normalized.user_type === "admin"
  ) {
    currentUserType = normalized.user_type;
  }
  if (Object.keys(normalized).length === 0) return;
  void setAnalyticsUserProperties(normalized).catch(() => {});
}

export function setUserType(userType: AnalyticsUserType) {
  currentUserType = userType;
  setUserProperties({ user_type: userType });
}

export function setUserId(userId: string | null) {
  void setAnalyticsUserId(userId).catch(() => {});
}

export function logAppOpen() {
  logEvent("app_open");
}

export function logSession(trigger: "cold_start" | "foreground", sessionCount?: number) {
  logEvent("session", {
    trigger,
    ...(sessionCount !== undefined ? { session_count: sessionCount } : {}),
  });
}

export function logScreenView(screenName: string, screenClass?: string) {
  currentScreenName = screenName || currentScreenName;
  logEvent("screen_view", {
    screen_name: screenName,
    screen_class: screenClass || screenName,
  });
}

export function logLogin(method: string) {
  logEvent("login", { method });
  logEvent("login_success", { method });
}

export function logSignUp(method: string) {
  logEvent("sign_up", { method });
  logEvent("signup_success", { method });
}

export function logSongPlay(params: {
  song_id: string;
  song_title: string;
  artist: string;
  source_screen: string;
}) {
  logEvent("song_play", {
    song_id: params.song_id.slice(0, 100),
    song_title: params.song_title.slice(0, 100),
    artist: params.artist.slice(0, 100),
    source_screen: params.source_screen.slice(0, 100),
  });
}

export function logSongComplete(params: {
  song_id: string;
  listen_duration_seconds: number;
}) {
  logEvent("song_complete", {
    song_id: params.song_id.slice(0, 100),
    listen_duration_seconds: Math.max(0, Math.round(params.listen_duration_seconds)),
  });
}

export function logDownloadComplete(params: {
  song_id: string;
  source_screen?: string;
  user_type?: AnalyticsUserType;
  quality?: string;
}) {
  logEvent("download_complete", {
    song_id: params.song_id.slice(0, 100),
    source_screen: (params.source_screen || currentScreenName).slice(0, 100),
    user_type: params.user_type || currentUserType,
    ...(params.quality ? { quality: params.quality.slice(0, 40) } : {}),
  });
}

export function logSearch(searchTerm: string, resultsCount: number, sourceScreen?: string) {
  logEvent("search", {
    search_term: searchTerm.slice(0, 100),
    results_count: Math.max(0, Math.round(resultsCount)),
    source_screen: (sourceScreen || currentScreenName).slice(0, 100),
    user_type: currentUserType,
  });
}

export function logPlaylistCreate(playlistName: string, songCount: number, sourceScreen?: string) {
  logEvent("playlist_create", {
    playlist_name: playlistName.slice(0, 100),
    song_count: Math.max(0, Math.round(songCount)),
    source_screen: (sourceScreen || currentScreenName).slice(0, 100),
    user_type: currentUserType,
  });
}

export function logLikeSong(songId: string) {
  logEvent("like_song", {
    song_id: songId.slice(0, 100),
  });
}

export function logSharePlaylist(playlistId: string) {
  logEvent("share_playlist", {
    playlist_id: playlistId.slice(0, 100),
  });
}

export function logMavAiQuery(queryType: "text" | "voice", resultCount: number) {
  logEvent("mav_ai_query", {
    query_type: queryType,
    result_count: Math.max(0, Math.round(resultCount)),
  });
}

export function logNotificationOpen(campaignId: string) {
  logEvent("notification_open", {
    campaign_id: campaignId.slice(0, 100),
  });
}

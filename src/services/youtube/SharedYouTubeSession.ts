import "./runtime";
import { Helpers, Innertube, Parser, Platform, Player, YTNodes } from "youtubei.js/react-native";
import { Jinter } from "jintr";
import { fetch as streamFetch } from "expo/fetch";
import { FALLBACK_CONTENT_COUNTRY, getActiveContentCountry, normalizeIsoCountryCode } from "@/lib/countryPreferences";
import { bestYouTubeSongThumbnail, bestYouTubeThumbnail, youTubeArtworkUrl } from "./YouTubeArtwork";
import { validArtistChannelId, type NativeArtist } from "./YouTubeArtists";
import type { NativeHomeSection, NativePlaylist, NativeTrack } from "./YouTubeMusic";

// YouTube sends this command on player-error responses with either
// authRequiredCommand or showEngagementPanelEndpoint. Register a tolerant shape
// before parsing any response so youtubei.js avoids noisy JIT warnings and
// never throws when one variant field is omitted.
class PlayerErrorCommand extends Helpers.YTNode {
  static type = "PlayerErrorCommand";
  command: {
    click_tracking_params?: string;
    auth_required_command?: InstanceType<typeof YTNodes.NavigationEndpoint>;
    show_engagement_panel_endpoint?: InstanceType<typeof YTNodes.NavigationEndpoint>;
  };

  constructor(data: any) {
    super();
    const cmd = data?.command;
    this.command = {
      click_tracking_params: cmd?.clickTrackingParams,
      ...(cmd?.authRequiredCommand
        ? { auth_required_command: new YTNodes.NavigationEndpoint(cmd.authRequiredCommand) }
        : {}),
      ...(cmd?.showEngagementPanelEndpoint
        ? { show_engagement_panel_endpoint: new YTNodes.NavigationEndpoint(cmd.showEngagementPanelEndpoint) }
        : {}),
    };
  }
}

Parser.addRuntimeParser("PlayerErrorCommand", PlayerErrorCommand);

// Interpret player transforms rather than asking Hermes to compile remote code.
Platform.shim.eval = (data, env) => {
  const interpreter = new Jinter();
  for (const [name, value] of Object.entries(env)) interpreter.defineObject(name, value);
  return interpreter.evaluate(`(function() { ${data.output}\n })()`);
};
Platform.shim.uuidv4 = () => globalThis.crypto.randomUUID();

export async function timedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const upstream = init?.signal;
  if (upstream?.aborted) cancel();
  else upstream?.addEventListener("abort", cancel, { once: true });
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  // A stuck player request must leave time for the next client within invoke's
  // overall deadline. Catalog and player-script downloads keep the normal cap.
  const timeout = setTimeout(cancel, /\/youtubei\/[^/]+\/player(?:[?#]|$)/.test(url) ? 6000 : 12000);
  try {
    // Keep player API and media validation on the same native HTTP stack and
    // anonymous cookie scope. Device WebView cookies must not change extraction.
    const response = await streamFetch(input, { ...init, credentials: "omit", signal: controller.signal });
    // Catalog JSON and player JavaScript are UTF-8 text. Decode on Expo's
    // HTTP stack before buffering: React Native's global Response converts
    // ArrayBuffer bodies to Latin-1 when text()/json() is called.
    const body = await response.text();
    const buffered = new Response(
      response.status === 204 || response.status === 205 || response.status === 304 ? null : body,
      { status: response.status, statusText: response.statusText, headers: response.headers }
    );
    Object.defineProperty(buffered, "url", { value: response.url });
    return buffered;
  } finally {
    clearTimeout(timeout);
    upstream?.removeEventListener("abort", cancel);
  }
}

// No MMKV or account dependency; the two mobile platforms share this service.
const values = new Map<string, ArrayBuffer>();
const cache = {
  cache_dir: "",
  get: async (key: string) => values.get(key),
  set: async (key: string, value: ArrayBuffer) => {
    if (values.size >= 24) values.delete(values.keys().next().value!);
    values.set(key, value);
  },
  remove: async (key: string) => {
    values.delete(key);
  },
};

const sessions = new Map<string, Promise<Innertube>>();
const MAX_COUNTRY_SESSIONS = 4;

// YouTube Music's context.client.gl rejects "ZZ" (Worldwide) and 68 ISO codes
// with HTTP 400 INVALID_ARGUMENT. Send FALLBACK_CONTENT_COUNTRY as client.gl
// while preserving the user's selected country in formData and discovery queries.
const UNSUPPORTED_YTMUSIC_GL_CODES = new Set([
  "ZZ",
  "AL", "AO", "AG", "AW", "BS", "BZ", "BJ", "BM", "BW", "VG", "BF", "CM",
  "CV", "KY", "TD", "CN", "KM", "CG", "CD", "CU", "CI", "DJ", "DM", "ER",
  "ET", "FJ", "GA", "GM", "GI", "GD", "GN", "GW", "HT", "IR", "KG", "LR",
  "MO", "MV", "ML", "MU", "FM", "MC", "MN", "MZ", "MM", "NA", "NE", "RW",
  "WS", "SM", "SC", "SL", "SB", "SO", "KN", "LC", "SD", "SR", "TJ", "TG",
  "TO", "TT", "TM", "TC", "UZ", "VU", "VA", "ZM",
]);

function createSession(country: string) {
  const gl = UNSUPPORTED_YTMUSIC_GL_CODES.has(country) ? FALLBACK_CONTENT_COUNTRY : country;
  return Innertube.create({
    lang: "en",
    location: gl,
    cache,
    fetch: timedFetch,
    enable_session_cache: false,
    retrieve_player: false,
  });
}

export function youtube(country?: string) {
  const resolved = normalizeIsoCountryCode(country) ?? getActiveContentCountry();
  const existing = sessions.get(resolved);
  if (existing) {
    sessions.delete(resolved);
    sessions.set(resolved, existing);
    return existing;
  }
  const client = createSession(resolved).catch((error) => {
    if (sessions.get(resolved) === client) sessions.delete(resolved);
    throw error;
  });
  if (sessions.size >= MAX_COUNTRY_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (oldestKey !== undefined) sessions.delete(oldestKey);
  }
  sessions.set(resolved, client);
  return client;
}

const playerRequests = new WeakMap<Innertube, Promise<void>>();
export async function preparePlayer(yt: Innertube) {
  if (yt.session.player) return;
  let pending = playerRequests.get(yt);
  if (!pending) {
    pending = Player.create(cache, timedFetch)
      .then((player) => {
        yt.session.player = player;
      })
      .finally(() => {
        playerRequests.delete(yt);
      });
    playerRequests.set(yt, pending);
  }
  await pending;
}

const requests = new Map<string, AbortController>();
export function cancelRequest(id: string) {
  requests.get(id)?.abort();
}

export async function request<T>(id: string, run: (check: () => void, signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  requests.set(id, controller);
  const check = () => {
    if (controller.signal.aborted) throw new Error("Mavrixfy request cancelled");
  };
  try {
    const result = await run(check, controller.signal);
    check();
    return result;
  } finally {
    requests.delete(id);
  }
}

export function safeError(error: unknown) {
  return (error instanceof Error ? error.message : String(error))
    .replace(/https?:\/\/[^\s"']+/gi, "[URL]")
    .replace(/(?:authorization|cookie|(?:po_?)?token|signature)\s*[:=]\s*[^\r\n;,]+/gi, "[redacted]")
    .slice(0, 400);
}

function trackPlayCount(label: string): number | undefined {
  const match = label.trim().match(/^(\d[\d,]*(?:\.\d+)?)\s*(K|M|B|lakh|crore)?\s+(?:views?|plays?)$/i);
  if (!match) return;
  const scale: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9, lakh: 1e5, crore: 1e7 };
  const count = Number(match[1].replace(/,/g, "")) * (scale[match[2]?.toLowerCase()] ?? 1);
  if (Number.isFinite(count) && count > 0) return Math.round(count);
}

export function track(item: InstanceType<typeof YTNodes.MusicResponsiveListItem>): NativeTrack | undefined {
  if (!item.id || !/^[\w-]{11}$/.test(item.id)) return;
  const labels = item.flex_columns?.[1]?.title.runs ?? [];
  const playCount = trackPlayCount(item.views ?? "") ?? labels.map((label) => trackPlayCount(label.text)).find((count) => count != null);
  const fallbackArtistSegment = item.flex_columns?.[1]?.title?.toString()?.split("•")?.[0]?.trim() || "";
  const validFallbackArtist =
    fallbackArtistSegment && !/^\d+:\d{2}$/.test(fallbackArtistSegment) && !/\b(?:views?|plays?)\b/i.test(fallbackArtistSegment)
      ? fallbackArtistSegment
      : "";
  const artistName = item.artists?.map((artist) => artist.name).join(", ") || item.author?.name || validFallbackArtist || "Mavrixfy Music";
  const albumName = item.album?.name?.trim() || "";
  return {
    videoId: item.id,
    title: item.title || "Mavrixfy Music track",
    artist: artistName,
    ...(albumName ? { album: albumName } : {}),
    artists: item.artists?.flatMap((artist) => (artist.channel_id && validArtistChannelId(artist.channel_id) ? [{ id: artist.channel_id, name: artist.name }] : [])),
    coverUrl: youTubeArtworkUrl(bestYouTubeSongThumbnail(item.thumbnails)),
    duration: item.duration?.seconds || 0,
    ...(playCount != null ? { playCount } : {}),
  };
}

export function artistItem(
  item: InstanceType<typeof YTNodes.MusicResponsiveListItem> | InstanceType<typeof YTNodes.MusicTwoRowItem>
): NativeArtist | undefined {
  if (item.item_type !== "artist" || !item.id || !validArtistChannelId(item.id)) return;
  const thumbnails = item.is(YTNodes.MusicResponsiveListItem) ? item.thumbnails : item.thumbnail;
  return {
    id: item.id,
    name: item.is(YTNodes.MusicResponsiveListItem) ? item.name || item.title || "Artist" : item.title.toString(),
    coverUrl: youTubeArtworkUrl(bestYouTubeThumbnail(thumbnails)),
    subscribers: item.subscribers,
  };
}

const releaseShelfTitle = /\b(?:new releases?|new albums?(?:\s*&\s*singles)?|new music(?! videos?\b)|latest releases?|fresh releases?)\b/i;
const chartShelfTitle = /\b(?:trending|charts|top (?:songs|tracks))\b/i;

export function parseHomeShelves(
  homeSections: Iterable<InstanceType<typeof YTNodes.MusicCarouselShelf> | InstanceType<typeof YTNodes.MusicTastebuilderShelf>>,
  feed: "home" | "explore"
) {
  const songs: NativeTrack[] = [];
  const playlists: NativePlaylist[] = [];
  const sections: NativeHomeSection[] = [];
  for (const section of homeSections) {
    if (!section.is(YTNodes.MusicCarouselShelf)) continue;
    const row: NativeHomeSection = {
      id: `youtube-${feed === "explore" ? "explore" : "shelf"}-${sections.length}`,
      title: section.header?.title?.toString() || "Explore Mavrixfy Music",
      songs: [],
      playlists: [],
    };
    for (const item of section.contents) {
      if (item.is(YTNodes.MusicResponsiveListItem)) {
        if (item.item_type !== "song") continue;
        const song = track(item);
        if (song) row.songs.push(song);
      } else if (item.is(YTNodes.MusicTwoRowItem)) {
        const videoId = item.endpoint.payload.videoId;
        if (item.item_type === "song" && typeof videoId === "string" && /^[\w-]{11}$/.test(videoId)) {
          row.songs.push({
            videoId,
            title: item.title.toString(),
            artist: item.artists?.map((artist) => artist.name).join(", ") || item.author?.name || "Mavrixfy Music",
            artists: item.artists?.flatMap((artist) =>
              artist.channel_id && validArtistChannelId(artist.channel_id) ? [{ id: artist.channel_id, name: artist.name }] : []
            ),
            coverUrl: youTubeArtworkUrl(bestYouTubeSongThumbnail(item.thumbnail)),
            duration: 0,
          });
        } else if (item.id && (item.item_type === "playlist" || (item.item_type === "album" && item.id.startsWith("MPRE")))) {
          const playlistId = item.id.replace(/^VL/, "");
          const owner = item.subtitle.runs
            ?.flatMap((run) => ("endpoint" in run ? [{ id: run.endpoint?.payload?.browseId, name: run.text }] : []))
            .find((run) => /^UC[\w-]{22}$/.test(run.id || ""));
          row.playlists.push({
            id: playlistId,
            name: item.title.toString(),
            coverUrl: youTubeArtworkUrl(bestYouTubeThumbnail(item.thumbnail)),
            kind: item.item_type === "album" ? "album" : "playlist",
            songCount: Number.parseInt(item.item_count || "", 10) || 0,
            description: item.subtitle.toString(),
            ownerChannelId: owner?.id,
            ownerName: owner?.name,
            url:
              item.item_type === "album"
                ? `https://music.youtube.com/browse/${encodeURIComponent(playlistId)}`
                : `https://music.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`,
          });
        }
      }
    }
    row.category = releaseShelfTitle.test(row.title) ? "new-releases" : chartShelfTitle.test(row.title) ? "trending" : "discover";
    if (row.songs.length || row.playlists.length) {
      sections.push(row);
      songs.push(...row.songs);
      playlists.push(...row.playlists);
    }
  }
  return { songs, playlists, sections };
}

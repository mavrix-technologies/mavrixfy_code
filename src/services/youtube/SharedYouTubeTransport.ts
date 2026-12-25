import { type Innertube, Parser, YTNodes } from "youtubei.js/react-native";
import { bestYouTubeSongThumbnail, bestYouTubeThumbnail, youTubeArtworkUrl } from "./YouTubeArtwork";
import type { NativeHomeSection, NativePlaylist, PlaylistPage, YouTubeNative, YouTubeVideoStream } from "./YouTubeMusic";
import { officialMusicVideoSearchQueries, selectOfficialMusicVideo } from "./officialMusicVideo";
import { type NativeArtist, type NativeArtistDetails } from "./YouTubeArtists";
import { getActiveContentCountry, normalizeIsoCountryCode } from "@/lib/countryPreferences";
import {
  artistItem,
  cancelRequest,
  parseHomeShelves,
  request,
  track,
  youtube,
} from "./SharedYouTubeSession";
import {
  YouTubeExtractionError,
  rejectYouTubeStreamProfile,
  resetYouTubeVerification,
  resolveYouTubeMediaStream,
} from "./SharedYouTubeStreamResolver";

export { YouTubeExtractionError };

type ArtistPage = Awaited<ReturnType<Innertube["music"]["getArtist"]>>;
function topSongsEndpoint(page: ArtistPage) {
  const shelf = page.sections.find(section => section.is(YTNodes.MusicShelf) && section.contents.some(item => !!track(item)));
  return shelf?.is(YTNodes.MusicShelf) ? shelf.endpoint : undefined;
}
// Retain only the small navigation endpoint, not the artist's entire parsed graph.
const artistSongEndpoints = new Map<string, { endpoint: NonNullable<ReturnType<typeof topSongsEndpoint>>; at: number }>();
const artistCursors = new Map<string, { channelId: string; token?: string; endpoint?: InstanceType<typeof YTNodes.NavigationEndpoint>; at: number }>();
type MusicPlaylist = Awaited<ReturnType<Innertube["music"]["getPlaylist"]>>;
const continuations = new Map<string, { playlistId: string; page: MusicPlaylist; at: number }>();
let sequence = 0;

export const sharedYouTubeTransport: YouTubeNative = {
  home(id, onFirstPage, country) {
    return request(id, async check => {
      const yt = await youtube(country); check();
      const page = await yt.music.getHomeFeed(); check();
      // One additional page expands playlist discovery without an unbounded
      // crawl. A failed continuation leaves the first page usable.
      const homeSections = [...(page.sections || [])];
      onFirstPage?.(parseHomeShelves(homeSections, "home"));
      if (page.has_continuation) {
        try { const more = await page.getContinuation(); check(); homeSections.push(...(more.sections || [])); }
        catch { check(); }
      }
      return parseHomeShelves(homeSections, "home");
    });
  },
  explore(id, country) {
    return request(id, async check => {
      const yt = await youtube(country); check();
      const page = await yt.music.getExplore(); check();
      const feed = parseHomeShelves(page.sections || [], "explore");
      if (!feed.sections.length) throw new Error("YouTube Music Explore is unavailable.");
      return feed;
    });
  },
  moodsAndGenres(id, country) {
    return request(id, async check => {
      const yt = await youtube(country); check();
      const response = await yt.actions.execute("/browse", {
        browseId: "FEmusic_moods_and_genres",
        client: "YTMUSIC",
      });
      check();
      const buttons = Parser.parseResponse(response.data).contents_memo?.getType(YTNodes.MusicNavigationButton) || [];
      const seen = new Set<string>();
      const categories: { id: string; title: string }[] = [];
      for (const button of buttons) {
        const title = button.button_text?.trim();
        if (!title) continue;
        const key = title.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const browseParams = String(button.endpoint?.payload?.params || "");
        categories.push({ id: browseParams || key, title });
      }
      return categories;
    });
  },
  officialGenrePlaylists(genres, id, country) {
    return request(id, async check => {
      const resolved = normalizeIsoCountryCode(country) ?? getActiveContentCountry();
      const yt = await youtube(resolved); check();
      const response = await yt.actions.execute("/browse", {
        browseId: "FEmusic_moods_and_genres",
        client: "YTMUSIC",
      });
      check();
      const buttons = Parser.parseResponse(response.data).contents_memo?.getType(YTNodes.MusicNavigationButton) || [];
      // Dynamically match the official chart shelf names against YouTube Music's
      // own Moods & Genres buttons — zero hardcoded country-to-language maps.
      const lowerSources = genres.map(g => g.trim().toLowerCase()).filter(Boolean);
      const matchedButtons: InstanceType<typeof YTNodes.MusicNavigationButton>[] = [];
      const seenLabels = new Set<string>();
      for (const source of lowerSources) {
        const match = buttons.find(b => {
          const label = b.button_text?.trim().toLowerCase() || "";
          return label.length > 2 && !seenLabels.has(label) && (label === source || source.includes(label));
        });
        if (match) {
          seenLabels.add(match.button_text.trim().toLowerCase());
          matchedButtons.push(match);
          if (matchedButtons.length >= 4) break;
        }
      }
      if (!matchedButtons.length) return [];

      const pages = await Promise.allSettled(
        matchedButtons.map(btn => btn.endpoint.call(yt.actions, { client: "YTMUSIC" }))
      );
      check();

      const sections: NativeHomeSection[] = [];
      const seenTitles = new Set<string>();
      pages.forEach((result, idx) => {
        if (result.status !== "fulfilled") return;
        const pageLabel = matchedButtons[idx].button_text.trim();
        const shelves = Parser.parseResponse(result.value.data).contents_memo?.getType(YTNodes.MusicCarouselShelf) || [];
        const orderedShelves = [...shelves].sort((a, b) => {
          const aFeat = /featured playlists/i.test(a.header?.title?.toString() || "") ? 1 : 0;
          const bFeat = /featured playlists/i.test(b.header?.title?.toString() || "") ? 1 : 0;
          return bFeat - aFeat;
        });
        let addedFromPage = 0;
        for (const shelf of orderedShelves) {
          const rawTitle = shelf.header?.title?.toString()?.trim() || "";
          if (!rawTitle) continue;
          const title = /^featured playlists$/i.test(rawTitle) ? pageLabel : rawTitle;
          const titleKey = title.toLowerCase();
          if (seenTitles.has(titleKey)) continue;
          const items = shelf.contents.filterType(YTNodes.MusicTwoRowItem) || [];
          const playlists: NativePlaylist[] = [];
          const seenIds = new Set<string>();
          for (const item of items) {
            if (!item.id || item.item_type !== "playlist") continue;
            const playlistId = item.id.replace(/^VL/, "");
            if (seenIds.has(playlistId)) continue;
            seenIds.add(playlistId);
            playlists.push({
              id: playlistId,
              name: item.title.toString(),
              coverUrl: youTubeArtworkUrl(bestYouTubeThumbnail(item.thumbnail)),
              kind: "playlist",
              songCount: Number.parseInt(item.item_count || "", 10) || 0,
              description: item.subtitle?.toString() || "YouTube Music",
              url: `https://music.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`,
            });
            if (playlists.length >= 12) break;
          }
          if (playlists.length >= 4) {
            seenTitles.add(titleKey);
            sections.push({
              id: `youtube-official-mood-${titleKey.replace(/[^a-z0-9]+/g, "-")}`,
              title,
              category: "discover",
              songs: [],
              playlists,
            });
            addedFromPage++;
            if (addedFromPage >= 2) break;
          }
        }
      });
      return sections;
    });
  },
  officialFeaturedPlaylists(queries, id, country) {
    return request(id, async check => {
      const resolved = normalizeIsoCountryCode(country) ?? getActiveContentCountry();
      const yt = await youtube(resolved); check();
      // YouTube Music's official "Featured playlists" search filter returns
      // curated RDCLAK5uy_ playlists rather than random community playlists.
      const FEATURED_PLAYLISTS_PARAMS = "EgeKAQQoADgBagwQDhAKEAMQBRAJEAo=";
      const results = await Promise.allSettled(
        queries.map(entry =>
          yt.actions.execute("/search", {
            query: entry.query,
            params: FEATURED_PLAYLISTS_PARAMS,
            client: "YTMUSIC",
          })
        )
      );
      check();

      const sections: NativeHomeSection[] = [];
      const globalSeenIds = new Set<string>();
      results.forEach((result, idx) => {
        if (result.status !== "fulfilled") return;
        const { title, query } = queries[idx];
        const parsed = Parser.parseResponse(result.value.data);
        const shelf = parsed.contents_memo?.getType(YTNodes.MusicShelf)?.[0];
        const items = shelf?.contents?.filterType(YTNodes.MusicResponsiveListItem) || [];
        const playlists: NativePlaylist[] = [];
        for (const item of items) {
          if (!item.id || !item.id.includes("RDCLAK5uy_")) continue;
          const playlistId = item.id.replace(/^VL/, "");
          if (globalSeenIds.has(playlistId)) continue;
          const cleanTitle = (item.title || "").replace(/\s+/g, " ").trim();
          if (!cleanTitle) continue;
          globalSeenIds.add(playlistId);
          playlists.push({
            id: playlistId,
            name: cleanTitle,
            coverUrl: youTubeArtworkUrl(bestYouTubeThumbnail(item.thumbnails)),
            kind: "playlist",
            songCount: Number.parseInt(item.item_count || "", 10) || 0,
            description: (item.author?.name || item.authors?.map(a => a.name).join(", ") || "YouTube Music").replace(/\s+/g, " ").trim(),
            url: `https://music.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`,
          });
          if (playlists.length >= 12) break;
        }
        if (playlists.length >= 3) {
          sections.push({
            id: `youtube-featured-${resolved}-${query.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
            title,
            category: "discover",
            songs: [],
            playlists,
          });
        }
      });
      return sections;
    });
  },
  playlistCharts(country, id) {
    return request(id, async check => {
      const resolved = normalizeIsoCountryCode(country) ?? getActiveContentCountry();
      const yt = await youtube(resolved); check();
      // Echo-Music pattern: send formData.selectedValues for the chosen country,
      // and retry without formData if YouTube rejects the country filter.
      let response;
      try {
        response = await yt.actions.execute("/browse", {
          browseId: "FEmusic_charts",
          client: "YTMUSIC",
          formData: { selectedValues: [resolved] },
        });
      } catch {
        check();
        response = await yt.actions.execute("/browse", {
          browseId: "FEmusic_charts",
          client: "YTMUSIC",
        });
      }
      check();
      const parsed = Parser.parseResponse(response.data);
      const shelves = parsed.contents_memo?.getType(YTNodes.MusicCarouselShelf) || [];
      const feed = parseHomeShelves(shelves, "explore");

      // Echo-Music fallback: parse gridRenderer chart shelves when YouTube serves
      // a grid layout instead of a carousel shelf.
      const grids = parsed.contents_memo?.getType(YTNodes.Grid) || [];
      for (const grid of grids) {
        const items = grid.contents || [];
        const playlists: NativePlaylist[] = [];
        for (const item of items) {
          if (!item.is(YTNodes.MusicTwoRowItem)) continue;
          if (!item.id || (item.item_type !== "playlist" && !(item.item_type === "album" && item.id.startsWith("MPRE")))) continue;
          const playlistId = item.id.replace(/^VL/, "");
          playlists.push({
            id: playlistId,
            name: item.title.toString(),
            coverUrl: youTubeArtworkUrl(bestYouTubeThumbnail(item.thumbnail)),
            kind: item.item_type === "album" ? "album" : "playlist",
            songCount: Number.parseInt(item.item_count || "", 10) || 0,
            description: item.subtitle?.toString() || "",
            url: item.item_type === "album"
              ? `https://music.youtube.com/browse/${encodeURIComponent(playlistId)}`
              : `https://music.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`,
          });
        }
        if (playlists.length) {
          const title = grid.header?.is(YTNodes.GridHeader) ? grid.header.title?.toString() : undefined;
          const section: NativeHomeSection = {
            id: `youtube-charts-grid-${feed.sections.length}`,
            title: title || "Charts",
            category: "trending",
            songs: [],
            playlists,
          };
          feed.sections.push(section);
          feed.playlists.push(...playlists);
        }
      }

      // Extract YouTube's ranked Top Artists shelf directly from FEmusic_charts.
      const artists: NativeArtist[] = [];
      const seenArtists = new Set<string>();
      for (const shelf of shelves) {
        if (!/top artists/i.test(shelf.header?.title?.toString() || "")) continue;
        for (const item of shelf.contents) {
          if (!item.is(YTNodes.MusicResponsiveListItem, YTNodes.MusicTwoRowItem)) continue;
          const artist = artistItem(item);
          if (artist && !seenArtists.has(artist.id)) {
            seenArtists.add(artist.id);
            artists.push(artist);
          }
        }
      }
      return { ...feed, artists };
    });
  },
  cancel(id) { cancelRequest(id); },
  discardPlaylistCursor(cursor) { continuations.delete(cursor); },
  rejectStream(id) { rejectYouTubeStreamProfile(id); },
  search(query, filter, id, country) {
    return request(id, async check => {
      const yt = await youtube(country); check();
      const results = await Promise.allSettled([
        filter === "all" || filter === "songs" ? yt.music.search(query, { type: "song" }) : undefined,
        filter === "all" || filter === "playlists" ? yt.music.search(query, { type: "playlist" }) : undefined,
        filter === "all" || filter === "artists" ? yt.music.search(query, { type: "artist" }) : undefined,
        filter === "all" || filter === "albums" ? yt.music.search(query, { type: "album" }) : undefined,
      ]); check();
      if (results.every(result => result.status === "rejected" || !result.value)) {
        const failed = results.find(result => result.status === "rejected");
        throw failed?.status === "rejected" ? failed.reason : new Error("Search unavailable");
      }
      const [songsPage, playlistsPage, artistsPage, albumsPage] = results.map(result => result.status === "fulfilled" ? result.value : undefined);
      const items = (page: typeof songsPage) => (page?.contents || []).flatMap(section =>
        section.is(YTNodes.MusicShelf) ? [...section.contents.as(YTNodes.MusicResponsiveListItem)] : []);
      const songs = items(songsPage).flatMap(item => {
        if (item.item_type !== "song") return [];
        const song = track(item);
        return song ? [song] : [];
      });
      return {
        albums: items(albumsPage).flatMap(item => item.item_type === "album" && item.id?.startsWith("MPRE") ? [{
          id: item.id, name: item.title || "Album", coverUrl: youTubeArtworkUrl(bestYouTubeThumbnail(item.thumbnails)),
          songCount: 0, url: `https://music.youtube.com/browse/${item.id}`, description: item.subtitle?.toString() || "", kind: "album" as const,
        }] : []),
        artists: items(artistsPage).flatMap(item => { const artist = artistItem(item); return artist ? [artist] : []; }),
        songs,
        playlists: items(playlistsPage).flatMap(item => item.id ? [{ id: item.id.replace(/^VL/, ""),
          name: item.title || item.name || "Playlist", coverUrl: youTubeArtworkUrl(bestYouTubeThumbnail(item.thumbnails)),
          songCount: Number(item.item_count) || 0,
          ownerChannelId: item.author?.channel_id || item.authors?.[0]?.channel_id,
          ownerName: item.author?.name || item.authors?.[0]?.name,
          description: item.author?.name || item.authors?.map(author => author.name).join(", ") || "Playlist",
          url: `https://music.youtube.com/playlist?list=${encodeURIComponent(item.id.replace(/^VL/, ""))}`,
        }] : []),
      };
    });
  },
  searchSuggestions(query, id, country) {
    return request(id, async check => {
      const yt = await youtube(country); check();
      const sections = await yt.music.getSearchSuggestions(query); check();
      const seen = new Set<string>();
      const suggestions: string[] = [];
      const pushSuggestion = (value: unknown) => {
        const label = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
        if (!label) return;
        const key = label.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        suggestions.push(label);
      };
      for (const section of sections || []) {
        for (const item of section.contents || []) {
          if (item.is(YTNodes.SearchSuggestion)) {
            pushSuggestion(item.suggestion?.toString());
          }
        }
      }
      if (!suggestions.length) {
        for (const section of sections || []) {
          for (const item of section.contents || []) {
            if (item.is(YTNodes.MusicResponsiveListItem)) {
              pushSuggestion(item.title);
            }
          }
        }
      }
      return suggestions.slice(0, 10);
    });
  },
  artist(channelId, id, country) {
    return request(id, async check => {
      const yt = await youtube(country); check();
      const page = await yt.music.getArtist(channelId); check();
      const endpoint = topSongsEndpoint(page);
      if (endpoint) {
        if (artistSongEndpoints.size >= 32) artistSongEndpoints.delete(artistSongEndpoints.keys().next().value!);
        artistSongEndpoints.set(channelId, { endpoint, at: Date.now() });
      }
      const header = page.header;
      const thumbnails = header?.is(YTNodes.MusicVisualHeader) ? header.foreground_thumbnail.length ? header.foreground_thumbnail : header.thumbnail
        : header?.is(YTNodes.MusicImmersiveHeader) ? header.thumbnail?.contents : [];
      const result: NativeArtistDetails = { id: channelId, name: header?.title?.toString() || "Artist",
        coverUrl: youTubeArtworkUrl(bestYouTubeThumbnail(thumbnails)),
        description: header?.is(YTNodes.MusicImmersiveHeader) ? header.description.toString() : "",
        songs: [], albums: [], artists: [], hasMoreSongs: false };
      if (!result.description) result.description = page.page.contents_memo?.getType(YTNodes.MusicDescriptionShelf)?.[0]?.description.toString() || "";
      for (const section of page.sections) {
        if (section.is(YTNodes.MusicShelf)) {
          if (!result.songs.length) {
            result.songs = section.contents.flatMap(item => { const song = track(item); return song ? [song] : []; });
            result.hasMoreSongs = !!section.endpoint;
          }
        } else {
          for (const item of section.contents) {
            if (!item.is(YTNodes.MusicTwoRowItem, YTNodes.MusicResponsiveListItem)) continue;
            const artist = artistItem(item);
            if (artist) result.artists.push(artist);
            else if (item.item_type === "album" && item.id) {
              result.albums.push({ id: item.id, name: item.title?.toString() || "Album",
                coverUrl: youTubeArtworkUrl(bestYouTubeThumbnail(item.is(YTNodes.MusicTwoRowItem) ? item.thumbnail : item.thumbnails)),
                url: `https://music.youtube.com/browse/${item.id}`, songCount: 0, description: "", kind: "album" });
            }
          }
        }
      }
      result.albums = [...new Map(result.albums.map(album => [album.id, album])).values()];
      result.artists = [...new Map(result.artists.map(artist => [artist.id, artist])).values()];
      return result;
    });
  },
  artistSongs(channelId, cursor, id, country) {
    return request(id, async check => {
      const yt = await youtube(country); check();
      let response;
      if (cursor) {
        const cached = artistCursors.get(cursor);
        if (!cached || cached.channelId !== channelId || Date.now() - cached.at > 180000)
          throw new Error("Artist page expired. Please reopen the artist.");
        response = cached.endpoint ? await cached.endpoint.call(yt.actions, { client: "YTMUSIC" })
          : await yt.actions.execute("/browse", { client: "YTMUSIC", continuation: cached.token });
      } else {
        const cached = artistSongEndpoints.get(channelId);
        const endpoint = cached && Date.now() - cached.at < 1200000 ? cached.endpoint : topSongsEndpoint(await yt.music.getArtist(channelId)); check();
        if (!endpoint) return { songs: [], cursor: "" };
        response = await endpoint.call(yt.actions, { client: "YTMUSIC" });
      }
      check();
      const parsed = Parser.parseResponse(response.data);
      const shelf = parsed.contents_memo?.getType(YTNodes.MusicPlaylistShelf)?.[0] || parsed.contents_memo?.getType(YTNodes.MusicShelf)?.[0];
      const continuation = parsed.continuation_contents;
      const appended = parsed.on_response_received_actions?.filterType(YTNodes.AppendContinuationItemsAction)?.[0]?.contents;
      const contents = continuation && "contents" in continuation ? continuation.contents : shelf?.contents || appended;
      const songs = (contents?.filterType(YTNodes.MusicResponsiveListItem) || []).flatMap(item => { const song = track(item); return song ? [song] : []; });
      const token = continuation && "continuation" in continuation ? continuation.continuation : shelf?.continuation;
      const endpoint = contents?.filterType(YTNodes.ContinuationItem)[0]?.endpoint;
      let next = "";
      if ((typeof token === "string" && token) || endpoint) {
        next = `artist-page-${++sequence}`;
        if (artistCursors.size >= 24) artistCursors.delete(artistCursors.keys().next().value!);
        artistCursors.set(next, { channelId, token: typeof token === "string" ? token : undefined,
          endpoint: token ? undefined : endpoint, at: Date.now() });
      }
      return { songs, cursor: next };
    });
  },
  playlist(playlistId, cursor, id, country) {
    return request(id, async check => {
      const yt = await youtube(country); check();
      const previous = cursor ? continuations.get(cursor) : undefined;
      if (cursor && (!previous || previous.playlistId !== playlistId || Date.now() - previous.at > 180000))
        throw new Error("YouTube playlist continuation expired. Please reopen the playlist.");
      if (!cursor && /^MPRE/.test(playlistId)) {
        const album = await yt.music.getAlbum(playlistId); check();
        const header = album.header;
        const coverUrl = header?.is(YTNodes.MusicResponsiveHeader) ? youTubeArtworkUrl(bestYouTubeThumbnail(header.thumbnail?.contents))
          : header?.is(YTNodes.MusicDetailHeader) ? youTubeArtworkUrl(bestYouTubeThumbnail(header.thumbnails)) : undefined;
        const songs = album.contents.flatMap(item => { const song = track(item); return song ? [song] : []; });
        return { songs, cursor: "", name: header?.title?.toString(), coverUrl, songCount: songs.length };
      }
      const page = previous ? await previous.page.getContinuation() : await yt.music.getPlaylist(playlistId.replace(/^VL/, ""));
      check();
      if (cursor) continuations.delete(cursor);
      const header = page.header;
      const songs = page.items.filterType(YTNodes.MusicResponsiveListItem).flatMap(item => {
        const song = track(item); return song ? [song] : [];
      });
      let next = "";
      if (page.has_continuation) {
        next = `continuation-${++sequence}`;
        if (continuations.size >= 32) continuations.delete(continuations.keys().next().value!);
        continuations.set(next, { playlistId, page, at: Date.now() });
      }
      const coverUrl = header?.is(YTNodes.MusicResponsiveHeader) ? youTubeArtworkUrl(bestYouTubeThumbnail(header.thumbnail?.contents))
        : header?.is(YTNodes.MusicDetailHeader) ? youTubeArtworkUrl(bestYouTubeThumbnail(header.thumbnails)) : undefined;
      const name = header && "title" in header ? header.title?.toString() : undefined;
      const result: PlaylistPage = { songs, cursor: next, name, coverUrl };
      return result;
    });
  },
  related(videoId, id, country) {
    return request(id, async check => {
      const yt = await youtube(country); check();
      const page = await yt.music.getUpNext(videoId, true); check();
      return page.contents.filterType(YTNodes.PlaylistPanelVideo).map(item => ({
        videoId: item.video_id, title: item.title.toString(),
        artist: item.artists?.map(artist => artist.name).join(", ") || item.author || "Mavrixfy Music",
        duration: item.duration.seconds, coverUrl: youTubeArtworkUrl(bestYouTubeSongThumbnail(item.thumbnail)),
      }));
    });
  },
  resolveStream(videoId, quality, id) { return resolveYouTubeMediaStream(videoId, quality, id); },
  resetVerification() { resetYouTubeVerification(); },
  resolveVideoStream(videoId, quality, id) { return resolveYouTubeMediaStream(videoId, quality, id, true) as Promise<YouTubeVideoStream>; },
  resolveOfficialMusicVideo(query, id, country) {
    return request(id, async check => {
      const yt = await youtube(country); check();
      for (const searchQuery of officialMusicVideoSearchQueries(query)) {
        const search = await yt.music.search(searchQuery, { type: "video" }); check();
        const candidates = (search.contents || []).flatMap(section => section.is(YTNodes.MusicShelf) ? section.contents : [])
          .filter(item => item.item_type === "video")
          .map(item => {
            // Classification is on the title's watch endpoint, not the row's
            // optional browse endpoint. Search rows can also omit `id`.
            const titleRun = item.flex_columns[0]?.title.runs?.[0];
            const endpoint = (titleRun && "endpoint" in titleRun ? titleRun.endpoint : undefined) || item.endpoint;
            const payload = endpoint?.payload;
            return {
              videoId: item.id || payload?.videoId || "",
              title: item.title || "",
              durationSeconds: item.duration?.seconds || 0,
              musicVideoType: payload?.watchEndpointMusicSupportedConfigs?.watchEndpointMusicConfig?.musicVideoType || "",
              artists: (item.authors || []).map(author => ({ id: author.channel_id, name: author.name })),
            };
          });
        const matched = selectOfficialMusicVideo(candidates, query);
        if (matched) return matched;
      }
      return null;
    });
  },
};

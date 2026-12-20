import { useEffect, useRef } from "react";
import { getNativeCarClient } from "./NativePlaybackPlayer";
import { getAccountScope, isCurrentAccount } from "@/lib/accountScope";
import { logger } from "@/lib/logger";
import type { Song } from "@/lib/musicData";
import { searchRepository } from "@/lib/searchRepository";
import { playerPersistenceService } from "@/services/player/playerPersistenceService";
import { getEffectiveStreamingQuality, getSettings, isHighQualityEntitled, subscribeSettings, type AppSettings } from "@/lib/storage";

const mediaLibrary = getNativeCarClient();
const emitter = mediaLibrary;

export function useAndroidAuto({
  queue,
  currentSong,
  likedSongs,
  playSong,
  isShuffled,
  repeatMode,
  toggleShuffle,
  toggleRepeat,
  toggleLike,
}: {
  queue: Song[];
  currentSong: Song | null;
  likedSongs: Song[];
  playSong: (song: Song, queue?: Song[]) => Promise<void> | void;
  isShuffled: boolean;
  repeatMode: "off" | "all" | "one";
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  toggleLike: (song: Song) => Promise<void>;
}) {
  const library = useRef({
    queue,
    favorites: likedSongs,
    recent: [] as Song[],
  });
  const actions = useRef({
    playSong,
    toggleShuffle,
    toggleRepeat,
    toggleLike,
    currentSong,
  });
  useEffect(() => {
    actions.current = {
      playSong,
      toggleShuffle,
      toggleRepeat,
      toggleLike,
      currentSong,
    };
  }, [playSong, toggleShuffle, toggleRepeat, toggleLike, currentSong]);
  const searchAbort = useRef<AbortController | null>(null);
  const scopeRef = useRef<ReturnType<typeof getAccountScope> | null>(null);
  const publishedCatalog = useRef({ json: "", id: "" });
  const carSettings = useRef({ streamingQuality: "medium", dataSaverEnabled: false, highQualityUnlocked: false });
  const activeId = currentSong?.id || "";
  const liked = likedSongs.some((song) => song.id === activeId);

  useEffect(() => {
    mediaLibrary?.updateControls?.(activeId, isShuffled, repeatMode, liked);
  }, [activeId, isShuffled, repeatMode, liked]);

  useEffect(() => {
    if (!mediaLibrary) return;
    let active = true;
    const scope = getAccountScope();
    searchAbort.current?.abort();
    library.current = {
      queue,
      favorites: likedSongs,
      recent:
        scopeRef.current && isCurrentAccount(scopeRef.current)
          ? library.current.recent
          : [],
    };
    scopeRef.current = scope;
    const publish = () => {
      const metadata = (songs: Song[]) =>
        songs.slice(0, 100).map(({ id, title, artist, coverUrl, duration, source, audioUrl, youtubeAudioExpiresAt, playbackHeaders }) => ({
          id,
          title,
          artist,
          coverUrl,
          duration,
          source,
          audioUrl,
          youtubeAudioExpiresAt,
          headers: playbackHeaders,
        }));
      const json = JSON.stringify({
        accountId: scope.accountId ?? "guest",
        ...carSettings.current,
        queue: metadata(library.current.queue),
        favorites: metadata(library.current.favorites),
        recent: metadata(library.current.recent),
      });
      if (
        publishedCatalog.current.json === json &&
        publishedCatalog.current.id === activeId
      )
        return;
      publishedCatalog.current = { json, id: activeId };
      mediaLibrary.updateCatalog(json, activeId);
    };
    publish();
    const publishSettings = (settings: AppSettings) => {
      if (!active || !isCurrentAccount(scope)) return;
      carSettings.current = { streamingQuality: getEffectiveStreamingQuality(settings), dataSaverEnabled: settings.dataSaverEnabled,
        highQualityUnlocked: isHighQualityEntitled(settings) };
      publish();
    };
    const unsubscribeSettings = subscribeSettings(publishSettings);
    void getSettings().then(publishSettings).catch(error => logger.warn("[AndroidAuto] Settings sync failed", error));
    void playerPersistenceService
      .getRecentlyPlayed()
      .then((recent) => {
        if (!active || !isCurrentAccount(scope)) return;
        library.current.recent = recent.flatMap((entry) => {
          const song = entry.type === "song" ? (entry.data as Song) : null;
          return song?.id ? [song] : [];
        });
        publish();
      })
      .catch((error) =>
        logger.warn("[AndroidAuto] Recent songs sync failed", error),
      );
    return () => {
      active = false;
      unsubscribeSettings();
    };
  }, [queue, activeId, likedSongs]);

  useEffect(() => {
    if (!emitter) return;
    const controls = emitter.addListener(
      "MavrixfyPlaybackAction",
      ({ action, id }: { action: string; id: string }) => {
        const current = actions.current;
        if (!current.currentSong || current.currentSong.id !== id) return;
        if (action === "shuffle") current.toggleShuffle();
        else if (action === "repeat") current.toggleRepeat();
        else if (action === "like") {
          void current.toggleLike(current.currentSong).catch((error) => {
            logger.warn("[AndroidAuto] Like failed", error);
            mediaLibrary.reportError(
              "Could not update Liked Songs. Try again.",
            );
          });
        }
      },
    );
    const playSelection = async (id: string, requestId: string) => {
      searchAbort.current?.abort();
      const scope = getAccountScope();
      try {
        const groups = Object.values(library.current);
        let selectedQueue = groups.find(songs => songs.some(song => song.id === id));
        let selected = selectedQueue?.find(song => song.id === id);
        if (!selected && mediaLibrary.getSelection) {
          const native = await mediaLibrary.getSelection(id);
          selectedQueue = native.queue.map(track => ({
            id: track.id, title: track.title || "Unknown", artist: track.artist || "Mavrixfy",
            album: track.album || "", genre: "Music", duration: Number(track.duration) || 0,
            coverUrl: track.artwork || "", audioUrl: track.url || "", source: track.source,
            playbackHeaders: track.headers, youtubeAudioExpiresAt: track.youtubeAudioExpiresAt,
          } as Song));
          selected = selectedQueue[native.index]?.id === id ? selectedQueue[native.index] : selectedQueue.find(song => song.id === id);
        }
        if (!isCurrentAccount(scope)) {
          await mediaLibrary.completeSelection(requestId, undefined, "Selection cancelled");
          return;
        }
        if (!selected) {
          mediaLibrary.reportError("This song is no longer available. Select another song.");
          await mediaLibrary.completeSelection(requestId, undefined, "Song unavailable");
          return;
        }
        // The existing app selection owns UI state, queue persistence and source
        // resolution whenever the phone's client is running.
        await actions.current.playSong(selected, selectedQueue);
        await mediaLibrary.completeSelection(requestId, selected.id);
      } catch (error) {
        logger.warn("[AndroidAuto] Selection failed", error);
        await mediaLibrary.completeSelection(requestId, undefined, "Song selection failed");
      }
    };
    const play = emitter.addListener(
      "MavrixfyPlayMediaId",
      ({ id, requestId }: { id: string; requestId: string }) => {
        void playSelection(id, requestId).catch(error => logger.warn("[AndroidAuto] Selection acknowledgement failed", error));
      },
    );
    const search = emitter.addListener(
      "MavrixfyPlaySearch",
      ({ query, requestId }: { query: string; requestId: string }) => {
        searchAbort.current?.abort();
        const first =
          library.current.queue[0] ||
          library.current.recent[0] ||
          library.current.favorites[0];
        if (!query.trim()) {
          if (first) void playSelection(first.id, requestId).catch(error => logger.warn("[AndroidAuto] Selection acknowledgement failed", error));
          else void mediaLibrary.completeSelection(requestId, undefined, "No songs available").catch(error => logger.warn("[AndroidAuto] Selection acknowledgement failed", error));
          return;
        }
        const controller = new AbortController();
        searchAbort.current = controller;
        const scope = getAccountScope();
        void searchRepository(query, "songs", controller.signal)
          .then(async (results) => {
            if (controller.signal.aborted || !isCurrentAccount(scope)) {
              await mediaLibrary.completeSelection(requestId, undefined, "Search cancelled");
              return;
            }
            if (results.songs[0]) {
              await actions.current.playSong(results.songs[0], results.songs);
              await mediaLibrary.completeSelection(requestId, results.songs[0].id);
            } else {
              mediaLibrary.reportError("No songs found. Try another search.");
              await mediaLibrary.completeSelection(requestId, undefined, "No songs found");
            }
          })
          .catch(async (error) => {
            logger.warn("[AndroidAuto] Voice search failed", error);
            mediaLibrary.reportError(
              "Search is unavailable. Check your connection and try again.",
            );
            await mediaLibrary.completeSelection(requestId, undefined, "Search failed");
          }).catch(error => logger.warn("[AndroidAuto] Search acknowledgement failed", error));
      },
    );
    mediaLibrary.setReady?.(true);
    return () => {
      mediaLibrary.setReady?.(false);
      play.remove();
      controls.remove();
      mediaLibrary.updateControls?.("", false, "off", false);
      search.remove();
      searchAbort.current?.abort();
      publishedCatalog.current = { json: "", id: "" };
      mediaLibrary.updateCatalog(
        JSON.stringify({ accountId: getAccountScope().accountId ?? "guest", queue: [], favorites: [], recent: [] }),
        "",
      );
    };
  }, []);
}

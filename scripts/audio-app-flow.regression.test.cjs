const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const test = require("node:test");
const ts = require("typescript");
const { loadAudioPlaybackPolicy } = require("./helpers/load-ts-module.cjs");
const tick = () => new Promise(resolve => setImmediate(resolve));
const ref = current => ({ current });
const noop = () => {};
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };

function load(filename, imports, globals = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, {
    module, exports: module.exports,
    setTimeout: (fn, delay) => delay === 800 ? 0 : setTimeout(fn, delay), clearTimeout,
    ...globals,
    require: name => {
      if (name in imports) return imports[name];
      throw new Error(`Unexpected dependency: ${name}`);
    },
  });
  return module.exports;
}

function fixture({ ready = true, initialization, queueIds = ["a", "b", "c"], nativeIds, activeIndex = 1, youtube = false, preferredSource = false, resolveUrl = async song => song.audioUrl, expoPlayer = {}, triggerAutoplayAppend, listenerTimers } = {}) {
  const songs = queueIds.map(id => ({ id, title: id, artist: "Artist", duration: 180, audioUrl: `https://audio.example/${id}` }));
  let nativeQueue = (nativeIds ?? queueIds).map(id => ({ id, url: `https://audio.example/${id}`, accountId: "guest" }));
  const scheduledDelays = [];
  const calls = [], snapshots = [], progressUpdates = [], foreground = [], saved = [], cleanups = [], events = new Map();
  const options = {
    currentSong: null, currentSongRef: ref(songs[activeIndex]), queueRef: ref(songs), originalQueueRef: ref(songs),
    queueIndexRef: ref(activeIndex), userQueuedSongIdsRef: ref([]), isShuffledRef: ref(false), repeatModeRef: ref("off"),
    isPlayingRef: ref(false), positionSecondsRef: ref(37), durationSecondsRef: ref(180),
    playbackLoadingRef: ref(false), desiredPlayStateRef: ref(false), pendingPlayRequestRef: ref(null), playRequestIdRef: ref(0),
    streamUrlCache: ref(new Map()), isNativeQueueSyncedRef: ref(nativeQueue.length === songs.length),
    playSongRef: ref(noop), togglePlayRef: ref(noop), seekToRef: ref(noop), nextSongRef: ref(noop), prevSongRef: ref(noop),
    likedSongsRef: ref([]), likedSongs: [], sleepTimerRef: ref(null), triggerAutoplayAppend,
    setCurrentSong: noop, setQueue: noop, setSourceQueue: noop, setQueueIndex: noop, setUserQueuedSongIds: noop,
    setIsPlaying: noop, setPlaybackLoading: noop, setIsShuffled: noop, setRepeatMode: noop,
    setNativePosition: value => { options.positionSecondsRef.current = value; }, setNativeDuration: noop, setSeekOverride: noop,
    prefetchAdjacentTrackStreams: noop, showPlaybackNotice: message => calls.push(["notice", message]),
    clearSleepTimer: () => { options.sleepTimerRef.current = null; },
    isPlayerReady: ready, ensurePlayerReady: () => initialization?.promise ?? Promise.resolve(true), canUseLightweightAudioFallback: false,
    resolvePlaybackUrlCached: resolveUrl,
    enqueueNativeQueueMutation: async operation => operation(),
    nativeQueueIdsMatch: (native, queue) => native.length === queue.length && native.every((item, index) => item.id === queue[index].id),
    replaceNativeQueuePreservingState: async (queue, index) => { calls.push(["replace", queue.map(song => song.id), index]); },
    subscribeTrackPlayerEvent: (event, callback) => { events.set(event, callback); return noop; },
    Event: { PlaybackState: "state", PlaybackProgressUpdated: "progress", PlaybackActiveTrackChanged: "active", PlaybackQueueEnded: "ended", PlaybackSourceRequired: "source-required", PlaybackError: "error", RemotePlay: "remote-play", RemotePause: "remote-pause", RemoteStop: "remote-stop", RemoteNext: "remote-next", RemotePrevious: "remote-previous" },
    State: { Playing: "playing", Paused: "paused", None: "none", Stopped: "stopped", Error: "error", Ended: "ended", Buffering: "buffering", Loading: "loading" },
    RepeatMode: { Off: "off", Queue: "all", Track: "one" },
  };
  options.TrackPlayer = {
    beginTrackChange: noop,
    getActiveTrack: async () => nativeQueue[activeIndex], getQueue: async () => nativeQueue,
    getActiveTrackIndex: async () => activeIndex, getPlaybackState: async () => ({ state: "paused" }),
    getProgress: async () => ({ position: 37, duration: 180 }),
    play: async () => calls.push(["play"]), pause: async () => calls.push(["pause"]),
    setRepeatMode: async mode => calls.push(["repeat", mode]),
    remove: async index => { calls.push(["remove", index]); nativeQueue.splice(index, 1); },
    setQueue: async (queue, index) => { nativeQueue = queue; calls.push(["queue", index]); },
    reset: async () => { calls.push(["reset"]); nativeQueue = []; },
    getPlaybackSnapshot: async () => {
      const queue = await options.TrackPlayer.getQueue();
      const track = await options.TrackPlayer.getActiveTrack();
      const index = await options.TrackPlayer.getActiveTrackIndex();
      const progress = await options.TrackPlayer.getProgress();
      const state = await options.TrackPlayer.getPlaybackState();
      return { queue: track ? queue.map((item, i) => i === index ? track : item) : [], index, ...progress, state: state.state };
    },
  };
  let accountGeneration = 0;
  const storage = { loadPlayerState: async () => null, savePlayerState: async state => saved.push(state), addRecentlyPlayed: async () => {} };
  const imports = {
    react: { useCallback: fn => fn, useRef: ref, useEffect: fn => { const cleanup = fn(); if (cleanup) cleanups.push(cleanup); } },
    "react-native": { Platform: { OS: "android" }, AppState: { addEventListener: (event, callback) => { foreground.push(callback); return { remove: noop }; } } },
    "@/lib/accountScope": { getAccountScope: () => ({ accountId: null, generation: accountGeneration }), isCurrentAccount: scope => scope.generation === accountGeneration },
    "@/lib/arrayUtils": { shufflePlaybackQueue: (songs, index) => ({ queue: index < 0 ? [...songs].reverse() : [songs[index], ...songs.filter((_, i) => i !== index).reverse()], index: 0 }) },
    "@/lib/logger": { logger: { warn: noop, error: noop } },
    ...require("./helpers/load-ts-module.cjs").firebaseObservabilityStubs,
    "@/lib/storage": { getSettings: async () => ({ smartAutoplayEnabled: false }) },
    "@/services/audio/ExpoAvAdapter": expoPlayer,
    "@/services/audio/PlaybackEngine": { updatePlaybackEngineSnapshot: patch => snapshots.push(patch) },
    "@/services/audio/playbackProgressStore": { updatePlaybackProgress: patch => progressUpdates.push(patch) },
    "@/services/audio/PlayerPlaybackResolver": {
      withResolvedPlaybackUrl: (song, audioUrl) => ({ ...song, audioUrl }), resolveAudioUrl: song => song.audioUrl,
      songToTrack: (song, url) => ({ ...song, url: url || song.audioUrl }),
    },
    "@/services/audio/audioNativeQueueLane": { isSameQueueContent: (a, b) => a.length === b.length && a.every((song, index) => song.id === b[index].id) },
    "@/services/audio/audioPlaybackPolicy": loadAudioPlaybackPolicy(() => youtube, String),
    "@/services/player/playerPersistenceService": { playerPersistenceService: storage },
    "@/services/youtube/YouTubeMusic": { isYouTubeSong: () => youtube,
      peekYouTubeStream: () => preferredSource ? { clientProfile: 'JIOSAAVN' } : undefined,
      rejectYouTubeStream: () => { preferredSource = false; calls.push(['reject-source']); },
      youTubePlaybackErrorDetails: String, youTubePlaybackErrorMessage: String,
      clearYouTubeConnectionStreams: () => calls.push(["clear-streams"]) },
    "@/utils/timeFormatters": { toDurationSeconds: Number },
    "./audioTimeline": require("./helpers/audio-timeline-fixture.cjs"),
  };
  if (expoPlayer.loadAndPlay) { options.TrackPlayer = null; options.canUseLightweightAudioFallback = true; }
  const commands = load("src/services/audio/audioPlaybackCommands.ts", imports, { setTimeout: (fn, delay) => { scheduledDelays.push(delay); return delay === 800 ? 0 : setTimeout(fn, delay); } }).useAudioPlaybackCommands(options);
  const operations = load("src/services/audio/audioQueueOperations.ts", imports).useAudioQueueOperations({ ...options, playSong: commands.playSong });
  return { options, commands, operations, calls, scheduledDelays, songs, snapshots, progressUpdates, storage, events, foreground, saved, cleanups,
    startup: () => load("src/services/audio/audioStartupReconcile.ts", imports).useStartupPlaybackReconcile(options),
    listen: () => load("src/services/audio/audioSyncListeners.ts", imports, listenerTimers).useAudioSyncListeners(options),
    changeAccount: () => accountGeneration++,
  };
}

async function pendingSourceFixture() {
  const f = fixture({ youtube: true });
  const request = { requestId: 7, index: 1, trackId: "b", position: 12 };
  const state = { queue: f.songs.map(song => ({ id: song.id, url: "" })), index: 1, position: 12, duration: 180, sourceRequest: request };
  f.options.TrackPlayer.getPlaybackSnapshot = async () => state;
  const resolved = [], settled = [];
  f.options.playSongRef.current = async (...args) => resolved.push(args);
  f.options.TrackPlayer.finishSourceRequest = async token => settled.push(token);
  f.listen(); // Install while paused, so recovery cannot race the test event.
  await tick();
  f.options.desiredPlayStateRef.current = true;
  return { ...f, request, state, resolved, settled };
}

test("native pending source resolves its selected occurrence and settles the exact token once", async () => {
  const f = await pendingSourceFixture();
  f.events.get("source-required")(f.request);
  f.events.get("source-required")(f.request);
  await tick(); await tick();
  assert.equal(f.resolved.length, 1);
  assert.equal(f.resolved[0][0], f.songs[1]);
  assert.equal(f.resolved[0][2], 12);
  assert.equal(f.resolved[0][3], 7);
  assert.deepEqual(f.settled, [7]);
});

test("pending source validation rejects Pause, Stop, account changes, new selection, reorder and unmount", async () => {
  for (const change of [
    f => f.events.get("remote-pause")(),
    f => f.events.get("remote-stop")(),
    f => f.changeAccount(),
    f => { f.options.playRequestIdRef.current++; },
    f => { f.options.queueIndexRef.current = 2; },
    f => { f.state.sourceRequest = { ...f.request, requestId: 8 }; },
    f => f.cleanups.forEach(cleanup => cleanup()),
  ]) {
    const f = await pendingSourceFixture();
    const waiting = deferred();
    f.options.TrackPlayer.getPlaybackSnapshot = () => waiting.promise;
    f.events.get("source-required")(f.request);
    change(f);
    waiting.resolve(f.state);
    await tick(); await tick();
    assert.equal(f.resolved.length, 0);
    assert.equal(f.settled.length, 0);
  }
});

test("failed source resolver settles its token without auto-next or automatic retry", async () => {
  const f = await pendingSourceFixture();
  f.options.playSongRef.current = async () => { f.resolved.push("failed"); throw Error("Provider unavailable"); };
  f.events.get("source-required")(f.request);
  await tick(); await tick();
  f.events.get("source-required")(f.request);
  await tick();
  assert.deepEqual(f.resolved, ["failed"]);
  assert.deepEqual(f.settled, [7]);
  assert.equal(f.options.currentSongRef.current.id, "b");
});

test("foreground snapshot recovers a missed pending source event", async () => {
  const f = await pendingSourceFixture();
  await tick(); // Let the initial paused snapshot guard retire.
  await Promise.all(f.foreground.map(listener => listener("active")));
  assert.equal(f.resolved.length, 1);
  assert.equal(f.resolved[0][3], 7);
});

test("Expo decoder failure stops without a fresh-source loop or queue advance", async () => {
  let attempts = 0;
  const f = fixture({ youtube: true, expoPlayer: { beginTrackChange: noop, loadAndPlay: async () => {
    attempts++; throw new Error("Cannot Open");
  } } });
  await f.commands.playSong(f.songs[1], f.songs);
  assert.equal(attempts, 1);
  assert.equal(f.options.currentSongRef.current.id, "b");
  assert.equal(f.options.desiredPlayStateRef.current, false);
});

test("Expo verification failure never resets authentication or retries the decoder", async () => {
  let attempts = 0;
  const f = fixture({ youtube: true, expoPlayer: { beginTrackChange: noop, loadAndPlay: async () => {
    attempts++; throw new Error("Cannot Open: SIGN_IN_REQUIRED");
  } } });
  f.options.TrackPlayer = null; f.options.canUseLightweightAudioFallback = true;
  await f.commands.playSong(f.songs[1], f.songs);
  assert.equal(attempts, 1);
  assert.ok(!f.calls.some(c => c[0] === "reject-stream" || c[0] === "clear-streams"));
});

test("shared Next starts the selected audio even when output is temporarily paused", async () => {
  const f = fixture();
  f.options.desiredPlayStateRef.current = true;
  f.options.isPlayingRef.current = false;
  f.options.TrackPlayer.skip = async index => f.calls.push(["skip", index]);
  await f.commands.nextSong();
  assert.equal(f.options.currentSongRef.current.id, "c");
  assert.deepEqual(f.calls, [["skip", 2], ["play"]]);
  assert.equal(f.options.desiredPlayStateRef.current, true);
});

test("native remote selection cancels a pending JS stream request before reconciling the selected track", () => {
  const f = fixture();f.listen();
  f.options.playRequestIdRef.current = 10;
  f.options.pendingPlayRequestRef.current = { id: 10, songId: "b" };
  f.options.playbackLoadingRef.current = true;
  f.events.get("active")({ index: 2, track: { id: "c" }, externalSelection: true });
  assert.equal(f.options.playRequestIdRef.current, 11);
  assert.equal(f.options.pendingPlayRequestRef.current, null);
  assert.equal(f.options.currentSongRef.current.id, "c");
});

test("rapid Pause cancels an earlier resume while native initialization is pending", async () => {
  const ready = deferred(); const f = fixture({ ready: false, initialization: ready });
  const pending = f.commands.togglePlay();
  await f.commands.togglePlay();
  ready.resolve(true);
  await pending;
  assert.deepEqual(f.calls, [["pause"]]);
});

test("a second toggle pauses while a resume is waiting for native state", async () => {
  const f = fixture(); const active = deferred();
  f.options.TrackPlayer.getActiveTrack = () => active.promise;
  const resume = f.commands.togglePlay();
  await f.commands.togglePlay();
  active.resolve({ id: "b", url: "https://audio.example/b" }); await resume;
  assert.deepEqual(f.calls, [["pause"]]);
  assert.equal(f.options.isPlayingRef.current, false);
});

test("an earlier resume cannot reload or play after a new selection", async () => {
  const f = fixture(); const active = deferred();
  f.options.TrackPlayer.getActiveTrack = () => active.promise;
  const resume = f.commands.togglePlay();
  f.options.playRequestIdRef.current++;
  f.options.currentSongRef.current = f.songs[2];
  active.resolve(null); await resume;
  assert.equal(f.calls.length, 0);
  assert.equal(f.options.currentSongRef.current.id, "c");
});

test("shuffle Play restores canonical playlist order before asynchronous playback completes", async () => {
  const f = fixture(); const stream = deferred();
  // Delay native queue completion after playSong has synchronously installed its queue.
  f.options.TrackPlayer.setQueue = async () => stream.promise;
  const playing = f.operations.shufflePlay(f.songs);
  await tick();
  assert.deepEqual(Array.from(f.options.queueRef.current, song => song.id), ["c", "b", "a"]);
  assert.deepEqual(Array.from(f.options.originalQueueRef.current, song => song.id), ["a", "b", "c"]);
  stream.resolve(); await playing;
  f.operations.toggleShuffle();
  assert.deepEqual(Array.from(f.options.queueRef.current, song => song.id), ["a", "b", "c"]);
  assert.equal(f.options.queueIndexRef.current, 2);
});

test("repeat changes publish the value used by player UI", () => {
  const f = fixture(); f.operations.toggleRepeat();
  assert.equal(f.snapshots.at(-1).repeatMode, "all");
});

test("removal from an unsynchronized native queue cannot remove its sole playing item", async () => {
  const f = fixture({ nativeIds: ["b"] });
  f.operations.removeFromQueue(0); await tick();
  assert.equal(f.calls.some(([name]) => name === "remove"), false);
  assert.deepEqual(f.calls, [["replace", ["b", "c"], 0]]);
});

test("startup cannot replace a Play selection while persistence is loading", async () => {
  const f = fixture(); const persisted = deferred();
  f.options.currentSongRef.current = null; f.options.TrackPlayer = null;
  f.storage.loadPlayerState = () => persisted.promise; f.startup();
  f.options.playRequestIdRef.current++;
  f.options.currentSongRef.current = f.songs[2];
  persisted.resolve({ currentSong: f.songs[0], queue: f.songs, queueIndex: 0 }); await tick();
  assert.equal(f.options.currentSongRef.current.id, "c");
  assert.equal(f.snapshots.length, 0);
});

test("startup cannot restore a previous account after an account change", async () => {
  const f = fixture(); const persisted = deferred();
  f.options.currentSongRef.current = null; f.options.TrackPlayer = null;
  f.storage.loadPlayerState = () => persisted.promise; f.startup(); f.changeAccount();
  persisted.resolve({ currentSong: f.songs[0], queue: f.songs, queueIndex: 0 }); await tick();
  assert.equal(f.options.currentSongRef.current, null);
});

test("persisted startup aligns the queue index with the stored current song", async () => {
  const f = fixture(); f.options.currentSongRef.current = null; f.options.TrackPlayer = null;
  f.storage.loadPlayerState = async () => ({ currentSong: f.songs[2], queue: f.songs, queueIndex: 0 });
  f.startup(); await tick();
  assert.equal(f.options.queueIndexRef.current, 2);
  assert.equal(f.options.desiredPlayStateRef.current, false);
});

test("native duplicate-track advancement updates the playing occurrence", () => {
  const f = fixture({ queueIds: ["a", "a", "b"], activeIndex: 0 }); f.listen();
  f.events.get("active")({ track: { id: "a" }, index: 1 });
  assert.equal(f.options.queueIndexRef.current, 1);
  assert.equal(f.snapshots.at(-1).queueIndex, 1);
});

test("native track reconciliation preserves pause intent and does not restart the selected source", async () => {
  const f = fixture({ activeIndex: 0 });
  const reloads = [];
  f.options.playSongRef.current = (...args) => reloads.push(args);
  f.listen();
  f.events.get("active")({ track: { id: "b" }, index: 1 });
  assert.equal(f.options.currentSongRef.current.id, "b");
  assert.equal(f.options.desiredPlayStateRef.current, false);
  assert.equal(f.options.isPlayingRef.current, false);
  assert.equal(f.options.playbackLoadingRef.current, false);
  assert.equal(reloads.length, 0);
  f.options.TrackPlayer.getActiveTrack = async () => ({ id: "b", url: "https://audio.example/b" });
  await f.commands.togglePlay();
  assert.deepEqual(f.calls, [["play"]], "resume reaches the native player instead of returning as stuck loading");
});

test("native track advancement keeps active playback without loading it a second time", () => {
  const f = fixture({ activeIndex: 0 });
  f.options.desiredPlayStateRef.current = true;
  f.options.isPlayingRef.current = true;
  f.options.playSongRef.current = () => { throw Error("native source must not be reloaded"); };
  f.listen();
  f.events.get("active")({ track: { id: "b" }, index: 1 });
  assert.equal(f.options.queueIndexRef.current, 1);
  assert.equal(f.options.isPlayingRef.current, true);
  assert.equal(f.options.playbackLoadingRef.current, false);
});

test("iOS retains unresolved playlist entries so lock-screen Next represents the complete queue", async () => {
  const f = fixture({ activeIndex: 0 });
  f.options.TrackPlayer.supportsUnresolvedQueue = true;
  delete f.songs[1].audioUrl;
  f.songs[1].source = 'spotify';
  await f.commands.playSong(f.songs[0], f.songs);
  const queue = await f.options.TrackPlayer.getQueue();
  assert.deepEqual(Array.from(queue, song => song.id), ['a', 'b', 'c']);
  assert.equal(queue[1].url, undefined);
  assert.equal(f.options.isNativeQueueSyncedRef.current, true);
});

test("rapid unresolved lock-screen Next advances from the latest requested song", async () => {
  const streams = new Map();
  const f = fixture({ activeIndex: 0, resolveUrl: song => {
    const stream = deferred(); streams.set(song.id, stream); return stream.promise;
  } });
  f.options.playSongRef.current = f.commands.playSong;
  f.options.nextSongRef.current = f.commands.nextSong;
  f.listen();
  f.events.get('remote-next')();
  assert.equal(f.options.currentSongRef.current.id, 'b');
  f.events.get('remote-next')();
  assert.equal(f.options.currentSongRef.current.id, 'c');
  streams.get('c').resolve('https://audio.example/c'); await tick();
  streams.get('b').resolve('https://audio.example/b'); await tick();
  assert.equal(f.options.currentSongRef.current.id, 'c');
  assert.equal(f.options.queueIndexRef.current, 2);
  assert.equal(f.calls.filter(([name]) => name === 'queue').length, 1);
});

test("unresolved lock-screen Previous selects the previous song after the restart threshold", async () => {
  const f = fixture({ activeIndex: 1, resolveUrl: async () => "https://audio.example/a" });
  f.options.prevSongRef.current = f.commands.prevSong;
  f.listen();
  assert.equal(f.options.positionSecondsRef.current, 37);
  f.events.get("remote-previous")();
  assert.equal(f.options.currentSongRef.current.id, "a");
  await tick();
});

test("outgoing playing events cannot confirm a different pending song", () => {
  const f = fixture({ activeIndex: 1 });
  const pending = { id: 8, songId: 'c' };
  f.options.pendingPlayRequestRef.current = pending;
  f.options.playbackLoadingRef.current = true;
  f.listen();
  f.events.get('state')({ state: 'playing', trackId: 'b' });
  assert.equal(f.options.pendingPlayRequestRef.current, pending);
  assert.equal(f.options.playbackLoadingRef.current, true);
});

test("a delayed queue-end event from an outgoing track cannot skip the current song", async () => {
  const f = fixture({ activeIndex: 1 });
  f.options.desiredPlayStateRef.current = true;
  f.options.playSongRef.current = () => { throw Error('Stale EOF must not advance'); };
  f.listen();
  await f.events.get('ended')({ reason: 'unresolved-next', trackId: 'a', index: 0 });
  assert.equal(f.options.currentSongRef.current.id, 'b');
});

test("unresolved repeat-all wraps through the shared resolver", async () => {
  const f = fixture({ activeIndex: 2 });
  f.options.desiredPlayStateRef.current = true;
  f.options.repeatModeRef.current = 'all';
  const selections = [];
  f.options.playSongRef.current = song => selections.push(song.id);
  f.listen();
  await f.events.get('ended')({ reason: 'unresolved-next', trackId: 'c', index: 2 });
  assert.deepEqual(selections, ['a']);
});

test("a late queue-ended event cannot start another song after pause", async () => {
  const f = fixture({ activeIndex: 0 });
  f.options.playSongRef.current = () => { throw Error("paused queue must not advance"); };
  f.listen();
  await f.events.get("ended")();
  assert.equal(f.options.currentSongRef.current.id, "a");
  assert.equal(f.options.desiredPlayStateRef.current, false);
});

test("an unresolved native successor resolves through the shared controller without ending the sleep timer", async () => {
  const f = fixture({ activeIndex: 0 });
  f.options.desiredPlayStateRef.current = true;
  const timer = { mode: "end-of-stack" };
  f.options.sleepTimerRef.current = timer;
  const selections = [];
  f.options.playSongRef.current = (song, queue) => selections.push({ song, queue });
  f.listen();
  await f.events.get("ended")({ reason: "unresolved-next" });
  assert.equal(selections.length, 1);
  assert.equal(selections[0].song, f.songs[1]);
  assert.equal(selections[0].queue, f.songs);
  assert.equal(f.options.sleepTimerRef.current, timer);
  assert.equal(f.options.desiredPlayStateRef.current, true);
});

test("an unresolved successor cannot resume after user pause or compete with an active selection", async () => {
  for (const mode of ["paused", "loading", "pending"]) {
    const f = fixture({ activeIndex: 0 });
    f.options.desiredPlayStateRef.current = mode !== "paused";
    f.options.playbackLoadingRef.current = mode === "loading";
    if (mode === "pending") f.options.pendingPlayRequestRef.current = { id: 7, songId: "c" };
    f.options.playSongRef.current = () => { throw Error("must not replace current user intent"); };
    f.listen();
    await f.events.get("ended")({ reason: "unresolved-next" });
    assert.equal(f.options.currentSongRef.current.id, "a");
  }
});

test("native progress keeps the effective seek position written by the progress hook", () => {
  const f = fixture(); f.options.setNativePosition = () => { f.options.positionSecondsRef.current = 90; }; f.listen();
  f.events.get("progress")({ position: 30, duration: 180 });
  assert.equal(f.options.positionSecondsRef.current, 90);
});

test("native progress recovers a missed automatic track-change without mixing timelines", async () => {
  const f = fixture({ activeIndex: 0 });
  const durations = [];
  f.options.setNativeDuration = value => durations.push(value);
  f.options.TrackPlayer.getPlaybackSnapshot = async () => ({ queue: f.songs, index: 1, duration: 200, position: 7, state: "playing" });
  f.listen(); f.events.get("progress")({ track: 1, trackId: "b", duration: 200, position: 7 }); await tick();
  assert.equal(f.options.currentSongRef.current.id, "b");
  assert.equal(f.options.queueIndexRef.current, 1);
  assert.equal(f.options.positionSecondsRef.current, 7);
  assert.equal(durations.at(-1), 200);
});

test("outgoing progress cannot revert a newer native selection", async () => {
  const f = fixture(); f.listen();
  f.events.get("progress")({ track: 0, trackId: "a", duration: 700, position: 600 }); await tick();
  assert.equal(f.options.currentSongRef.current.id, "b");
  assert.equal(f.options.positionSecondsRef.current, 37);
});

test("a delayed progress snapshot cannot revert a newer native track event", async () => {
  const f = fixture({ activeIndex: 0 }); const read = deferred();
  f.options.TrackPlayer.getPlaybackSnapshot = () => read.promise;
  f.listen();
  f.events.get('progress')({ track: 1, trackId: 'b', duration: 180, position: 45 });
  f.events.get('active')({ index: 2, track: { id: 'c' } });
  read.resolve({ queue: f.songs, index: 1, duration: 180, position: 45 }); await tick();
  assert.equal(f.options.currentSongRef.current.id, 'c');
  assert.equal(f.options.queueIndexRef.current, 2);
  assert.equal(f.options.positionSecondsRef.current, 0);
});

test("an explicit unknown native track ID cannot borrow another song's artwork by index", () => {
  const f = fixture({ activeIndex: 1 }); f.listen();
  f.events.get('active')({ index: 0, track: { id: 'external-other-song' } });
  assert.equal(f.options.currentSongRef.current.id, 'b');
  assert.equal(f.options.queueIndexRef.current, 1);
});

test("a single-item native queue keeps the requested duplicate occurrence", () => {
  const f = fixture({ queueIds: ['a', 'a', 'b'], activeIndex: 1, nativeIds: ['a'] }); f.listen();
  f.events.get('active')({ index: 0, track: { id: 'a' } });
  assert.equal(f.options.queueIndexRef.current, 1);
});

test("confirmed pending selection is reconciled instead of losing its only active event", () => {
  const f = fixture({ activeIndex: 0 });
  f.options.pendingPlayRequestRef.current = { id: 7, songId: "b" }; f.listen();
  f.events.get("active")({ index: 1, track: { id: "b" } });
  assert.equal(f.options.currentSongRef.current.id, "b");
  assert.equal(f.options.pendingPlayRequestRef.current, null);
});

test("progress from the outgoing source cannot complete a pending Play or pollute catalog duration", () => {
  const f = fixture({ activeIndex: 0 });
  const pending = { id: 7, songId: "b" }; f.options.pendingPlayRequestRef.current = pending; f.listen();
  f.events.get("progress")({ track: 0, trackId: "a", duration: 700, position: 600 });
  assert.equal(f.options.pendingPlayRequestRef.current, pending);
  assert.equal(f.options.positionSecondsRef.current, 37);
  f.options.pendingPlayRequestRef.current = null;
  f.events.get("progress")({ track: 0, trackId: "a", duration: 700, position: 10 });
  assert.equal(f.songs[0].duration, 180);
});

test("native transport notifications reconcile intent without echoing Play Pause or Stop", async () => {
  const f = fixture(); f.listen();
  await f.events.get("remote-play")(); await tick();
  assert.equal(f.options.desiredPlayStateRef.current, true);
  await f.events.get("remote-pause")();
  assert.equal(f.options.desiredPlayStateRef.current, false);
  await f.events.get("remote-stop")();
  assert.deepEqual(f.calls, []);
});

test("buffered progress follows the accepted source and ignores outgoing or invalid data", () => {
  const f = fixture(); f.listen();
  f.events.get("progress")({ track: 1, trackId: "b", position: 12, duration: 180, buffered: 64.125 });
  assert.equal(f.progressUpdates.at(-1).bufferedPositionMillis, 64125);
  f.options.pendingPlayRequestRef.current = { songId: "c" };
  const count = f.progressUpdates.length;
  f.events.get("progress")({ track: 1, trackId: "b", position: 13, duration: 180, buffered: 170 });
  assert.equal(f.progressUpdates.length, count);
  f.options.pendingPlayRequestRef.current = null;
  f.events.get("progress")({ track: 1, trackId: "b", position: 14, duration: 180, buffered: NaN });
  assert.equal(f.progressUpdates.at(-1).bufferedPositionMillis, 64125);
  f.events.get("progress")({ track: 1, trackId: "b", duration: 180 });
  assert.equal(f.options.positionSecondsRef.current, 14);
});

function stalledNativeFixture() {
  const timers = new Map();
  let serial = 0;
  const f = fixture({ listenerTimers: {
    setTimeout(fn, delay) { const id = ++serial; timers.set(id, { fn, delay }); return id; },
    clearTimeout(id) { timers.delete(id); },
  } });
  const attempts = [];
  const state = { queue: f.songs.map(song => ({ id: song.id, url: song.audioUrl })), index: 1,
    state: "buffering", position: 37, playWhenReady: true };
  f.options.TrackPlayer.getPlaybackSnapshot = async () => state;
  f.options.playSongRef.current = async (song, _queue, position) => {
    attempts.push([song.id, position]);
    f.events.get("state")({ state: "paused" });
  };
  f.options.desiredPlayStateRef.current = true;
  f.listen();
  return { ...f, attempts, timers, state, async elapse() {
    const callbacks = [...timers.values()];
    timers.clear();
    callbacks.forEach(timer => timer.fn());
    await tick();
  } };
}

test("a confirmed native buffer stall retries once at the existing position and then stops buffering", async () => {
  const f = stalledNativeFixture();
  f.events.get("state")({ state: "buffering", trackId: "b" });
  assert.equal([...f.timers.values()][0].delay, 30_000);
  assert.equal(f.snapshots.at(-1).isPlaying, false);
  f.events.get("progress")({ track: 1, trackId: "b", position: 0, duration: 180, buffered: 0 });
  assert.equal(f.options.positionSecondsRef.current, 37);
  await f.elapse();
  assert.deepEqual(f.attempts, [["b", 37]]);
  f.events.get("state")({ state: "buffering", trackId: "b" });
  await f.elapse();
  assert.equal(f.attempts.length, 1);
  assert.equal(f.snapshots.at(-1).isBuffering, false);
  assert.match(f.snapshots.at(-1).error, /Tap Play to retry/);
  assert.deepEqual(f.calls.at(-1), ["pause"]);
});

test("stall recovery follows a backward seek even when the previous progress event is ahead", async () => {
  const f = stalledNativeFixture();
  f.state.position = 8;
  f.events.get("state")({ state: "buffering", trackId: "b" });
  await f.elapse();
  assert.deepEqual(f.attempts, [["b", 8]]);
});

test("a delayed buffer check cannot resume playback after Pause or a new selection", async () => {
  for (const change of ["pause", "selection", "ready"]) {
    const f = stalledNativeFixture();
    f.events.get("state")({ state: "buffering" });
    if (change === "pause") f.events.get("remote-pause")();
    if (change === "selection") f.options.playRequestIdRef.current++;
    if (change === "ready") f.state.state = "playing";
    await f.elapse();
    assert.equal(f.attempts.length, 0, change);
  }
});

test("native progress applies the new duration before clamping its position", () => {
  const f = fixture();
  f.options.durationSecondsRef.current = 100;
  f.options.setNativeDuration = value => {
    f.options.durationSecondsRef.current = typeof value === "function" ? value(f.options.durationSecondsRef.current) : value;
  };
  f.options.setNativePosition = value => {
    f.options.positionSecondsRef.current = Math.min(value, f.options.durationSecondsRef.current);
  };
  f.listen();
  f.events.get("progress")({ track: 1, position: 180, duration: 200 });
  assert.equal(f.options.positionSecondsRef.current, 180);
  assert.equal(f.options.durationSecondsRef.current, 200);
});

test("foreground reads cannot overwrite a selection made while the reads are pending", async () => {
  const f = fixture(); const active = deferred();
  f.options.TrackPlayer.getActiveTrack = () => active.promise; f.listen();
  const sync = f.foreground[0]("active");
  f.options.currentSongRef.current = f.songs[2];
  f.options.pendingPlayRequestRef.current = { id: 1, songId: "c" };
  active.resolve({ id: "a" }); await sync;
  assert.equal(f.options.currentSongRef.current.id, "c");
  assert.equal(f.snapshots.length, 0);
});

test("foreground reconciliation consumes one native snapshot for track index duration and position", async () => {
  const f = fixture();
  f.options.TrackPlayer.getPlaybackSnapshot = async () => ({
    queue: f.songs, index: 2, position: 150, duration: 300, state: "playing",
  });
  f.options.TrackPlayer.getActiveTrack = f.options.TrackPlayer.getProgress = f.options.TrackPlayer.getActiveTrackIndex = () => {
    throw Error("Separate reads can combine two different native tracks");
  };
  const durations = [];
  f.options.setNativeDuration = value => durations.push(value);
  f.listen(); await f.foreground[0]("active");
  assert.equal(f.options.currentSongRef.current.id, "c");
  assert.equal(f.options.queueIndexRef.current, 2);
  assert.equal(f.options.positionSecondsRef.current, 150);
  assert.deepEqual(durations, [300]);
});

test("end-of-queue sleep timer clears resume intent", async () => {
  const f = fixture({ activeIndex: 2 }); f.options.desiredPlayStateRef.current = true;
  f.options.sleepTimerRef.current = { mode: "end-of-stack" }; f.listen();
  await f.events.get("ended")();
  assert.equal(f.options.desiredPlayStateRef.current, false);
  assert.equal(f.options.sleepTimerRef.current, null);
});

test("end-of-queue timer resolves a normal EOF's remaining logical song", async () => {
  const f = fixture({ activeIndex: 1 });
  f.options.desiredPlayStateRef.current = true;
  const timer = { mode: "end-of-stack" };
  f.options.sleepTimerRef.current = timer;
  const selections = [];
  f.options.playSongRef.current = song => selections.push(song.id);
  f.listen();
  await f.events.get("ended")({ trackId: "b", index: 1 });
  assert.deepEqual(selections, ["c"]);
  assert.equal(f.options.sleepTimerRef.current, timer);
  assert.equal(f.options.desiredPlayStateRef.current, true);
});

test("end-of-queue timer prevents unresolved repeat-all from wrapping at the logical tail", async () => {
  const f = fixture({ activeIndex: 2 });
  f.options.desiredPlayStateRef.current = true;
  f.options.repeatModeRef.current = "all";
  f.options.sleepTimerRef.current = { mode: "end-of-stack" };
  f.options.playSongRef.current = () => { throw Error("timer must prevent repeat wrapping"); };
  f.listen();
  await f.events.get("ended")({ reason: "unresolved-next", trackId: "c", index: 2 });
  assert.equal(f.options.sleepTimerRef.current, null);
  assert.equal(f.options.desiredPlayStateRef.current, false);
});

test("end-of-queue pauses native output before releasing the repeat boundary", async () => {
  const f = fixture({ activeIndex: 2 });
  const paused = deferred(), actions = [];
  f.options.desiredPlayStateRef.current = true;
  f.options.sleepTimerRef.current = { mode: "end-of-stack" };
  f.options.TrackPlayer.pause = async () => { actions.push('pause'); await paused.promise; };
  f.options.clearSleepTimer = () => { actions.push('release-repeat'); f.options.sleepTimerRef.current = null; };
  f.listen();
  const ending = f.events.get('ended')({ trackId: 'c', index: 2 });
  assert.deepEqual(actions, ['pause']);
  assert.equal(f.options.desiredPlayStateRef.current, false);
  assert.ok(f.options.sleepTimerRef.current);
  paused.resolve(); await ending;
  assert.deepEqual(actions, ['pause', 'release-repeat']);
});

test("a failed native pause retains the sleep boundary instead of restoring repeat", async () => {
  const f = fixture({ activeIndex: 2 });
  f.options.desiredPlayStateRef.current = true;
  const timer = { mode: "end-of-stack" };
  f.options.sleepTimerRef.current = timer;
  f.options.TrackPlayer.pause = async () => { throw Error('Native unavailable'); };
  f.listen();
  await f.events.get('ended')({ trackId: 'c', index: 2 });
  assert.equal(f.options.sleepTimerRef.current, timer);
  assert.equal(f.options.desiredPlayStateRef.current, false);
});

test("end-of-queue timer suppresses proactive autoplay on Play and native advancement", async () => {
  let appended = 0;
  const f = fixture({ activeIndex: 0, triggerAutoplayAppend: async () => { appended++; return []; } });
  f.options.sleepTimerRef.current = { mode: "end-of-stack" };
  await f.commands.playSong(f.songs[1], f.songs);
  f.listen();
  f.events.get("active")({ track: { id: "c" }, index: 2 });
  assert.equal(appended, 0);
});

test("autoplay callers pass a live timer policy to a pending provider request", async () => {
  const policies = [];
  const f = fixture({ activeIndex: 0, triggerAutoplayAppend: async (_song, _queue, shouldAppend) => {
    policies.push(shouldAppend); return [];
  } });
  await f.commands.playSong(f.songs[1], f.songs);
  f.listen();
  f.events.get("active")({ track: { id: "c" }, index: 2 });
  assert.equal(policies.length, 2);
  assert.ok(policies.every(policy => policy()));
  f.options.sleepTimerRef.current = { mode: "end-of-stack" };
  assert.ok(policies.every(policy => !policy()));
});

test("arming end-of-queue during recommendation retrieval preserves the queue and permits retry after cancellation", async () => {
  const requests = [];
  const imports = {
    react: { useRef: ref, useState: value => [value, noop], useCallback: fn => fn, useEffect: noop },
    "@/services/youtube/YouTubeMusic": { isYouTubeSong: () => true },
    "@/lib/logger": { logger: { error: noop, warn: noop } },
    ...require("./helpers/load-ts-module.cjs").firebaseObservabilityStubs,
    "@/lib/accountScope": { getAccountScope: () => ({}), isCurrentAccount: () => true },
    "@/lib/storage": { getSettings: async () => ({ smartAutoplayEnabled: true }) },
    "@/utils/globalToast": { showGlobalToast: noop },
    "./audioNativeQueueLane": { useAudioNativeQueueLane: () => ({}) },
    "./audioStartupReconcile": { useStartupPlaybackReconcile: noop },
    "./PlaybackEngine": { updatePlaybackEngineSnapshot: noop },
    "./PlayerPlaybackResolver": {},
    "./smartAutoplayService": { fetchAutoplayRecommendations: () => {
      const request = deferred(); requests.push(request); return request.promise;
    } },
    "./ExpoAvAdapter": {},
  };
  const { usePlayerCoreState } = load("src/services/audio/usePlayerCoreState.ts", imports);
  const core = usePlayerCoreState({ TrackPlayer: null, State: {}, RepeatMode: {} });
  const seed = { id: "a" }, recommendation = { id: "b" }, queue = [seed];
  core.queueRef.current = queue;
  core.originalQueueRef.current = queue;
  let allowed = false;
  const policy = () => allowed;
  assert.deepEqual(Array.from(await core.triggerAutoplayAppend(seed, queue, policy)), []);
  assert.equal(requests.length, 0);
  allowed = true;
  const first = core.triggerAutoplayAppend(seed, queue, policy);
  await tick();
  assert.equal(requests.length, 1);
  allowed = false;
  requests[0].resolve([recommendation]);
  await first;
  assert.equal(core.queueRef.current, queue);
  assert.equal(core.originalQueueRef.current, queue);
  assert.equal(core.lastAutoplaySeedIdRef.current, null);
  allowed = true;
  const second = core.triggerAutoplayAppend(seed, queue, policy);
  await tick();
  assert.equal(requests.length, 2);
  requests[1].resolve([recommendation]);
  await second;
  assert.deepEqual(Array.from(core.queueRef.current, song => song.id), ["a", "b"]);
});

test("a selected duplicate song plays its requested queue occurrence", async () => {
  const f = fixture({ queueIds: ["a", "a", "b"], activeIndex: 2 });
  await f.commands.playSong(f.songs[1], f.songs);
  assert.equal(f.options.queueIndexRef.current, 1);
  assert.equal(f.calls.find(([name]) => name === "queue")[1], 1);
});

test("shuffle preserves the active duplicate occurrence after resolved metadata changes its object", () => {
  const f = fixture({ queueIds: ["a", "a", "b"], activeIndex: 1 });
  f.options.currentSongRef.current = { ...f.songs[1], audioUrl: "https://refreshed.example/a" };
  f.operations.toggleShuffle(); f.operations.toggleShuffle();
  assert.equal(f.options.queueIndexRef.current, 1);
});

test("old-session persistence and cleanup cannot write a queue into a different account", () => {
  const f = fixture(); f.options.currentSong = f.songs[1]; f.listen();
  assert.equal(f.saved.length, 1);
  f.changeAccount();
  f.foreground[0]("background"); f.cleanups.forEach(cleanup => cleanup());
  assert.equal(f.saved.length, 1);
});

test("the player view uses the authoritative duplicate queue index", () => {
  const songs = [{ id: "a" }, { id: "a" }, { id: "b" }];
  const { usePlayerLiveQueue } = load("src/features/player/hooks/usePlayerLiveQueue.ts", {
    react: { useMemo: fn => fn() },
  });
  assert.equal(usePlayerLiveQueue(songs, songs, songs[1], 1).liveActiveQueueIndex, 1);
});

test("cached local files are revalidated while cached remote streams remain reusable", async () => {
  let resolutions = 0;
  const imports = {
    react: { useRef: ref, useState: value => [value, noop], useCallback: fn => fn, useEffect: noop },
    "@/services/youtube/YouTubeMusic": { isYouTubeSong: () => false },
    "@/lib/logger": { logger: { error: noop, warn: noop } },
    ...require("./helpers/load-ts-module.cjs").firebaseObservabilityStubs,
    "@/lib/accountScope": {}, "@/lib/storage": {}, "@/utils/globalToast": { showGlobalToast: noop },
    "./audioNativeQueueLane": { useAudioNativeQueueLane: () => ({}) },
    "./audioStartupReconcile": { useStartupPlaybackReconcile: noop },
    "./PlaybackEngine": { updatePlaybackEngineSnapshot: noop },
    "./PlayerPlaybackResolver": { resolvePlaybackUrlWithDetails: async song => { resolutions++; return { url: song.audioUrl ?? null, qualityState: {} }; } },
    "./smartAutoplayService": {}, "./ExpoAvAdapter": {},
  };
  const { usePlayerCoreState } = load("src/services/audio/usePlayerCoreState.ts", imports);
  const core = usePlayerCoreState({ TrackPlayer: null, State: {}, RepeatMode: {} });
  core.streamUrlCache.current.set("a", "file:///expired-download.m4a");
  assert.equal(await core.resolvePlaybackUrlCached({ id: "a" }), null);
  assert.equal(resolutions, 1);
  assert.equal(core.streamUrlCache.current.has("a"), false);
  assert.equal(await core.resolvePlaybackUrlCached({ id: "b", audioUrl: "https://audio.example/b" }), "https://audio.example/b");
  assert.equal(await core.resolvePlaybackUrlCached({ id: "b" }), "https://audio.example/b");
  assert.equal(resolutions, 2, "fresh remote cache entries do not repeat resolution");
  core.streamUrlCache.current.set("c", "https://audio.example/unknown-age");
  assert.equal(await core.resolvePlaybackUrlCached({ id: "c" }), null);
  assert.equal(resolutions, 3, "a cache entry without a freshness deadline must be revalidated");
});

test("a native error clears loading and publishes error plus paused intent", () => {
  const f = fixture(); f.options.playbackLoadingRef.current = true; f.options.desiredPlayStateRef.current = true;
  f.listen(); f.events.get("error")({ message: "Decoder failed", trackId: "b" });
  assert.equal(f.options.playbackLoadingRef.current, false);
  assert.equal(f.options.desiredPlayStateRef.current, false);
  assert.equal(f.snapshots.at(-1).desiredPlayState, false);
  assert.equal(f.snapshots.at(-1).error, "Decoder failed");
});

test("an unavailable stream publishes a recoverable failure and clears optimistic playback", async () => {
  const f = fixture(); f.songs[0].audioUrl = "";
  await f.commands.playSong(f.songs[0], f.songs);
  assert.equal(f.options.isPlayingRef.current, false);
  assert.equal(f.options.playbackLoadingRef.current, false);
  assert.equal(f.snapshots.findLast(patch => patch.error)?.error, "Playback stream timed out or unavailable.");
  assert.equal(f.snapshots.findLast(patch => "desiredPlayState" in patch).desiredPlayState, false);
});

test("a synchronized native queue cannot reuse an outgoing local URL after resolution changes it", async () => {
  const f = fixture();
  let skipped = false;
  f.options.TrackPlayer.skip = async () => { skipped = true; };
  f.options.TrackPlayer.getQueue = async () => f.songs.map(song => ({ id: song.id, url: `file:///old-${song.id}.m4a` }));
  await f.commands.playSong(f.songs[1], f.songs);
  assert.equal(skipped, false);
  assert.equal(f.calls.some(([name]) => name === "queue"), true);
});

test("a previous end-of-queue pause cannot clear a newer selection's playback state", async () => {
  const f = fixture({ activeIndex: 2 }); const pause = deferred();
  f.options.TrackPlayer.pause = () => pause.promise;
  const ending = f.commands.nextSong(); await tick();
  f.options.playRequestIdRef.current++;
  f.options.currentSongRef.current = f.songs[0]; f.options.isPlayingRef.current = true; f.options.desiredPlayStateRef.current = true;
  pause.resolve(); await ending;
  assert.equal(f.options.isPlayingRef.current, true);
  assert.equal(f.snapshots.length, 0);
});

test("a stale loading flag cannot swallow Play when no selection is pending", async () => {
  const f = fixture();
  f.options.playbackLoadingRef.current = true;
  await f.commands.togglePlay();
  assert.deepEqual(f.calls, [["play"]]);
});

test("Play toggles the latest intent while reported playback state lags", async () => {
  const f = fixture();
  f.options.desiredPlayStateRef.current = true;
  f.options.isPlayingRef.current = false;
  await f.commands.togglePlay();
  assert.deepEqual(f.calls, [["pause"]]);
  assert.equal(f.options.desiredPlayStateRef.current, false);
  await f.commands.togglePlay();
  assert.deepEqual(f.calls, [["pause"], ["play"]]);
});

for (const resume of [false, true]) {
  test(`Pause during Next loading ${resume ? "followed by Play starts" : "keeps paused"} the selected song`, async () => {
    const f = fixture();
    const loading = deferred();
    f.options.TrackPlayer.setQueue = async () => loading.promise;
    const next = f.commands.nextSong();
    await tick();
    assert.equal(f.options.currentSongRef.current.id, "c");
    assert.ok(f.options.pendingPlayRequestRef.current);
    await f.commands.togglePlay();
    assert.equal(f.options.desiredPlayStateRef.current, false);
    if (resume) await f.commands.togglePlay();
    assert.equal(f.options.desiredPlayStateRef.current, resume);
    loading.resolve(); await next;
    assert.equal(f.calls.some(([name]) => name === "play"), resume);
    assert.equal(f.options.isPlayingRef.current, resume);
    assert.equal(f.options.playbackLoadingRef.current, false);
    assert.equal(f.options.pendingPlayRequestRef.current, null);
  });
}


test("verification failure keeps the selected song and cooldown, without retry or auto-next", async () => {
  let attempts=0, next=0;
  const f=fixture({youtube:true,resolveUrl:async()=>{attempts++;throw Error("LOGIN_REQUIRED: Sign in to confirm you are not a bot");}});
  f.options.repeatModeRef.current="all"; f.options.nextSongRef.current=()=>next++;
  await f.commands.playSong(f.songs[1],f.songs);
  assert.equal(attempts,1); assert.equal(next,0);
  assert.equal(f.options.currentSongRef.current.id,"b");
  assert.equal(f.options.queueIndexRef.current,1);
  assert.equal(f.options.playbackLoadingRef.current,false);
  assert.equal(f.options.desiredPlayStateRef.current,false);
  assert.equal(f.scheduledDelays.includes(300),false);
  assert.equal(f.scheduledDelays.includes(1200),false);
  assert.equal(f.calls.some(([name])=>name==="clear-streams"),false);
});

test("temporary stream failure retries the same song once after a delay and resumes it", async () => {
  let attempts=0;
  const f=fixture({resolveUrl:async song=>{if(++attempts===1)throw Error("Network request failed"); return song.audioUrl;}});
  const playing=f.commands.playSong(f.songs[1],f.songs); await tick();
  assert.equal(attempts,1); assert.equal(f.options.playbackLoadingRef.current,true);
  assert.equal(f.snapshots.findLast(patch => "isReconnecting" in patch).isReconnecting,true);
  await playing;
  assert.equal(attempts,2); assert.ok(f.scheduledDelays.includes(1200));
  assert.equal(f.snapshots.findLast(patch => "isReconnecting" in patch).isReconnecting,false);
  assert.equal(f.options.currentSongRef.current.id,"b");
  assert.equal(f.calls.filter(([name])=>name==="play").length,1);
});

test("YouTube extraction retry exhaustion and rate limits do not start another player retry", async () => {
  for (const failure of [
    Object.assign(Error("NETWORK_TIMEOUT: Request timed out"), { retryExhausted: true }),
    Object.assign(Error("RATE_LIMITED: HTTP 429"), { code: "RATE_LIMITED" }),
  ]) {
    let attempts = 0;
    const f = fixture({ youtube: true, resolveUrl: async () => { attempts++; throw failure; } });
    await f.commands.playSong(f.songs[1], f.songs);
    assert.equal(attempts, 1);
    assert.equal(f.scheduledDelays.includes(1200), false);
    assert.equal(f.calls.some(([name]) => name === "play"), false);
    assert.equal(f.options.currentSongRef.current.id, "b");
    assert.equal(f.options.playbackLoadingRef.current, false);
  }
});

test("temporary stream failure exhausts one retry without advancing the queue", async () => {
  let attempts=0;
  const f=fixture({resolveUrl:async()=>{attempts++;throw Error("HTTP 503");}});
  await f.commands.playSong(f.songs[1],f.songs);
  assert.equal(attempts,2); assert.equal(f.options.currentSongRef.current.id,"b");
  assert.equal(f.options.playbackLoadingRef.current,false);
  assert.equal(f.calls.some(([name])=>name==="play"),false);
});

test("Pause during retry delay prevents another resolve or audible restart", async () => {
  let attempts=0;
  const f=fixture({resolveUrl:async()=>{attempts++;throw Error("Network request failed");}});
  const playing=f.commands.playSong(f.songs[1],f.songs); await tick();
  f.options.desiredPlayStateRef.current=false;
  await playing;
  assert.equal(attempts,1); assert.equal(f.calls.some(([name])=>name==="play"),false);
  assert.equal(f.options.desiredPlayStateRef.current,false);
});

test("new selection supersedes delayed retry without replacing the new song", async () => {
  const attempts=[];
  const f=fixture({resolveUrl:async song=>{attempts.push(song.id); if(song.id==="b")throw Error("Network request failed");return song.audioUrl;}});
  const outgoing=f.commands.playSong(f.songs[1],f.songs); await tick();
  await f.commands.playSong(f.songs[2],f.songs); await outgoing;
  assert.deepEqual(attempts,["b","c"]);
  assert.equal(f.options.currentSongRef.current.id,"c");
  assert.equal(f.calls.filter(([name])=>name==="play").length,1);
});

test("JioSaavn startup failure falls back on the same song once without auto-next", async () => {
  let loads = 0;
  const f = fixture({ youtube: true, preferredSource: true,
    expoPlayer: { beginTrackChange: noop, loadAndPlay: async () => { if (++loads === 1) throw Error('Cannot Open'); } } });
  await f.commands.playSong(f.songs[1], f.songs, 37);
  assert.equal(loads, 2);
  assert.equal(f.calls.filter(([name]) => name === 'reject-source').length, 1);
  assert.equal(f.options.currentSongRef.current.id, 'b');
  assert.equal(f.options.positionSecondsRef.current, 37);
  assert.equal(f.calls.filter(([name]) => name === 'notice').length, 0);
});


test("native JioSaavn terminal error retains position and falls back; paused intent prevents restart", async () => {
  for (const paused of [true, false]) {
    const f = fixture({ youtube: true, preferredSource: true });
    f.listen();
    f.options.desiredPlayStateRef.current = !paused;
    f.events.get('error')({ trackId: 'b', message: 'Source unavailable' });
    await tick(); await tick();
    assert.equal(f.calls.filter(([name]) => name === 'reject-source').length, paused ? 0 : 1);
    assert.equal(f.options.currentSongRef.current.id, 'b');
    assert.equal(f.options.positionSecondsRef.current, 37);
  }
});

test("late EOF from a different occurrence cannot advance the active queue", async () => {
  const f = fixture({ queueIds: ["a", "a", "b"], activeIndex: 1 });
  const selections = [];
  f.options.playSongRef.current = song => selections.push(song.id);
  f.options.desiredPlayStateRef.current = true;
  f.listen();
  await f.events.get("ended")({ trackId: "a", index: 0, position: 180 });
  await f.events.get("ended")({ trackId: "b", index: 1, position: 180 });
  assert.deepEqual(selections, []);
  await f.events.get("ended")({ trackId: "a", index: 1, position: 180 });
  assert.deepEqual(selections, ["b"]);
});

test("premature native queue end recovers the interrupted track instead of auto-changing songs", async () => {
  const f = fixture({ activeIndex: 0, youtube: true });
  const reloaded = [];
  f.options.playSongRef.current = (...args) => reloaded.push(args);
  f.options.desiredPlayStateRef.current = true;
  f.listen();
  await f.events.get("ended")({ premature: true, position: 62, duration: 210, trackId: "a", index: 0 });
  assert.equal(reloaded.length, 1);
  assert.equal(reloaded[0][0].id, "a");
  assert.equal(reloaded[0][2], 62);
  await f.events.get("ended")({ premature: true, position: 62, duration: 210, trackId: "a", index: 0 });
  assert.equal(reloaded.length, 1);
  assert.equal(f.options.desiredPlayStateRef.current, false);
  assert.match(f.snapshots.at(-1).error, /Tap Play to retry/);
});

test("refresh source-required recovers mid-song stream errors even if an earlier loading flag was stale", async () => {
  const f = fixture({ youtube: true, preferredSource: true });
  const request = { requestId: 9, index: 1, trackId: "b", position: 48, refresh: true };
  f.options.TrackPlayer.getPlaybackSnapshot = async () => ({
    queue: f.songs,
    index: 1,
    position: 48,
    duration: 180,
    sourceRequest: request,
  });
  const resolved = [];
  f.options.playSongRef.current = async (...args) => resolved.push(args);
  f.options.TrackPlayer.finishSourceRequest = async () => {};
  f.listen();
  await tick();
  f.options.desiredPlayStateRef.current = true;
  f.options.playbackLoadingRef.current = true;
  f.options.pendingPlayRequestRef.current = null;
  f.events.get("source-required")(request);
  await tick(); await tick();
  assert.equal(f.calls.filter(([name]) => name === "reject-source").length, 1);
  assert.equal(resolved.length, 1);
  assert.equal(resolved[0][0].id, "b");
  assert.equal(resolved[0][2], 48);
  assert.equal(resolved[0][3], 9);
});

test("background refresh at 65 seconds replaces the active YouTube source once and honors a pending pause", async () => {
  for (const pause of [false, true]) {
    const replacement = deferred();
    const f = fixture({ youtube: true, resolveUrl: song => {
      f.calls.push(["resolve", song.id]);
      return replacement.promise;
    } });
    const request = { requestId: 19, index: 1, trackId: "b", position: 65, refresh: true };
    const queue = await f.options.TrackPlayer.getQueue();
    queue[1].url = "";
    Object.assign(f.options.TrackPlayer, {
      getPlaybackSnapshot: async () => ({ queue, index: 1, position: 65, duration: 95, sourceRequest: request }),
      beginTrackChange: token => f.calls.push(["begin", token]),
      updateCurrentTrack: async (index, track) => f.calls.push(["update", index, track.id, track.url]),
      seekTo: async position => f.calls.push(["seek", position]),
      finishSourceRequest: async token => f.calls.push(["finish", token]),
    });
    f.listen();
    await tick();
    f.options.desiredPlayStateRef.current = true;
    await Promise.all(f.foreground.map(listener => listener("background")));
    f.events.get("source-required")(request);
    f.events.get("source-required")(request);
    await tick();
    if (pause) f.events.get("remote-pause")();
    replacement.resolve("https://audio.example/new");
    await tick();
    assert.deepEqual(f.calls, [
      ["reject-source"], ["begin", 19], ["resolve", "b"],
      ["update", 1, "b", "https://audio.example/new"], ["seek", 65],
      [pause ? "pause" : "play"], ["finish", 19],
    ]);
    assert.equal(f.options.currentSongRef.current.id, "b");
    assert.equal(f.options.desiredPlayStateRef.current, !pause);
    f.cleanups.forEach(cleanup => cleanup());
  }
});

test("superseded song selection aborts the previous resolution signal", async () => {
  const signals = [];
  const streams = new Map();
  const f = fixture({
    resolveUrl: (song, _q, signal) => {
      signals.push({ id: song.id, signal });
      const d = deferred();
      streams.set(song.id, d);
      return d.promise;
    },
  });
  const first = f.commands.playSong(f.songs[0], f.songs);
  await tick();
  assert.equal(signals[0].signal.aborted, false);
  const second = f.commands.playSong(f.songs[1], f.songs);
  assert.equal(signals[0].signal.aborted, true);
  assert.equal(signals[1].signal.aborted, false);
  streams.get("b").resolve("https://audio.example/b");
  streams.get("a").resolve("https://audio.example/a");
  await Promise.all([first, second]);
  assert.equal(f.options.currentSongRef.current.id, "b");
});

test("hot in-queue Next skip avoids beginTrackChange pause and loading flicker", async () => {
  const f = fixture();
  let begins = 0;
  f.options.TrackPlayer.beginTrackChange = () => { begins++; };
  f.options.TrackPlayer.skip = async index => { f.calls.push(["skip", index]); };
  f.options.streamUrlCache.current.set("c", "https://audio.example/c");
  await f.commands.nextSong();
  assert.equal(begins, 0);
  assert.equal(f.snapshots.some(patch => patch.isLoading === true), false);
  assert.deepEqual(f.calls, [["skip", 2], ["play"]]);
  assert.equal(f.options.playbackLoadingRef.current, false);
});

test("togglePlay with no current song and an empty queue leaves desiredPlayState false", async () => {
  const f = fixture({ queueIds: [], activeIndex: 0 });
  f.options.currentSongRef.current = null;
  f.options.desiredPlayStateRef.current = false;
  await f.commands.togglePlay();
  assert.equal(f.options.desiredPlayStateRef.current, false);
  assert.deepEqual(f.calls, []);
});

test("prevSong on an unloaded restored song resets position without a seek failure toast", async () => {
  const f = fixture({ expoPlayer: { isLoaded: () => false, beginTrackChange: noop, loadAndPlay: async () => {} } });
  f.options.positionSecondsRef.current = 42;
  f.options.desiredPlayStateRef.current = false;
  await f.commands.prevSong();
  assert.equal(f.options.positionSecondsRef.current, 0);
  assert.equal(f.calls.some(([type]) => type === "notice"), false);
});

test("nextSong at end of queue completes paused state even if native pause rejects", async () => {
  const f = fixture({ activeIndex: 2 });
  f.options.isPlayingRef.current = true;
  f.options.desiredPlayStateRef.current = true;
  f.options.TrackPlayer.pause = async () => { throw new Error("Player busy"); };
  await f.commands.nextSong();
  assert.equal(f.options.desiredPlayStateRef.current, false);
  assert.equal(f.options.isPlayingRef.current, false);
  assert.equal(f.snapshots.at(-1).isPlaying, false);
});

test("RemotePlay refreshes expired YouTube streams while skipping redundant reload when active", async () => {
  const expired = fixture({ youtube: true, preferredSource: false });
  const reloaded = [];
  expired.options.playSongRef.current = async (...args) => reloaded.push(args[0].id);
  expired.listen();
  await expired.events.get("remote-play")();
  await tick();
  assert.deepEqual(reloaded, ["b"]);

  const fresh = fixture({ youtube: true, preferredSource: true });
  const freshReloaded = [];
  fresh.options.playSongRef.current = async (...args) => freshReloaded.push(args[0].id);
  fresh.listen();
  await fresh.events.get("remote-play")();
  await tick();
  assert.deepEqual(freshReloaded, []);
});

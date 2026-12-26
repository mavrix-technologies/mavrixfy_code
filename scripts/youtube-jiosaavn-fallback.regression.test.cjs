const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const { apiUrlPolicy, countryPreferencesStub, loadAudioPlaybackPolicy, loadVerifyJioSaavnMatch } = require("./helpers/load-ts-module.cjs");
function loadFallbackModule({
  searchHandler,
  mediaStatus = 206,
  contentType = "audio/mp4",
  appApiBase = "https://dev.example/api",
} = {}) {
  const calls = [];
  const module = { exports: {} };
  const code = ts.transpileModule(
    fs.readFileSync("src/services/audio/preferredJioSaavnStream.ts", "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
  ).outputText;

  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    URL,
    Date,
    AbortController,
    setTimeout,
    clearTimeout,
    fetch: async (url, options) => {
      calls.push(["search", url]);
      return searchHandler ? searchHandler(url, options) : { ok: true, json: async () => ({ data: { results: [] } }) };
    },
    require: (name) => {
      if (name === "@/lib/apiUrlPolicy") return apiUrlPolicy;
      if (name === "./verifyJioSaavnMatch") return loadVerifyJioSaavnMatch();
      if (name === "@/lib/api-config") return { buildAppApiUrl: (path) => `${appApiBase}${path}` };
      if (name === "@/utils/timeFormatters") return { toDurationSeconds: (v) => (Number.isFinite(Number(v)) ? Number(v) : 0) };
      if (name === "@/lib/musicData") {
        return {
          resolveAudioStreamWithQuality: (sources, quality) => {
            if (!Array.isArray(sources) || !sources.length) return null;
            const byRank = [...sources].sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
            if (quality === "low") return byRank[byRank.length - 1];
            return byRank[0];
          },
        };
      }
      if (name === "expo/fetch") {
        return {
          fetch: async (url, options) => {
            calls.push(["media", url, options?.headers?.Range]);
            return {
              status: typeof mediaStatus === "function" ? mediaStatus(url) : mediaStatus,
              headers: { get: () => contentType },
              body: { cancel: async () => {} },
            };
          },
        };
      }
      throw new Error(`Unexpected import: ${name}`);
    },
  });

  return { ...module.exports, calls };
}

test('unknown-duration Alfaaz home cards cannot substitute the 83-second catalog release', () => {
  const { matchesOfficialJioSaavnFallback: matches } = loadFallbackModule();
  const song = { id: 'youtube_Vug4YLiIsaU', title: 'Alfaaz', artist: 'Hamza Malik, Zain Zohaib', duration: 0 };
  const short = { title: 'Alfaaz', artist: 'Hamza Malik', duration: 83 };
  assert.equal(matches(song, short), false);
  assert.equal(matches({ ...song, duration: 184 }, short), false);
  assert.equal(matches({ ...song, duration: 83 }, short), true, 'a deliberately selected short recording remains playable');
});

test("fallbackToJioSaavnStream matches exact official studio tracks despite MV noise, unmeasured duration, or Topic labels while rejecting remixes", async () => {
  const lofiFake = {
    id: "bad-lofi",
    name: "Kesariya (Lo-Fi + Reverb)",
    artists: { primary: [{ name: "Arijit Singh" }] },
    duration: 268,
    downloadUrl: [{ url: "https://aac.saavncdn.com/lofi.mp4", bitrate: 320 }],
  };
  const remixFake = {
    id: "bad-remix",
    name: "Kesariya - Remix",
    artists: { primary: [{ name: "Pritam" }, { name: "Arijit Singh" }] },
    duration: 268,
    downloadUrl: [{ url: "https://aac.saavncdn.com/remix.mp4", bitrate: 320 }],
  };
  const officialLowBitrate = {
    id: "good-160",
    name: 'Kesariya (From "Brahmastra")',
    album: { name: "Brahmastra" },
    artists: { primary: [{ name: "Pritam" }, { name: "Arijit Singh" }] },
    duration: 268,
    downloadUrl: [{ url: "https://aac.saavncdn.com/official-160.mp4", bitrate: 160 }],
  };
  const officialMaster = {
    id: "good-320",
    name: "Kesariya",
    album: { name: "Brahmastra" },
    artists: { primary: [{ name: "Pritam" }, { name: "Arijit Singh" }] },
    duration: 268,
    downloadUrl: [{ url: "https://aac.saavncdn.com/official-320.mp4", bitrate: 320 }],
  };

  const mod = loadFallbackModule({
    searchHandler: async () => ({
      ok: true,
      json: async () => ({ data: { results: [lofiFake, remixFake, officialLowBitrate, officialMaster] } }),
    }),
  });

  // Home card style track: duration 0, brackets + Topic channel artist + MV intro difference cases
  const homeCardSong = {
    id: "youtube_BddP6PYo2gs",
    source: "youtube",
    title: 'Kesariya (From "Brahmastra") [Official Video]',
    artist: "Arijit Singh - Topic, Pritam",
    duration: 0,
  };
  const stream = await mod.fallbackToJioSaavnStream(homeCardSong, "BddP6PYo2gs", "high");
  assert.ok(stream);
  assert.equal(stream.clientProfile, "JIOSAAVN");
  assert.equal(stream.isFallback, true);
  assert.equal(stream.url, "https://aac.saavncdn.com/official-320.mp4");
  assert.equal(stream.bitrate, 320000);
  assert.equal(stream.durationSeconds, 268);

  // Single-artist MV drift >10s without an album match stays strictly rejected to prevent cover swaps,
  // while album-verified or multi-artist MV tracks still recover the exact official 320kbps master.
  const mvSongNoAlbum = {
    id: "youtube_mv123456789",
    source: "youtube",
    title: "Kesariya feat. Amitabh Bhattacharya",
    artist: "Arijit Singh",
    duration: 286,
  };
  assert.equal(await mod.fallbackToJioSaavnStream(mvSongNoAlbum, "mv123456789", "high"), null);
  const mvSongWithAlbum = { ...mvSongNoAlbum, id: "youtube_mv987654321", album: "Brahmastra" };
  const mvStream = await mod.fallbackToJioSaavnStream(mvSongWithAlbum, "mv987654321", "high");
  assert.ok(mvStream);
  assert.equal(mvStream.url, "https://aac.saavncdn.com/official-320.mp4");
});

test("fallbackToJioSaavnStream retries with clean title query, uses production API backup, and falls back to 160kbps when needed", async () => {
  const mod = loadFallbackModule({
    searchHandler: async (url) => {
      if (url.startsWith("https://dev.example")) {
        throw new Error("Local dev server unreachable");
      }
      if (url.includes("satranga%20arijit")) {
        return { ok: true, json: async () => ({ data: { results: [] } }) };
      }
      return {
        ok: true,
        json: async () => ({
          data: {
            results: [
              {
                id: "saavn-160",
                name: 'Satranga (From "ANIMAL")',
                artists: { primary: [{ name: "Arijit Singh" }, { name: "Shreyas Puranik" }] },
                duration: 271,
                downloadUrl: [{ url: "https://aac.saavncdn.com/satranga-160.mp4", bitrate: 160 }],
              },
            ],
          },
        }),
      };
    },
  });

  const stream = await mod.fallbackToJioSaavnStream(
    { id: "youtube_satranga001", source: "youtube", title: "Satranga (Official Audio)", artist: "Arijit Singh", duration: 275 },
    "satranga001",
    "high"
  );
  assert.ok(stream);
  assert.equal(stream.url, "https://aac.saavncdn.com/satranga-160.mp4");
  assert.equal(stream.bitrate, 160000);
  assert.ok(mod.calls.some(([type, url]) => type === "search" && url.startsWith("https://mavrixfy-song-api.vercel.app/api")));
});

test("resolveYouTubeStream automatically rescues verification, rate-limit, forbidden, and unavailable YouTube errors via JioSaavn fallback", async () => {
  for (const ytFailure of [
    new Error("SIGN_IN_REQUIRED: Confirm you are not a bot"),
    new Error("LOGIN_REQUIRED: Private or age restricted"),
    new Error("RATE_LIMITED: HTTP 429"),
    new Error("MEDIA_FORBIDDEN: HTTP 403"),
    new Error("UNAVAILABLE: No compatible audio stream"),
  ]) {
    let fallbackCalls = 0;
    const module = { exports: {} };
    const code = ts.transpileModule(fs.readFileSync("src/services/youtube/YouTubeMusic.ts", "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;

    vm.runInNewContext(code, {
      module,
      exports: module.exports,
      AbortController,
      setTimeout,
      clearTimeout,
      Date: { now: () => 2_000_000 },
      require: (name) => {
        if (name === "react-native") return { Platform: { OS: "android" } };
        if (name === "@/lib/countryPreferences") return countryPreferencesStub;
      if (name === "./YouTubeArtists") return require("./helpers/youtube-artists-fixture.cjs");
        if (name === "./YouTubeArtwork") return require("./helpers/youtube-artwork-fixture.cjs");
        if (name === "../audio/audioTimeline") return require("./helpers/audio-timeline-fixture.cjs");
        if (name === "./SharedYouTubeTransport") {
          return {
            sharedYouTubeTransport: {
              resolveStream: async () => { throw ytFailure; },
              cancel() {},
              rejectStream() {},
            },
          };
        }
        if (name === "../audio/preferredJioSaavnStream") {
          return {
            preferredJioSaavnStream: async () => null,
            fallbackToJioSaavnStream: async (song, videoId) => {
              fallbackCalls++;
              return {
                videoId,
                url: "https://aac.saavncdn.com/rescued-official.mp4",
                headers: {},
                expiresAt: 2_500_000,
                bitrate: 320000,
                codec: "",
                mimeType: "audio/mp4",
                clientProfile: "JIOSAAVN",
                resolutionId: "jiosaavn-fallback:123",
                durationSeconds: song.duration || 210,
                isFallback: true,
              };
            },
          };
        }
        throw new Error(`Unexpected import: ${name}`);
      },
    });

    const song = { id: "youtube_abcdefghijk", source: "youtube", youtubeVideoId: "abcdefghijk", title: "Test Official", artist: "Artist", duration: 210 };
    // Even with preferJioSaavn=false ("low" quality), a YouTube failure must still rescue via JioSaavn fallback!
    const stream = await module.exports.resolveYouTubeStream(song, "low", false);
    assert.equal(fallbackCalls, 1);
    assert.equal(stream.clientProfile, "JIOSAAVN");
    assert.equal(stream.isFallback, true);
    assert.equal(stream.url, "https://aac.saavncdn.com/rescued-official.mp4");
  }
});

test("native YouTube PlaybackError and startup failure trigger single recovery to JioSaavn at exact position without stopping", async () => {
  const tick = () => new Promise((resolve) => setImmediate(resolve));
  const ref = (current) => ({ current });
  const noop = () => {};

  for (const mode of ["startup-fail", "native-error"]) {
    let activeProfile = "ANDROID_VR";
    let rejectedCount = 0;
    let loadCount = 0;
    const reloadedCalls = [];
    const events = new Map();
    const song = { id: "youtube_track111111", source: "youtube", title: "Official Song", artist: "Artist", duration: 220, audioUrl: "https://rr.googlevideo.com/bad" };
    const nextSong = { id: "youtube_track222222", source: "youtube", title: "Next Song", artist: "Artist", duration: 200, audioUrl: "" };
    const songQueue = [song, nextSong];

    const options = {
      currentSong: song,
      currentSongRef: ref(song),
      queueRef: ref(songQueue),
      originalQueueRef: ref(songQueue),
      queueIndexRef: ref(0),
      userQueuedSongIdsRef: ref([]),
      isShuffledRef: ref(false),
      repeatModeRef: ref("off"),
      isPlayingRef: ref(true),
      positionSecondsRef: ref(42),
      durationSecondsRef: ref(220),
      playbackLoadingRef: ref(false),
      desiredPlayStateRef: ref(true),
      pendingPlayRequestRef: ref(null),
      playRequestIdRef: ref(1),
      streamUrlCache: ref(new Map()),
      isNativeQueueSyncedRef: ref(false),
      playSongRef: ref(async (...args) => { reloadedCalls.push(args); }),
      togglePlayRef: ref(noop),
      seekToRef: ref(noop),
      nextSongRef: ref(noop),
      prevSongRef: ref(noop),
      sleepTimerRef: ref(null),
      setCurrentSong: noop,
      setQueue: noop,
      setSourceQueue: noop,
      setQueueIndex: noop,
      setUserQueuedSongIds: noop,
      setIsPlaying: noop,
      setPlaybackLoading: noop,
      setNativePosition: noop,
      setNativeDuration: noop,
      setSeekOverride: noop,
      prefetchAdjacentTrackStreams: noop,
      showPlaybackNotice: noop,
      clearSleepTimer: noop,
      isPlayerReady: true,
      ensurePlayerReady: async () => true,
      canUseLightweightAudioFallback: false,
      resolvePlaybackUrlCached: async () => {
        activeProfile = rejectedCount > 0 ? "JIOSAAVN" : "ANDROID_VR";
        return activeProfile === "JIOSAAVN" ? "https://aac.saavncdn.com/recovered.mp4" : "https://rr.googlevideo.com/bad";
      },
      enqueueNativeQueueMutation: async (op) => op(),
      subscribeTrackPlayerEvent: (event, cb) => {
        events.set(event, cb);
        return noop;
      },
      Event: {
        PlaybackState: "state",
        PlaybackProgressUpdated: "progress",
        PlaybackActiveTrackChanged: "active",
        PlaybackQueueEnded: "ended",
        PlaybackSourceRequired: "source-required",
        PlaybackError: "error",
        RemotePlay: "remote-play",
        RemotePause: "remote-pause",
        RemoteStop: "remote-stop",
        RemoteNext: "remote-next",
        RemotePrevious: "remote-previous",
      },
      State: { Playing: "playing", Paused: "paused", None: "none", Stopped: "stopped", Error: "error", Ended: "ended", Buffering: "buffering", Loading: "loading" },
      RepeatMode: { Off: "off", Queue: "all", Track: "one" },
      TrackPlayer: {
        beginTrackChange: noop,
        getQueue: async () => [],
        getPlaybackSnapshot: async () => ({ queue: [song], index: 0, position: 42, duration: 220, state: "playing" }),
        setQueue: async () => {},
        load: async () => {
          loadCount++;
          if (mode === "startup-fail" && loadCount === 1) throw new Error("HTTP 403 Forbidden");
        },
        play: async () => {},
        pause: async () => {},
      },
    };

    const imports = {
      react: { useCallback: (fn) => fn, useRef: ref, useEffect: (fn) => fn() },
      "react-native": { Platform: { OS: "android" }, AppState: { addEventListener: () => ({ remove: noop }) } },
      "@/lib/accountScope": { getAccountScope: () => ({ accountId: null, generation: 0 }), isCurrentAccount: () => true },
      "@/lib/logger": { logger: { warn: noop, error: noop } },
      ...require("./helpers/load-ts-module.cjs").firebaseObservabilityStubs,
      "@/lib/storage": { getSettings: async () => ({ smartAutoplayEnabled: false }) },
      "@/services/audio/ExpoAvAdapter": {},
      "@/services/audio/PlaybackEngine": { updatePlaybackEngineSnapshot: noop },
      "@/services/audio/playbackProgressStore": { updatePlaybackProgress: noop },
      "@/services/audio/PlayerPlaybackResolver": {
        withResolvedPlaybackUrl: (s, u) => ({ ...s, audioUrl: u }),
        resolveAudioUrl: (s) => s.audioUrl,
        songToTrack: (s, u) => ({ ...s, url: u || s.audioUrl }),
      },
      "@/services/audio/audioNativeQueueLane": { isSameQueueContent: () => false },
      "@/services/player/playerPersistenceService": { playerPersistenceService: { savePlayerState: async () => {}, addRecentlyPlayed: async () => {} } },
      "@/services/youtube/YouTubeMusic": {
        isYouTubeSong: (s) => s?.source === "youtube",
        peekYouTubeStream: () => ({ clientProfile: activeProfile, url: "https://rr.googlevideo.com/bad", resolutionId: "yt-res-1" }),
        rejectYouTubeStream: () => {
          rejectedCount++;
          activeProfile = "JIOSAAVN";
        },
        youTubePlaybackErrorDetails: String,
        youTubePlaybackErrorMessage: String,
      },
      "@/utils/timeFormatters": { toDurationSeconds: Number },
      "./audioTimeline": require("./helpers/audio-timeline-fixture.cjs"),
      "@/services/audio/audioPlaybackPolicy": loadAudioPlaybackPolicy(() => true, String),
    };

    const loadMod = (filePath) => {
      const mod = { exports: {} };
      vm.runInNewContext(
        ts.transpileModule(fs.readFileSync(filePath, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
        {
          module: mod,
          exports: mod.exports,
          setTimeout: (fn, delay) => (delay === 800 ? 0 : setTimeout(fn, delay)),
          clearTimeout,
          require: (n) => imports[n],
        }
      );
      return mod.exports;
    };

    if (mode === "startup-fail") {
      const commands = loadMod("src/services/audio/audioPlaybackCommands.ts").useAudioPlaybackCommands(options);
      options.playSongRef.current = commands.playSong;
      await commands.playSong(song, songQueue, 42);
      assert.equal(rejectedCount, 1);
      assert.equal(loadCount, 2);
      assert.equal(activeProfile, "JIOSAAVN");
      assert.equal(options.desiredPlayStateRef.current, true);
    } else {
      loadMod("src/services/audio/audioSyncListeners.ts").useAudioSyncListeners(options);
      events.get("error")({ trackId: song.id, message: "Source error 403" });
      await tick();
      assert.equal(rejectedCount, 1);
      assert.equal(reloadedCalls.length, 1);
      assert.equal(reloadedCalls[0][0].id, song.id);
      assert.equal(reloadedCalls[0][2], 42);
    }
  }
});

test("preferredJioSaavnStream & fallback handle live flat artists arrays, HTML entities, and dead private LAN dev URLs", async () => {
  const song = {
    id: "youtube_kesariya001",
    source: "youtube",
    title: 'Kesariya (From "Brahmastra")',
    artist: "Pritam & Arijit Singh",
    duration: 268,
  };
  const liveFlatPayloadResult = {
    id: "rjkrTnma",
    name: 'Kesariya (From &quot;Brahmastra&quot;)',
    album: { name: "Brahmastra" },
    // Live /api/search/songs frequently returns flat artists array instead of { primary: [...] }
    artists: [
      { id: "1", name: "Pritam", role: "primary_artists" },
      { id: "2", name: "Arijit Singh &amp; Others", role: "primary_artists" },
    ],
    duration: 268,
    downloadUrl: [{ url: "https://aac.saavncdn.com/kesariya-320.mp4", bitrate: 320 }],
  };

  const mod = loadFallbackModule({
    appApiBase: "http://192.168.1.10:3000/api",
    searchHandler: async (url) => {
      if (url.startsWith("http://192.168.1.10:3000")) {
        throw new Error("LAN dev host unreachable");
      }
      return { ok: true, json: async () => ({ data: { results: [liveFlatPayloadResult] } }) };
    },
  });

  const preferred = await mod.preferredJioSaavnStream(song, "kesariya001");
  assert.ok(preferred);
  assert.equal(preferred.url, "https://aac.saavncdn.com/kesariya-320.mp4");
  assert.equal(mod.calls.filter(([type, url]) => type === "search" && url.startsWith("http://192.168.1.10:3000")).length, 1);

  // Dead private LAN host must remain skipped during cooldown so fallback goes straight to Vercel.
  const coverRemixBlock = await mod.matchesOfficialJioSaavnFallback(
    { id: "yt_b", source: "youtube", title: "Blinding Lights (Official Audio)", artist: "The Weeknd", duration: 200 },
    { id: "fake", title: "Blinding Lights", album: "Blinding Lights (Remixes)", artist: "Taradu", duration: 151 }
  );
  assert.equal(coverRemixBlock, false);
});

test("JioSaavn runs as first priority before YouTube when preferJioSaavn=true, falling back to YouTube only on miss", async () => {
  let ytCalls = 0;
  let jioSaavnAvailable = true;
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync("src/services/youtube/YouTubeMusic.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    AbortController,
    setTimeout,
    clearTimeout,
    Date: { now: () => 2_000_000 },
    require: (name) => {
      if (name === "react-native") return { Platform: { OS: "android" } };
      if (name === "@/lib/countryPreferences") return countryPreferencesStub;
      if (name === "./YouTubeArtists") return require("./helpers/youtube-artists-fixture.cjs");
      if (name === "./YouTubeArtwork") return require("./helpers/youtube-artwork-fixture.cjs");
      if (name === "../audio/audioTimeline") return require("./helpers/audio-timeline-fixture.cjs");
      if (name === "./SharedYouTubeTransport") {
        return {
          sharedYouTubeTransport: {
            resolveStream: async (videoId) => {
              ytCalls++;
              return {
                videoId,
                url: "https://media.example/yt-audio.m4a",
                headers: {},
                expiresAt: 2_500_000,
                bitrate: 128000,
                mimeType: "audio/mp4",
                codec: "aac",
                clientProfile: "ANDROID_VR",
                resolutionId: "yt-1",
              };
            },
            cancel() {},
            rejectStream() {},
          },
        };
      }
      if (name === "../audio/preferredJioSaavnStream") {
        return {
          preferredJioSaavnStream: async () => null,
          fallbackToJioSaavnStream: async (song, videoId) =>
            jioSaavnAvailable
              ? {
                  videoId,
                  url: "https://aac.saavncdn.com/priority-first.mp4",
                  headers: {},
                  expiresAt: 2_500_000,
                  bitrate: 320000,
                  codec: "",
                  mimeType: "audio/mp4",
                  clientProfile: "JIOSAAVN",
                  resolutionId: "jiosaavn-first:1",
                  durationSeconds: 200,
                  isFallback: true,
                }
              : null,
        };
      }
      throw new Error(`Unexpected import: ${name}`);
    },
  });

  // 1. Official song exists in JioSaavn -> plays JioSaavn directly without calling YouTube!
  const song1 = { id: "youtube_song1111111", source: "youtube", youtubeVideoId: "song1111111", title: "Hit Song", artist: "Artist", duration: 200 };
  const s1 = await module.exports.resolveYouTubeStream(song1, "high", true);
  assert.equal(ytCalls, 0);
  assert.equal(s1.clientProfile, "JIOSAAVN");
  assert.equal(s1.url, "https://aac.saavncdn.com/priority-first.mp4");

  // 2. Song NOT on JioSaavn -> gracefully falls back to YouTube!
  jioSaavnAvailable = false;
  const song2 = { id: "youtube_song2222222", source: "youtube", youtubeVideoId: "song2222222", title: "Rare Track", artist: "Indie", duration: 200 };
  const s2 = await module.exports.resolveYouTubeStream(song2, "high", true);
  assert.equal(ytCalls, 1);
  assert.equal(s2.clientProfile, "ANDROID_VR");
  assert.equal(s2.url, "https://media.example/yt-audio.m4a");
});

test("fallbackToJioSaavnStream discovers region-filtered official tracks like Sapphire via direct catalog search and /api/songs batch hydration", async () => {
  const mod = loadFallbackModule({
    searchHandler: async (url, options) => {
      if (url.includes("/api/search/songs")) {
        // Wrapped US search returns only unrelated piano/karaoke covers.
        return {
          ok: true,
          json: async () => ({
            data: {
              results: [
                {
                  id: "cover-piano",
                  name: "Sapphire (Piano Version)",
                  album: { name: "Sapphire (Piano Version)" },
                  artists: {
                    primary: [{ name: "Capybara Piano" }],
                    all: [{ name: "Ed Sheeran", role: "music" }],
                  },
                  duration: 212,
                  downloadUrl: [{ url: "https://aac.saavncdn.com/piano.mp4", bitrate: 320 }],
                },
              ],
            },
          }),
        };
      }
      if (url.includes("www.jiosaavn.com/api.php") && url.includes("search.getResults")) {
        assert.ok(options?.headers?.["User-Agent"]);
        return {
          ok: true,
          json: async () => ({
            results: [
              {
                id: "MuaEIlJs",
                title: "Sapphire",
                subtitle: "Ed Sheeran - Sapphire",
                play_count: "14451562",
                more_info: {
                  album: "Sapphire",
                  duration: "179",
                  artistMap: { primary_artists: [{ name: "Ed Sheeran" }] },
                },
              },
            ],
          }),
        };
      }
      if (url.includes("/api/songs?ids=")) {
        assert.match(url, /ids=MuaEIlJs/);
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: [
              {
                id: "MuaEIlJs",
                name: "Sapphire",
                duration: 179,
                playCount: 14451562,
                album: { name: "Sapphire" },
                artists: { primary: [{ name: "Ed Sheeran" }] },
                downloadUrl: [{ url: "https://aac.saavncdn.com/sapphire-official-320.mp4", bitrate: 320 }],
              },
            ],
          }),
        };
      }
      return { ok: false, json: async () => ({}) };
    },
  });

  const stream = await mod.fallbackToJioSaavnStream(
    { id: "youtube_sapphire_ref", source: "youtube", title: "Sapphire (Official Music Video)", artist: "Ed Sheeran - Topic", duration: 183 },
    "sapphire_ref",
    "high"
  );
  assert.ok(stream);
  assert.equal(stream.clientProfile, "JIOSAAVN");
  assert.equal(stream.isFallback, true);
  assert.equal(stream.url, "https://aac.saavncdn.com/sapphire-official-320.mp4");
  assert.equal(stream.bitrate, 320000);
});

test("parallel JioSaavn fallback does not wait on a slow/hung wrapped search before direct catalog resolves", async () => {
  let wrappedAborted = false;
  const mod = loadFallbackModule({
    searchHandler: (url, options) => {
      if (url.includes("/api/search/songs")) {
        return new Promise((_resolve, reject) => {
          options?.signal?.addEventListener("abort", () => {
            wrappedAborted = true;
            reject(new Error("aborted"));
          });
        });
      }
      if (url.includes("www.jiosaavn.com/api.php") && url.includes("search.getResults")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            results: [
              {
                id: "MuaEIlJs",
                title: "Sapphire",
                subtitle: "Ed Sheeran - Sapphire",
                play_count: "14451562",
                more_info: {
                  album: "Sapphire",
                  duration: "179",
                  artistMap: { primary_artists: [{ name: "Ed Sheeran" }] },
                },
              },
            ],
          }),
        });
      }
      if (url.includes("/api/songs?ids=")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            data: [
              {
                id: "MuaEIlJs",
                name: "Sapphire",
                duration: 179,
                playCount: 14451562,
                album: { name: "Sapphire" },
                artists: { primary: [{ name: "Ed Sheeran" }] },
                downloadUrl: [{ url: "https://aac.saavncdn.com/sapphire-fast-320.mp4", bitrate: 320 }],
              },
            ],
          }),
        });
      }
      return Promise.resolve({ ok: false, json: async () => ({}) });
    },
  });

  const stream = await mod.resolveBestJioSaavnStream(
    { id: "youtube_sapphire_fast", source: "youtube", title: "Sapphire (Official Video)", artist: "Ed Sheeran", duration: 183 },
    "sapphire_fast",
    "high"
  );
  assert.ok(stream);
  assert.equal(stream.url, "https://aac.saavncdn.com/sapphire-fast-320.mp4");
  assert.equal(wrappedAborted, true);
});

test("resolveYouTubeStream uses single unified JioSaavn resolver when present without duplicate lookups", async () => {
  let unifiedCalls = 0;
  let preferredCalls = 0;
  let ytCalls = 0;
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync("src/services/youtube/YouTubeMusic.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    AbortController,
    setTimeout,
    clearTimeout,
    Date: { now: () => 2_000_000 },
    require: (name) => {
      if (name === "react-native") return { Platform: { OS: "android" } };
      if (name === "@/lib/countryPreferences") return countryPreferencesStub;
      if (name === "./YouTubeArtists") return require("./helpers/youtube-artists-fixture.cjs");
      if (name === "./YouTubeArtwork") return require("./helpers/youtube-artwork-fixture.cjs");
      if (name === "../audio/audioTimeline") return require("./helpers/audio-timeline-fixture.cjs");
      if (name === "./SharedYouTubeTransport") {
        return {
          sharedYouTubeTransport: {
            resolveStream: async () => { ytCalls++; return { videoId: "x", url: "https://yt", headers: {}, expiresAt: 2_500_000, bitrate: 128000, mimeType: "audio/mp4", codec: "aac", clientProfile: "ANDROID_VR", resolutionId: "r1" }; },
            cancel() {},
            rejectStream() {},
          },
        };
      }
      if (name === "../audio/preferredJioSaavnStream") {
        return {
          preferredJioSaavnStream: async () => { preferredCalls++; return null; },
          fallbackToJioSaavnStream: async () => { preferredCalls++; return null; },
          resolveBestJioSaavnStream: async (_song, videoId) => {
            unifiedCalls++;
            return {
              videoId,
              url: "https://aac.saavncdn.com/unified-fast.mp4",
              headers: {},
              expiresAt: 2_500_000,
              bitrate: 320000,
              codec: "",
              mimeType: "audio/mp4",
              clientProfile: "JIOSAAVN",
              resolutionId: "jiosaavn-fast:1",
              isFallback: true,
            };
          },
        };
      }
      throw new Error(`Unexpected import: ${name}`);
    },
  });

  const stream = await module.exports.resolveYouTubeStream(
    { id: "youtube_fasttrack1", source: "youtube", youtubeVideoId: "fasttrack1", title: "Fast Track", artist: "Artist", duration: 200 },
    "high",
    true
  );
  assert.equal(unifiedCalls, 1);
  assert.equal(preferredCalls, 0);
  assert.equal(ytCalls, 0);
  assert.equal(stream.url, "https://aac.saavncdn.com/unified-fast.mp4");
});

test("fetchAppApi skips unreachable private dev hosts after first failure so later requests go straight to production", async () => {
  const seenUrls = [];
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync("src/lib/api-config.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    __DEV__: true,
    process: { env: { EXPO_PUBLIC_APP_API_URL: "http://192.168.1.10:3000" } },
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
    fetch: async (url) => {
      seenUrls.push(url);
      if (url.startsWith("http://192.168.1.10:3000")) {
        throw new Error("LAN dev host offline");
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    },
    require: (name) => {
      if (name === "expo-constants") return { default: { expoConfig: {} }, expoConfig: {} };
      if (name === "react-native") return { Platform: { OS: "android" } };
      if (name === "@/lib/logger") return { logger: { warn() {} } };
      if (name in require("./helpers/load-ts-module.cjs").firebaseObservabilityStubs) return require("./helpers/load-ts-module.cjs").firebaseObservabilityStubs[name];
      if (name === "./apiUrlPolicy") return apiUrlPolicy;
      throw new Error(`Unexpected import: ${name}`);
    },
  });

  await module.exports.fetchAppApi("/search/songs?query=sapphire");
  await module.exports.fetchAppApi("/songs?ids=MuaEIlJs");
  assert.equal(seenUrls.filter((u) => u.startsWith("http://192.168.1.10:3000")).length, 1);
  assert.equal(seenUrls.filter((u) => u.startsWith("https://mavrixfy-song-api.vercel.app/api")).length, 2);
});

test("unplayable YouTube/fallback tracks skip up to 4 times then stop instead of looping", async () => {
  const mkSong = (id) => ({ id, source: "youtube", title: `Song ${id}`, artist: "Artist", duration: 200 });
  const queue = ["1", "2", "3", "4", "5", "6"].map(mkSong);
  const attemptedIds = [];
  const notices = [];
  let reqSeq = 0;

  const ref = (v) => ({ current: v });
  const noop = () => {};
  const options = {
    currentSong: null, currentSongRef: ref(queue[0]), queueRef: ref(queue), originalQueueRef: ref(queue),
    queueIndexRef: ref(0), userQueuedSongIdsRef: ref([]), isShuffledRef: ref(false), repeatModeRef: ref("all"),
    isPlayingRef: ref(false), positionSecondsRef: ref(0), durationSecondsRef: ref(200),
    playbackLoadingRef: ref(false), desiredPlayStateRef: ref(false), pendingPlayRequestRef: ref(null), playRequestIdRef: ref(0),
    streamUrlCache: ref(new Map()), isNativeQueueSyncedRef: ref(false),
    playSongRef: ref(noop), togglePlayRef: ref(noop), seekToRef: ref(noop), nextSongRef: ref(noop), prevSongRef: ref(noop),
    likedSongsRef: ref([]), likedSongs: [], sleepTimerRef: ref(null),
    setCurrentSong: noop, setQueue: noop, setSourceQueue: noop, setQueueIndex: noop, setUserQueuedSongIds: noop,
    setIsPlaying: noop, setPlaybackLoading: noop, setIsShuffled: noop, setRepeatMode: noop,
    setNativePosition: noop, setNativeDuration: noop, setSeekOverride: noop,
    prefetchAdjacentTrackStreams: noop, showPlaybackNotice: (m) => notices.push(m),
    clearSleepTimer: noop, isPlayerReady: true, ensurePlayerReady: async () => true,
    canUseLightweightAudioFallback: false,
    resolvePlaybackUrlCached: async (song) => {
      attemptedIds.push(song.id);
      throw new Error("VIDEO_UNAVAILABLE: track unplayable");
    },
    enqueueNativeQueueMutation: async (op) => op(),
    nativeQueueIdsMatch: () => false,
    replaceNativeQueuePreservingState: async () => {},
    subscribeTrackPlayerEvent: () => noop,
    TrackPlayer: {
      beginTrackChange: noop,
      load: async () => {},
      play: async () => {},
      pause: async () => {},
    },
    ExpoAvPlayer: { beginTrackChange: noop, loadAndPlay: async () => {}, pause: async () => {}, play: async () => {} },
    isCurrentSongStillValid: () => true,
    nextRequestId: () => ++reqSeq,
  };

  const reactStub = {
    useRef: (init) => ({ current: init }),
    useCallback: (fn) => fn,
    useEffect: noop,
  };

  const mod = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync("src/services/audio/audioPlaybackCommands.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  vm.runInNewContext(code, {
    module: mod,
    exports: mod.exports,
    setTimeout,
    clearTimeout,
    require: (name) => {
      if (name === "react") return reactStub;
      if (name === "@/services/youtube/YouTubeMusic") {
        return {
          isYouTubeSong: () => true,
          peekYouTubeStream: () => undefined,
          rejectYouTubeStream: noop,
          youTubePlaybackErrorMessage: (e) => e.message,
          youTubePlaybackErrorDetails: (e) => e.message,
        };
      }
      if (name === "@/lib/storage") return { getSettings: async () => ({}) };
      if (name === "@/lib/accountScope") return { getAccountScope: () => "guest", isCurrentAccount: () => true };
      if (name === "@/lib/logger") return { logger: { warn: noop, error: noop } };
      if (name in require("./helpers/load-ts-module.cjs").firebaseObservabilityStubs) return require("./helpers/load-ts-module.cjs").firebaseObservabilityStubs[name];
      if (name === "@/services/audio/ExpoAvAdapter") return options.ExpoAvPlayer;
      if (name === "@/services/audio/PlaybackEngine") return { updatePlaybackEngineSnapshot: noop };
      if (name === "@/services/audio/PlayerPlaybackResolver") {
        return {
          resolveAudioUrl: () => null,
          songToTrack: (s, u) => ({ id: s.id, url: u }),
          withResolvedPlaybackUrl: (s, u) => ({ ...s, audioUrl: u }),
        };
      }
      if (name === "@/services/audio/audioNativeQueueLane") return { isSameQueueContent: () => false };
      if (name === "@/services/audio/audioPlaybackPolicy") return loadAudioPlaybackPolicy(() => true, (e) => e.message);
      if (name === "@/services/player/playerPersistenceService") {
        return {
          playerPersistenceService: {
            save: async () => {},
            addRecentlyPlayed: async () => {},
            savePlayerState: async () => {},
          },
        };
      }
      if (name === "@/utils/timeFormatters") return { toDurationSeconds: (d) => d || 200 };
      if (name === "./audioTimeline") return { playbackDuration: (d) => d || 200, playbackPosition: (p) => p || 0 };
      throw new Error(`Unexpected import: ${name}`);
    },
  });

  const commands = mod.exports.useAudioPlaybackCommands(options);
  options.playSongRef.current = commands.playSong;
  await commands.playSong(queue[0], queue, 0);
  await new Promise((r) => setImmediate(r));

  // Initial song ("1") + 4 skips ("2", "3", "4", "5") = 5 total attempts, then stops without looping to "6" or "1".
  assert.deepEqual(attemptedIds, ["1", "2", "3", "4", "5"]);
  assert.equal(options.desiredPlayStateRef.current, false);
  assert.match(notices[notices.length - 1], /Playback stopped/i);
});

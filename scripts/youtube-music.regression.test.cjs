const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { fixture: playerFixture, tick } = require("./helpers/audio-player-fixture.cjs");
const track = { videoId: "abcdefghijk", title: "Same title", artist: "Same artist", coverUrl: "", duration: 180 };

test("refresh fetches Home again and displays the provider's current catalog order", async () => {
  const playlists = Array.from({ length: 30 }, (_, index) => ({ id: `PL${index}`, name: `Playlist ${index}`, coverUrl: "", songCount: 1 }));
  let requests = 0;
  const f = fixture({ home: async () => {
    const items = ++requests === 1 ? playlists : [playlists[28], ...playlists.filter(item => item !== playlists[28])];
    return { songs: [], playlists: items, sections: [{ id: 'mixes', title: 'Mixes', songs: [], playlists: items }] };
  } });
  const first = await f.loadYouTubeHome();
  const cached = await f.loadYouTubeHome();
  assert.equal(requests, 1);
  assert.equal(first, cached);
  f.clearYouTubeHomeCache();
  const refreshed = await f.loadYouTubeHome();
  assert.equal(requests, 2);
  assert.equal(first.sections[0].playlists[0].id, 'youtube_playlist_PL0');
  assert.equal(refreshed.sections[0].playlists[0].id, 'youtube_playlist_PL28');
  assert.equal(refreshed.sections[0].playlists[1].id, 'youtube_playlist_PL0');
  assert.equal(new Set(refreshed.playlists.map(item => item.id)).size, 30);
  assert.equal(playlists[0].id, 'PL0');
});

test("regional playlist suggestions forward the country and contain no songs or albums", async () => {
  const requests = [];
  const f = fixture({ home: async (_id, _onPage, country) => {
    requests.push(country);
    const playlists = [{ id: "PLmix", name: "Local mix" }, { id: "MPREalbum", name: "New album", kind: "album" }];
    return { songs: [track], playlists, sections: [{ id: "mixed", title: "Mix", songs: [track], playlists }] };
  } });
  const sections = await f.loadYouTubePlaylistSuggestions("JP");
  assert.deepEqual(requests, ["JP"]);
  assert.deepEqual(Array.from(sections[0].playlists, item => item.id), ["youtube_playlist_PLmix"]);
  assert.equal(sections[0].songs.length, 0);
});

test("an empty or album-only regional Home falls back to its country charts", async () => {
  const events = [];
  const f = fixture({
    home: async (_id, _onPage, country) => {
      events.push(`home-${country}`);
      return { sections: [{ id: "albums", title: "Albums", songs: [track], playlists: [{ id: "MPREalbum", kind: "album" }] }] };
    },
    playlistCharts: async country => {
      events.push(`charts-${country}`);
      return { sections: [{ id: "video-charts", title: "Video charts", songs: [], playlists: [{ id: "PLchart" }] }] };
    },
  });
  assert.equal((await f.loadYouTubePlaylistSuggestions("JP"))[0].playlists[0].id, "youtube_playlist_PLchart");
  await f.loadYouTubePlaylistSuggestions("IN", undefined, true);
  assert.deepEqual(events, ["home-JP", "charts-JP", "charts-IN"]);
});

test('Alfaaz with missing home-card duration keeps the original full source before optional catalog matching', async () => {
  let alternateLookups = 0;
  const f = fixture({ resolveStream: async videoId => ({ videoId, url: 'https://media.example/full-alfaaz',
    expiresAt: 1300000, bitrate: 128000, mimeType: 'audio/mp4', codec: 'aac', clientProfile: 'WEB', durationSeconds: 184 }) },
  'android', true, async videoId => {
    alternateLookups++;
    return { videoId, url: 'https://aac.saavncdn.com/short-alfaaz.mp4', expiresAt: 1300000,
      headers: {}, bitrate: 320000, clientProfile: 'JIOSAAVN', durationSeconds: 83 };
  });
  const song = { id: 'youtube_Vug4YLiIsaU', source: 'youtube', title: 'Alfaaz', artist: 'Hamza Malik, Zain Zohaib', duration: 0 };
  const stream = await f.resolveYouTubeStream(song, 'high', true);
  assert.equal(stream.durationSeconds, 184);
  assert.equal(alternateLookups, 0);
  assert.equal(f.youTubeSongWithStream(song).duration, 184);
});

test("optional JioSaavn source uses the shared timeline/cache and OFF restores YouTube", async () => {
  let attempts = 0;
  const f = fixture({}, 'ios', true, async (song, videoId) => {
    attempts++;
    return { videoId, url: 'https://aac.saavncdn.com/audio.mp4', expiresAt: 1300000,
      headers: {}, bitrate: 320000, codec: '', clientProfile: 'JIOSAAVN', resolutionId: 'jiosaavn:catalog', durationSeconds: 180 };
  });
  const song = f.normalizeYouTubeTrack(track);
  const preferred = await f.resolveYouTubeStream(song, 'high', true);
  assert.equal(preferred.clientProfile, 'JIOSAAVN');
  assert.equal(f.calls.length, 0);
  assert.equal(f.youTubeSongWithStream(song).id, song.id);
  assert.equal(f.youTubeSongWithStream(song).playbackDurationSeconds, 180);
  assert.equal(await f.resolveYouTubeStream(song, 'high', true), preferred);
  assert.equal(attempts, 1);
  const original = await f.resolveYouTubeStream(song, 'high', false);
  assert.notEqual(original.url, preferred.url);
  assert.equal(f.calls.length, 1);
});

test("failed optional decoder source is excluded for recovery; YouTube is tried once", async () => {
  let attempts = 0;
  const f = fixture({}, 'android', true, async (_, videoId) => {
    attempts++;
    return { videoId, url: 'https://aac.saavncdn.com/audio.mp4', expiresAt: 1300000,
      headers: {}, bitrate: 320000, codec: '', clientProfile: 'JIOSAAVN', resolutionId: 'jiosaavn:catalog' };
  });
  const song = f.normalizeYouTubeTrack(track);
  await f.resolveYouTubeStream(song, 'high', true);
  f.rejectYouTubeStream(song);
  await f.resolveYouTubeStream(song, 'high', true);
  assert.equal(attempts, 1);
  assert.equal(f.calls.length, 1);
  assert.equal(f.rejected.length, 0);
});

test("empty or failed optional lookup retains original YouTube resolution", async () => {
  for (const resolver of [async () => null, async () => { throw Error('unavailable'); }]) {
    const f = fixture({}, 'android', true, resolver);
    await f.resolveYouTubeStream(f.normalizeYouTubeTrack(track), 'high', true);
    assert.equal(f.calls.length, 1);
  }
});

for (const quality of ["medium", "high"]) {
  test(`${quality} compares a 131 kbps preferred match with the original when a better source is available`, async () => {
    const preferred = { videoId: track.videoId, url: "https://aac.saavncdn.com/audio.mp4", expiresAt: 1300000,
      headers: {}, bitrate: 131000, codec: "aac", clientProfile: "JIOSAAVN", resolutionId: "jiosaavn:catalog" };
    const original = { ...preferred, url: "https://media.example/track", bitrate: 256000, clientProfile: "WEB" };
    const resolver = { resolveBestJioSaavnStream: async () => ({ ...preferred }) };
    for (const bitrate of [256000, 163060, 128000]) {
      const f = fixture({ resolveStream: async () => ({ ...original, bitrate }) }, "android", true, resolver);
      const result = await f.resolveYouTubeStream(f.normalizeYouTubeTrack(track), quality, true);
      assert.equal(result.bitrate, Math.max(bitrate, 131000));
      assert.equal(result.clientProfile, bitrate > 131000 ? "WEB" : "JIOSAAVN");
    }
    const offlineOriginal = fixture({ resolveStream: async () => { throw new Error("Stream unavailable"); } }, "android", true, resolver);
    const fallback = await offlineOriginal.resolveYouTubeStream(offlineOriginal.normalizeYouTubeTrack(track), quality, true);
    assert.equal(fallback.clientProfile, "JIOSAAVN");
    assert.equal(fallback.bitrate, 131000);
  });
}

test("extractor aggregate errors retain timeout and network classification", () => {
  const f = fixture();
  assert.match(f.youTubePlaybackErrorMessage("YouTube audio unavailable. VISIONOS: timeout"), /timed out/);
  assert.match(f.youTubePlaybackErrorMessage("YouTube audio unavailable. VISIONOS: Network request failed"), /connect/);
  assert.match(f.youTubePlaybackErrorMessage("YouTube audio unavailable. VISIONOS: Audio HTTP 403"), /connect/);
  assert.match(f.youTubePlaybackErrorMessage("YouTube audio unavailable. SIGN_IN_REQUIRED: YouTube requires verification"), /requires verification/);
  assert.match(f.youTubePlaybackErrorMessage("YouTube audio unavailable. VISIONOS: interpreter error"), /Could not play/);
  assert.match(f.youTubePlaybackErrorMessage("Video unavailable: private video"), /unavailable/);
});

test("verification classification distinguishes provider rejection from transient connection failures", () => {
  const f = fixture();
  for (const error of [new Error("SIGN_IN_REQUIRED: Upstream verification required. Try again later."),
    "LOGIN_REQUIRED: Private video", "Sign in to confirm you’re not a bot", "sign_in_required: upstream verification"]) {
    assert.equal(f.isYouTubeVerificationError(error), true);
    assert.match(f.youTubePlaybackErrorMessage(error), /verification/);
  }
  for (const error of [new Error("Network request failed"), "Audio HTTP 403", "Audio stream expired", "Request timed out"])
    assert.equal(f.isYouTubeVerificationError(error), false);
});

test("playback diagnostics redact signed URLs and credentials", () => {
  const f = fixture();
  const details = f.youTubePlaybackErrorDetails("Audio HTTP 403 https://rr.googlevideo.com/audio?signature=secret token=secret cookie=secret");
  assert.match(details, /Audio HTTP 403/);
  assert.doesNotMatch(details, /secret|googlevideo/);
  assert.equal(f.youTubePlaybackErrorDetails("x".repeat(3000)).length, 2000);
});

test("network change discards signed streams so the next play resolves for the new connection", async () => {
  const f = fixture();
  const song = f.normalizeYouTubeTrack(track);
  const first = await f.resolveYouTubeStream(song, "high");
  assert.equal(await f.resolveYouTubeStream(song, "high"), first);
  f.clearYouTubeConnectionStreams();
  assert.equal(f.peekYouTubeStream(song), undefined);
  const fresh = await f.resolveYouTubeStream(song, "high");
  assert.notEqual(first.url, fresh.url);
  assert.equal(f.calls.length, 2);
});
function fixture(overrides = {}, platform = "android", installed = true, preferredStream = async () => null) {
  const calls = [], cancelled = [], rejected = [];
  let now = 1000000;
  const native = {
    search: async () => ({ songs: [track, track], playlists: [{ id: "PLabc", name: "Playlist", coverUrl: "art.jpg", songCount: 2, url: "https://music.youtube.com/playlist?list=PLabc", description: "Author" }] }),
    resolveStream: async (videoId) => { calls.push(videoId); return { videoId, url: `https://media.example/${calls.length}`, expiresAt: now + 300000,
      headers: { Referer: "https://www.youtube.com/" }, bitrate: 128000, mimeType: "audio/mp4", codec: "aac", resolutionId: `resolution-${calls.length}` }; },
    cancel: id => cancelled.push(id), rejectStream: id => rejected.push(id), ...overrides,
  };
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync("src/services/youtube/YouTubeMusic.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, setTimeout, clearTimeout, Date: { now: () => now },
    require: name => {
      if (name === "react-native") return { Platform: { OS: platform } };
      if (name === "./YouTubeArtists") return require("./helpers/youtube-artists-fixture.cjs");
      if (name === "./YouTubeArtwork") return require("./helpers/youtube-artwork-fixture.cjs");
      if (name === "../audio/audioTimeline") return require("./helpers/audio-timeline-fixture.cjs");
      if (name === "./SharedYouTubeTransport") return { sharedYouTubeTransport: native };
      if (name === "../audio/preferredJioSaavnStream") return typeof preferredStream === "function"
        ? { preferredJioSaavnStream: preferredStream } : preferredStream;
      throw new Error(name);
    } });
  return { ...module.exports, calls, cancelled, rejected, advance: ms => now += ms };
}
test("YouTube search keeps provider-qualified IDs and playlist results without a JioSaavn conversion", async () => {
  const f = fixture();
  const results = await f.searchYouTubeMusic("Same title", "all");
  assert.equal(results.songs.length, 1);
  assert.equal(results.songs[0].id, "youtube_abcdefghijk");
  assert.equal(results.songs[0].source, "youtube");
  assert.equal(results.songs[0].downloadUrl, undefined);
  assert.equal(results.playlists[0].id, "youtube_playlist_PLabc");
  assert.equal(results.albums.length, 0);
});

test("a search finishing after Home refresh cannot refill the cleared cache", async () => {
  let finish; let searches = 0;
  const fresh = {songs:[],playlists:[],artists:[]};
  const f = fixture({search: async () => { searches++; return searches === 1 ? new Promise(resolve => { finish=resolve; }) : fresh; }});
  const outgoing = f.searchYouTubeMusic('Artist','artists');
  await Promise.resolve();
  f.clearYouTubeSearchCache(); finish(fresh); await outgoing;
  await f.searchYouTubeMusic('Artist','artists');
  assert.equal(searches,2);
  await f.searchYouTubeMusic('Artist','artists');
  assert.equal(searches,2);
});

test("artist search and detail share YouTube identities and playable deferred streams on both platforms", async () => {
  const channel = "UC" + "a".repeat(22);
  for (const platform of ["android", "ios"]) {
    const f = fixture({ search: async () => ({ songs: [], playlists: [], artists: [
      { id: channel, name: "Artist", coverUrl: "https://lh3.googleusercontent.com/art=w120-h120" },
      { id: "12345", name: "Other catalog", coverUrl: "" },
    ] }), artist: async id => ({ id, name: "Artist", coverUrl: "", description: "Real biography",
      songs: [track], albums: [{ id: "MPREalbum", name: "Release", coverUrl: "", url: "https://music.youtube.com/browse/MPREalbum" }],
      artists: [{ id: channel, name: "Related", coverUrl: "" }], hasMoreSongs: true }),
      artistSongs: async () => ({ songs: [track], cursor: "server-page" }),
    }, platform);
    const result = await f.searchYouTubeMusic("Artist", "artists");
    assert.equal(result.artists.length, 1);
    assert.equal(result.artists[0].id, `youtube_artist_${channel}`);
    const detail = await f.loadYouTubeArtist(result.artists[0].id);
    assert.equal(detail.topSongs[0].source, "youtube");
    assert.equal(detail.topSongs[0].audioUrl, "");
    assert.equal(detail.topAlbums[0].id, "youtube_album_MPREalbum");
    assert.equal(detail.topAlbums[0].songCount, undefined);
    assert.equal(detail.topAlbums[0].year, undefined);
    assert.equal(detail.hasMoreSongs, true);
    assert.equal((await f.loadYouTubeArtistSongs(detail.id)).cursor, "server-page");
    await assert.rejects(f.loadYouTubeArtist("12345"), /Invalid artist/);
  }
});

test("iOS uses the same separate catalog, playlist IDs and stream descriptors", async () => {
  const f = fixture({}, "ios");
  assert.equal(f.youTubeAvailable(), true);
  const results = await f.searchYouTubeMusic("Same title", "all");
  assert.equal(results.songs[0].source, "youtube");
  assert.equal(results.playlists[0].id, "youtube_playlist_PLabc");
  const stream = await f.resolveYouTubeStream(results.songs[0]);
  assert.equal(stream.mimeType, "audio/mp4");
  assert.equal(stream.headers.Referer, "https://www.youtube.com/");
});

test("resolved YouTube audio duration replaces mismatched catalog duration", () => {
  const f = fixture();
  const song = { id: "youtube_abcdefghijk", source: "youtube", duration: 376 };
  const stream = { url: "https://media.example/audio", headers: {}, expiresAt: 1300000, durationSeconds: 188.125 };
  assert.equal(f.youTubeSongWithStream(song, stream).duration, 188.125);
  assert.equal(f.youTubeSongWithStream(song, { ...stream, durationSeconds: NaN }).duration, 376);
});

test("iOS without a custom extractor supports shared search; web is unsupported", async () => {
  const missing = fixture({}, "ios", false);
  assert.equal(missing.youTubeAvailable(), true);
  assert.equal((await missing.searchYouTubeMusic("song", "all")).songs[0].source, "youtube");
  assert.equal(fixture({}, "web").youTubeAvailable(), false);
});
test("home normalizes and deduplicates YouTube IDs without resolving audio", async () => {
  const f = fixture({ home: async () => ({ songs: [track, track], playlists: [
    { id: "PLabc", name: "Mix" }, { id: "PLabc", name: "Mix" },
  ] }) });
  const home = await f.loadYouTubeHome();
  assert.equal(home.songs.length, 1);
  assert.equal(home.songs[0].source, "youtube");
  assert.equal(home.playlists.length, 1);
  assert.equal(home.playlists[0].id, "youtube_playlist_PLabc");
  assert.equal(home.playlists[0].source, "youtube");
  assert.equal(f.calls.length, 0);
});
test("home metadata is reused across seed changes and explicit refresh clears it", async () => {
  let calls = 0;
  const f = fixture({ home: async () => { calls++; return { songs: [track], playlists: [] }; } });
  await f.loadYouTubeHome(); await f.loadYouTubeHome();
  assert.equal(calls, 1);
  f.clearYouTubeHomeCache(); await f.loadYouTubeHome();
  assert.equal(calls, 2);
});
test("mix previews are bounded, cached and release their continuation", async () => {
  let calls = 0; const discarded = [];
  const f = fixture({ playlist: async () => { calls++; return { songs: [track], cursor: "unused" }; },
    discardPlaylistCursor: cursor => discarded.push(cursor) });
  await f.previewYouTubePlaylist("youtube_playlist_mix"); await f.previewYouTubePlaylist("youtube_playlist_mix");
  assert.equal(calls, 1); assert.equal(discarded.join(","), "unused");
  f.clearYouTubeHomeCache(); await f.previewYouTubePlaylist("youtube_playlist_mix");
  assert.equal(calls, 2);
});
test("playlist exposes its first page while preserving complete-load semantics", async () => {
  let complete;
  const f = fixture({ playlist: async (_, cursor) => cursor ? new Promise(resolve => { complete = resolve; }) : {
    songs: [track], cursor: "next", name: "Mix", coverUrl: "art.jpg",
  } });
  const snapshots = [];
  const pending = f.loadYouTubePlaylist("youtube_playlist_mix", undefined, page => snapshots.push(page));
  await tick();
  assert.equal(snapshots.length, 1); assert.equal(snapshots[0].songs.length, 1);
  complete({ songs: [{ ...track, videoId: "lmnopqrstuv" }], cursor: "" });
  assert.equal((await pending).songs.length, 2);
});
test("stream requests coalesce and near-expiry audio is resolved again", async () => {
  const f = fixture(); const song = f.normalizeYouTubeTrack(track);
  const [a, b] = await Promise.all([f.resolveYouTubeStream(song), f.resolveYouTubeStream(song)]);
  assert.equal(a.url, b.url); assert.equal(f.calls.length, 1);
  f.advance(181000);
  const fresh = await f.resolveYouTubeStream(song);
  assert.notEqual(fresh.url, a.url); assert.equal(f.calls.length, 2);
});
test("a rejected stream is evicted and cannot become a cross-provider fallback", async () => {
  const f = fixture(); const song = f.normalizeYouTubeTrack(track);
  await f.resolveYouTubeStream(song); f.rejectYouTubeStream(song);
  assert.equal(f.peekYouTubeStream(song), undefined);
  assert.equal(f.rejected.length, 1);
  await f.resolveYouTubeStream(song); assert.equal(f.calls.length, 2);
  assert.equal(f.isYouTubeSong({ id: "saavn-song", source: "jiosaavn" }), false);
});
test("playlist continuation accumulates tracks and rejects incomplete pages", async () => {
  let count = 0;
  const f = fixture({ playlist: async () => ++count === 1 ? { name: "Mix", songs: [track], cursor: "page-2" } : { songs: [{ ...track, videoId: "lmnopqrstuv" }], cursor: "" } });
  const playlist = await f.loadYouTubePlaylist("youtube_playlist_PLabc");
  assert.equal(playlist.songs.length, 2); assert.equal(count, 2);
  const broken = fixture({ playlist: async () => { if (++count === 3) return { songs: [track], cursor: "next" }; throw new Error("page failed"); } });
  await assert.rejects(broken.loadYouTubePlaylist("youtube_playlist_PLabc"), /page failed/);
});
test("aborted searches cancel their transport request", async () => {
  const f = fixture({ search: () => new Promise(() => {}) });
  const controller = new AbortController();
  const search = f.searchYouTubeMusic("song", "songs", controller.signal);
  controller.abort(); await assert.rejects(search, /cancelled/); assert.equal(f.cancelled.length, 1);
});
test("player refreshes each YouTube selection and passes extraction headers to Audio", async () => {
  const selected = [];
  const f = playerFixture({ youtubeResolver: async song => { selected.push(song.id); return { url: "https://media.example/fresh", headers: { Referer: "music" }, expiresAt: Date.now() + 300000 }; } });
  const p = f.StandardAudioPlayer;
  await p.setQueue([{ id: "youtube_abcdefghijk", source: "youtube", youtubeVideoId: track.videoId, url: "https://media.example/expired" }]);
  assert.equal((await p.getActiveTrack()).url, "https://media.example/fresh");
  const audio = f.StandardAudioRenderer();
  assert.equal(audio.props.source.uri, "https://media.example/fresh");
  assert.equal(audio.props.source.headers.Referer, "music");
  assert.equal(selected.length, 1);
});

test("the iOS player resolves AAC audio and carries its HTTP headers to the renderer", async () => {
  const f = playerFixture({ platform: "ios", youtubeResolver: async () => ({
    url: "https://media.example/ios.m4a", headers: { Referer: "https://www.youtube.com/" }, expiresAt: Date.now() + 300000,
  }) });
  await f.StandardAudioPlayer.setupPlayer();
  await f.StandardAudioPlayer.setQueue([{ id: "youtube_abcdefghijk", source: "youtube", youtubeVideoId: track.videoId }]);
  const audio = f.StandardAudioRenderer();
  assert.equal(audio.props.source.uri, "https://media.example/ios.m4a");
  assert.equal(audio.props.source.headers.Referer, "https://www.youtube.com/");
});
test("a late YouTube resolution cannot replace a newly selected queue", async () => {
  let finish;
  const f = playerFixture({ youtubeResolver: () => new Promise(resolve => finish = resolve) });
  const p = f.StandardAudioPlayer;
  const old = p.setQueue([{ id: "youtube_abcdefghijk", source: "youtube", youtubeVideoId: track.videoId }]);
  await tick();
  await p.setQueue([{ id: "jiosaavn-song", url: "https://media.example/saavn.mp3" }]);
  finish({ url: "https://media.example/late", headers: {}, expiresAt: Date.now() + 300000 }); await old;
  assert.equal((await p.getActiveTrack()).id, "jiosaavn-song");
});

test("failed YouTube queue advances identify the requested song for recovery", async () => {
  const f = playerFixture({ youtubeResolver: async song => {
    if (song.id.endsWith("lmnopqrstuv")) throw new Error("temporary extraction failure");
    return { url: "https://media.example/audio", headers: {}, expiresAt: Date.now() + 300000 };
  } });
  const p = f.StandardAudioPlayer;
  await p.setQueue([
    { id: "youtube_abcdefghijk", source: "youtube", youtubeVideoId: "abcdefghijk" },
    { id: "youtube_lmnopqrstuv", source: "youtube", youtubeVideoId: "lmnopqrstuv" },
  ]);
  await assert.rejects(p.skipToNext(), /temporary extraction failure/);
  assert.equal((await p.getActiveTrack()).id, "youtube_lmnopqrstuv");
});

test("a local YouTube audio file does not require network extraction", async () => {
  const f = playerFixture();
  await f.StandardAudioPlayer.setQueue([{ id: "youtube_abcdefghijk", source: "youtube", url: "file:///music/song.m4a" }]);
  assert.equal((await f.StandardAudioPlayer.getActiveTrack()).url, "file:///music/song.m4a");
});

test("iPhone Expo Go can import player state without installing the custom JSI audio module", () => {
  const f = playerFixture({ platform: "ios", expoGo: true });
  assert.equal(typeof f.StandardAudioPlayer.getPlaybackState, "function");
});

test("changing YouTube quality resolves a new descriptor rather than reusing medium", async () => {
  const f = fixture(); const song = f.normalizeYouTubeTrack(track);
  const medium = await f.resolveYouTubeStream(song, "medium");
  const low = await f.resolveYouTubeStream(song, "low");
  assert.notEqual(medium.url, low.url);
  assert.equal(f.peekYouTubeStream(song).requestedQuality, "low");
});

test("quality invalidation does not blacklist a healthy YouTube client", async () => {
  const f = fixture(); const song = f.normalizeYouTubeTrack(track);
  await f.resolveYouTubeStream(song);
  f.invalidateYouTubeStream(song);
  assert.equal(f.peekYouTubeStream(song), undefined);
  assert.equal(f.rejected.length, 0);
  await f.resolveYouTubeStream(song, "high");
  assert.equal(f.calls.length, 2);
});

test("late older quality cannot overwrite the active YouTube descriptor", async () => {
  const completions = {};
  const f = fixture({ resolveStream: (videoId, quality) => new Promise(resolve => {
    completions[quality] = () => resolve({ videoId, url: `https://media.example/${quality}`,
      expiresAt: 2000000, headers: { profile: quality }, requestedQuality: quality });
  }) });
  const song = f.normalizeYouTubeTrack(track);
  const medium = f.resolveYouTubeStream(song, "medium");
  const high = f.resolveYouTubeStream(song, "high");
  completions.high(); await high;
  completions.medium(); await medium;
  assert.equal(f.peekYouTubeStream(song).requestedQuality, "high");
});

test("rejecting a pending YouTube descriptor prevents it from refilling the cache", async () => {
  let complete;
  const f = fixture({ resolveStream: videoId => new Promise(resolve => { complete = () => resolve({
    videoId, url: "https://media.example/old", expiresAt: 2000000, headers: {},
  }); }) });
  const song = f.normalizeYouTubeTrack(track);
  const pending = f.resolveYouTubeStream(song);
  f.rejectYouTubeStream(song); complete();
  await assert.rejects(pending, /superseded/);
  assert.equal(f.peekYouTubeStream(song), undefined);
});

test("repeated playlist continuation fails instead of looping", async () => {
  const f = fixture({ playlist: async () => ({ songs: [track], cursor: "repeated" }) });
  await assert.rejects(f.loadYouTubePlaylist("youtube_playlist_PLabc"), /repeated page/);
});

const { countryPreferencesStub } = require("./helpers/load-ts-module.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const song = (id, artist = "Artist", source = "youtube") => ({ id, artist, source, title: id });
const pl = (id, name = id) => ({ id, name, kind: "playlist", coverUrl: "", songCount: 10, description: "", url: "" });

function fixture(overrides = {}) {
  const calls = [];
  const account = { accountId: "guest", generation: 0 };
  const accountApi = {
    getAccountScope: () => ({ ...account }),
    isCurrentAccount: (scope) => scope.accountId === account.accountId && scope.generation === account.generation,
  };
  const api = {
    isYouTubeSong: (item) => item.source === "youtube" || item.id.startsWith("youtube_"),
    loadYouTubePlaylistCharts: async () => ({
      songs: [],
      playlists: [pl("youtube_playlist_one", "Trending"), pl("youtube_playlist_two", "Daily Top"), pl("youtube_playlist_three", "Top Hits")],
      sections: [{ id: "charts-0", title: "Charts", songs: [], playlists: [pl("youtube_playlist_one", "Trending"), pl("youtube_playlist_two", "Daily Top"), pl("youtube_playlist_three", "Top Hits")] }],
      artists: [],
    }),
    loadYouTubeOfficialGenrePlaylists: async () => [],
    loadYouTubeOfficialFeaturedPlaylists: async () => [],
    relatedYouTubeSongs: async (seed) => { calls.push(seed.id); return [song("youtube_radio", "Radio")]; },
    previewYouTubePlaylist: async (id) => { calls.push(id); return [song(`youtube_${id}`, id)]; },
    ...overrides,
  };
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync("src/services/youtube/YouTubeHomeRecommendations.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const policy = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync("src/services/youtube/YouTubeRecommendationPolicy.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { module: policy, exports: policy.exports });
  const deps = {
    "./YouTubeMusic": api,
    "@/lib/accountScope": accountApi,
    "./YouTubeRecommendationPolicy": policy.exports,
    "@/lib/countryPreferences": {
      ...countryPreferencesStub,
      getActiveContentCountry: () => "IN",
      getCountryDisplayName: (code) => (code === "IN" ? "India" : code || "United States"),
      normalizeIsoCountryCode: (code) => (typeof code === "string" && /^[A-Z]{2}$/i.test(code.trim()) ? code.trim().toUpperCase() : null),
      FALLBACK_CONTENT_COUNTRY: "US",
    },
  };
  vm.runInNewContext(code, { module, exports: module.exports, require: (name) => { if (!(name in deps)) throw Error(name); return deps[name]; } });
  return { ...module.exports, calls, account };
}

test("discovery deduplicates, excludes recent seeds/JioSaavn, and spreads artists", () => {
  const f = fixture();
  const candidates = [
    song("youtube_seed"), song("jio", "Jio", "jiosaavn"),
    song("youtube_1", "A"), song("youtube_2", "A"), song("youtube_3", "A"),
    song("youtube_1", "A"), song("youtube_4", "B"),
  ];
  assert.equal(
    f.rankYouTubeRecommendations(candidates, [song("youtube_seed")], 3).map((item) => item.id).join(","),
    "youtube_1,youtube_2,youtube_4"
  );
});

test("home retains up to 24 provider sections in order", async () => {
  const sections = Array.from({ length: 26 }, (_, index) => ({
    id: `shelf-${index}`,
    title: `Collection ${index}`,
    songs: [],
    playlists: [pl(`p_${index}`)],
  }));
  const f = fixture({
    loadYouTubePlaylistCharts: async () => ({
      songs: [],
      playlists: sections.flatMap((section) => section.playlists),
      sections,
      artists: [],
    }),
  });
  const feed = await f.getYouTubeHomeRecommendations([], new AbortController().signal);
  assert.equal(feed.sections.length, 24);
  assert.ok(feed.sections.some((section) => section.title.includes("Collection 0")));
});

test("guest home previews top two prioritized chart playlists without using radio or Jio seeds", async () => {
  const f = fixture();
  const feed = await f.getYouTubeHomeRecommendations([song("jio", "Jio", "jiosaavn")], new AbortController().signal);
  assert.equal(f.calls.length, 2);
  assert.ok(f.calls.includes("youtube_playlist_one"));
  assert.ok(f.calls.includes("youtube_playlist_three") || f.calls.includes("youtube_playlist_two"));
  assert.equal(feed.songs.length, 2);
  assert.equal(feed.personalized, false);
});

test("recent radio seeds are bounded and artist-diverse while chart songs remain prioritized", async () => {
  const f = fixture();
  const feed = await f.getYouTubeHomeRecommendations(
    [song("jio", "Jio", "jiosaavn"), song("youtube_a", "A"), song("youtube_b", "A"), song("youtube_c", "B"), song("youtube_d", "C"), song("youtube_e", "D"), song("youtube_f", "E")],
    new AbortController().signal
  );
  assert.ok(f.calls.includes("youtube_a"));
  assert.ok(f.calls.includes("youtube_c"));
  assert.ok(f.calls.includes("youtube_d"));
  assert.ok(f.calls.includes("youtube_e"));
  assert.ok(!f.calls.includes("youtube_b"));
  assert.ok(!f.calls.includes("jio"));
  assert.equal(feed.sections[0].id, "youtube-for-you");
  assert.equal(feed.personalized, true);
});

test("empty charts throw a retryable error", async () => {
  const f = fixture({
    loadYouTubePlaylistCharts: async () => ({ songs: [], playlists: [], sections: [], artists: [] }),
  });
  await assert.rejects(f.getYouTubeHomeRecommendations([], new AbortController().signal), /No charts available/);
});

test("cancelled feed cannot publish results", async () => {
  const controller = new AbortController();
  const f = fixture({
    loadYouTubePlaylistCharts: async () => {
      controller.abort();
      return { songs: [], playlists: [pl("p1")], sections: [{ id: "s1", title: "Charts", songs: [], playlists: [pl("p1")] }], artists: [] };
    },
  });
  await assert.rejects(f.getYouTubeHomeRecommendations([], controller.signal), /cancelled/);
});

test("home recommendations scope chart shelf titles with the selected country", async () => {
  const shelf = { id: "youtube-shelf-0", title: "Top Music Videos", songs: [], playlists: [pl("p1", "Top 100 India")] };
  const f = fixture({
    loadYouTubePlaylistCharts: async () => ({ songs: [], playlists: shelf.playlists, sections: [shelf], artists: [] }),
  });
  const feed = await f.getYouTubeHomeRecommendations([], new AbortController().signal, undefined, "IN");
  assert.ok(feed.sections.some((section) => section.title === "Top Music Videos · India"));
});

test("home publishes chart catalog before pending radio work finishes", async () => {
  let finishRadio;
  const partials = [];
  const shelf = { id: "shelf", title: "Playlists", songs: [], playlists: [pl("youtube_playlist_one", "Trending")] };
  const f = fixture({
    loadYouTubePlaylistCharts: async () => ({ songs: [], playlists: shelf.playlists, sections: [shelf], artists: [] }),
    relatedYouTubeSongs: () => new Promise((resolve) => { finishRadio = resolve; }),
  });
  const pending = f.getYouTubeHomeRecommendations([song("youtube_seed")], new AbortController().signal, (feed) => partials.push(feed));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(partials.length, 1);
  assert.ok(partials[0].sections.some((section) => section.title.startsWith("Playlists")));
  finishRadio([song("youtube_radio")]);
  await pending;
});

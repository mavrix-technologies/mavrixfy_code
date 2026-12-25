const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
function load(filename, dependencies = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, require(name) {
    if (!(name in dependencies)) throw new Error(`Unexpected runtime dependency ${name}`);
    return dependencies[name];
  } });
  return module.exports;
}
const { buildHomeSections } = load("src/features/home/hooks/buildHomeSections.ts", { "@/lib/musicLanguages": load("src/lib/musicLanguages.ts") });
const { youtubePlaylistPublisher } = load("src/services/youtube/YouTubePlaylistIdentity.ts");
const songs = (prefix, count) => Array.from({ length: count }, (_, i) => ({ id: `${prefix}-${i}` }));
const shelves = Array.from({ length: 4 }, (_, i) => ({ id: `youtube-${i}`, title: `Chart Playlists ${i}`, songs: [], playlists: [{ id: `pl-${i}`, kind: "playlist" }] }));
const jio = [{ id: "quick", type: "quick-picks" }, ...Array.from({ length: 8 }, (_, i) => ({ id: `jio-${i}`, type: "category" }))];

test("All home leads with Quick Picks and renders chart playlists with ad slots", () => {
  const rows = buildHomeSections("All", true, shelves, jio);
  assert.equal(rows.map(row => row.id).join(","), "youtube-quick-picks,playlists-youtube-0,playlists-youtube-1,home-ad-native,playlists-youtube-2,playlists-youtube-3,home-ad-banner,youtube-status");
  assert.equal(rows.filter(row => row.type === "category").length, 0);
  assert.equal(rows.filter(row => row.type === "youtube-section").length, 4);
  assert.deepEqual(rows[1].section.playlists, shelves[0].playlists);
});
test("YouTube-only home cannot substitute JioSaavn content for an empty YouTube feed", () => {
  assert.equal(buildHomeSections("All", true, [], []).map(row => row.id).join(","), "youtube-quick-picks,youtube-status");
  assert.equal(buildHomeSections("Recently Played", true, shelves, jio), jio);
  assert.equal(buildHomeSections("All", false, shelves, jio), jio);
});
test("official playlist publisher requires trusted channel identity, never a title or display name", () => {
  assert.equal(youtubePlaylistPublisher({ ownerName: "YouTube Music" }).verified, false);
  assert.equal(youtubePlaylistPublisher({ ownerName: "YouTube Music", ownerChannelId: "UCspoof" }).verified, false);
  const trusted = youtubePlaylistPublisher({ ownerChannelId: "UC-9-kyTW8ZkZNDHQJ6FgpwQ", ownerName: "Renamed" });
  assert.equal(trusted.verified, true);
  assert.equal(trusted.label, "Verified publisher");
  assert.equal(youtubePlaylistPublisher({}).label, "Playlist");
});

const { homeDisplayText } = load("src/features/home/components/homeDisplayText.ts");
test("home display copy removes provider names while retaining usable neutral labels", () => {
  assert.equal(homeDisplayText("YouTube Music · Discover"), "Discover");
  assert.equal(homeDisplayText("JioSaavn · Trending Now"), "Trending Now");
  assert.equal(homeDisplayText("By YouTube Music", "Playlist"), "Playlist");
  assert.equal(homeDisplayText("Discover on YouTube Music"), "Discover");
  assert.equal(homeDisplayText("Come On"), "Come On");
});

test("new releases combine release shelves or fall back to trending song shelves", () => {
  const release = { id: "new-songs", title: "New Songs", category: "new-releases", songs: songs("rel", 3), playlists: [] };
  const trending = { id: "trends", title: "Trending", category: "trending", songs: songs("trend", 4), playlists: [] };
  assert.deepEqual(buildHomeSections("New Releases", true, [release, trending], jio).map(r => r.id), ["new-songs"]);
  assert.deepEqual(buildHomeSections("New Releases", true, [trending], jio).map(r => r.id), ["trends"]);
  assert.equal(buildHomeSections("New Releases", true, [], jio)[0].type, "releases-status");
});

test("menu filters real content types without adding substitute provider rows", () => {
  const song = { id: "youtube_song" }, album = { id: "youtube_album_a", kind: "album" }, playlist = { id: "youtube_playlist_p", kind: "playlist" };
  const home = [
    { id: "song-shelf", title: "Hits", songs: [song], playlists: [], category: "discover" },
    { id: "album-shelf", title: "Albums", songs: [], playlists: [album], category: "new-releases" },
    { id: "pl-shelf", title: "Playlists", songs: [], playlists: [playlist], category: "discover" },
  ];
  const songRows = buildHomeSections("Songs", true, home, jio).filter(r => r.type === "youtube-section");
  assert.equal(songRows.length, 1);
  assert.equal(songRows[0].section.songs.length, 1);
  const albumRows = buildHomeSections("Albums", true, home, jio).filter(r => r.type === "youtube-section");
  assert.equal(albumRows.length, 1);
  assert.equal(albumRows[0].section.playlists[0], album);
  const plRows = buildHomeSections("Playlists", true, home, jio).filter(r => r.type === "youtube-section");
  assert.equal(plRows.length, 1);
  assert.equal(plRows[0].section.playlists[0], playlist);
});

test("playlist suggestions sit on Home All without repeating playlist IDs", () => {
  const playlist = { id: "local", kind: "playlist" };
  const suggestions = [
    { id: "country", title: "Local picks", songs: [], playlists: [playlist] },
    { id: "duplicate", title: "Playlist picks", songs: [], playlists: [playlist] },
  ];
  const sections = buildHomeSections("All", true, [], [], [], undefined, suggestions);
  assert.equal(sections.filter(s => s.type === "youtube-section").length, 1);
  assert.deepEqual(Array.from(sections[1].section.playlists), [playlist]);
});

test("Trending skips personal for-you shelf and surfaces chart rows", () => {
  const global = { id: "global-chart", title: "Top Songs", category: "trending", songs: [{ id: "global" }], playlists: [] };
  const forYou = { id: "youtube-for-you", title: "For You", category: "discover", songs: [{ id: "fy" }], playlists: [] };
  assert.deepEqual(Array.from(buildHomeSections("Trending", true, [forYou, global], jio), row => row.id), ["global-chart"]);
  assert.equal(buildHomeSections("Trending", true, [forYou], jio)[0].type, "trending-status");
});

test("catalog section cleanup preserves active All, Recent and New Releases content and loading states", () => {
  const { useHomeSectionData } = load("src/features/home/hooks/useHomeSectionData.ts", { react: { useMemo: fn => fn() }, "@/lib/providerFilter": { isSongProviderAllowed: () => true, isPlaylistProviderAllowed: () => true } });
  const input = { selectedCategory: "All", categories: [{ id: "trending" }, { id: "new-releases" }, { id: "editorial" }],
    quickPickSongs: [{ id: "song" }], recentlyPlayed: [{ id: "recent" }], featuredArtists: [{ id: "artist" }],
    publicPlaylists: [{ id: "community" }], loadingMainContent: false };
  assert.equal(useHomeSectionData(input).map(row => row.id).join(","),
    "quick-picks,recently-played,artists,cat-trending,cat-new-releases,cat-editorial,public-playlists");
  assert.equal(useHomeSectionData(input).filter(row => row.showAd).length, 1);
  assert.equal(useHomeSectionData({ ...input, selectedCategory: "Recently Played" }).map(row => row.id).join(","), "recently-played,artists");
  assert.equal(useHomeSectionData({ ...input, selectedCategory: "New Releases" }).map(row => row.id).join(","), "cat-new-releases,quick-picks,public-playlists");
  for (const selectedCategory of ["All", "Songs", "Playlists", "Albums"]) {
    const rows = useHomeSectionData({ ...input, selectedCategory, categories: [], quickPickSongs: [], featuredArtists: [], publicPlaylists: [], loadingMainContent: true });
    assert.equal(rows.map(row => row.id).join(","), "loading-quick,recently-played,loading-main");
  }
});

test("featured artist profiles remain on native Home when legacy catalog shelves are disabled", () => {
  const { useHomeSectionData } = load("src/features/home/hooks/useHomeSectionData.ts", { react: { useMemo: fn => fn() } });
  const input = { selectedCategory: 'All', categories: [{id:'spotify',results:[]},{id:'trending',results:[]}],
    quickPickSongs: [], recentlyPlayed: [{id:'recent'}], featuredArtists: [{id:'youtube_artist_artist'}],
    publicPlaylists: [], loadingMainContent:false, includeCatalog:false };
  const catalog = useHomeSectionData(input);
  const result = buildHomeSections('All',true,[],catalog);
  assert.equal(result.filter(row => row.type === 'artists').length, 1);
  assert.equal(result.some(row => row.type === 'category' && row.category.id === 'trending'), false);
  assert.equal(result.some(row => row.type === 'recently-played'), true);
  assert.equal(buildHomeSections('Recently Played',true,[],useHomeSectionData({...input,selectedCategory:'Recently Played'}))
    .some(row => row.type === 'artists'), true);
  for (const category of ['Songs','Albums','Playlists','New Releases','Spotify']) {
    const rows = buildHomeSections(category,true,[],useHomeSectionData({...input,selectedCategory:category}));
    assert.equal(rows.some(row => row.type === 'artists'), false, category);
  }
});

test("partial Spotify shelves never duplicate a row or its FlatList key", () => {
  for (const ids of [['spotify-mixes'],['spotify-moods'],['spotify-mixes','spotify-moods'],['spotify','spotify-mixes','spotify-moods']]) {
    const categories = ids.map(id => ({id:'cat-'+id,type:'category',category:{id,results:[]}}));
    const rows = buildHomeSections('Spotify',true,[],categories);
    const keys = Array.from(rows, row => row.id);
    assert.equal(new Set(keys).size, keys.length);
    assert.deepEqual(Array.from(rows.filter(row => row.type === 'category'), row => row.category.id).sort(), ids.slice().sort());
  }
});

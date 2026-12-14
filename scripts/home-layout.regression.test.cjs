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
const shelves = Array.from({ length: 6 }, (_, i) => ({ id: `youtube-${i}`, title: `Hindi Shelf ${i}`, songs: songs(`song-${i}`, 7), playlists: [] }));
const jio = [{ id: "quick", type: "quick-picks" }, ...Array.from({ length: 8 }, (_, i) => ({ id: `jio-${i}`, type: "category" }))];

test("All home leads with Quick Picks and preserves provider shelf order", () => {
  const rows = buildHomeSections("All", true, shelves, jio);
  assert.equal(rows.map(row => row.id).join(","), "youtube-quick-picks,releases-status,youtube-0,youtube-1,youtube-2,youtube-3,youtube-4,youtube-5,youtube-status,playlist-region");
  assert.equal(rows.filter(row => row.type === "category").length, 0);
  assert.equal(rows.filter(row => row.type === "youtube-section").length, 6);
  assert.equal(rows[2].section.songs, shelves[0].songs);
});
test("YouTube-only home cannot substitute JioSaavn content for an empty YouTube feed", () => {
  assert.equal(buildHomeSections("All", true, [], []).map(row => row.id).join(","), "youtube-quick-picks,releases-status,youtube-status,playlist-region");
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

test("new releases combine into one section while existing home content stays intact", () => {
  const album = { id: "youtube_album_MPREmovie", name: "Film album", kind: "album" };
  const song = { id: "youtube_song" };
  const explore = [{ id: "new-albums", title: "Albums", category: "new-releases", songs: [], playlists: [album] },
    { id: "new-songs", title: "Videos", category: "new-releases", songs: [song, song], playlists: [album] },
    { id: "trends", title: "Trending", category: "trending", songs: songs("trend", 10), playlists: [] }];
  const home = buildHomeSections("All", true, shelves, jio, explore);
  assert.equal(home[1].id, "youtube-new-releases");
  assert.equal(home[1].section.title, "New Releases");
  assert.equal(home[1].section.songs.length, 1);
  assert.equal(home[1].section.playlists.length, 1);
  assert.equal(home[0].id, "youtube-quick-picks");
  assert.equal(home.some(row => row.id === "trends"), true);
});

test("Explore shelves complement Home shelves and personal recommendations", () => {
  const regional = { id: "youtube-regional-hindi", title: "Hindi Hits", category: "discover", songs: [], playlists: [{ id: "hindi" }] };
  const personal = { ...shelves[0], id: "youtube-for-you" };
  const home = buildHomeSections("All", true, [...shelves, personal], jio, [regional]);
  assert.equal(home.at(-1).id, `playlists-${regional.id}`);
  assert.equal(home.some(row => row.id === personal.id), true);
  assert.equal(home.some(row => row.id === "youtube-0"), true);
  assert.equal(home[0].id, "youtube-quick-picks");
});

test("menu filters real content types without adding substitute provider rows", () => {
  const song = { id: "youtube_song" }, album = { id: "youtube_album_a", kind: "album" }, playlist = { id: "youtube_playlist_p", kind: "playlist" };
  const explore = [{ id: "youtube-regional-hindi", title: "Hindi Hits", songs: [song], playlists: [album, playlist], category: "discover" },
    { id: "new", title: "New Releases", category: "new-releases", songs: [], playlists: [playlist] }];
  for (const category of ["Songs", "Playlists", "Albums"]) {
    const result = buildHomeSections(category, true, [], jio, explore);
    const rows = result.filter(row => row.type === "youtube-section");
    assert.equal(rows.length, 1);
    assert.equal(result.some(row => row.type === "category"), false);
    assert.equal(rows[0].section.songs.length, category === "Songs" ? 1 : 0);
    assert.equal(rows[0].section.playlists.length, category === "Songs" ? 0 : 1);
    if (category !== "Songs") assert.equal(rows[0].section.playlists[0], category === "Albums" ? album : playlist);
  }
  const releases = buildHomeSections("New Releases", true, [], jio, explore);
  assert.equal(releases.length, 1);
  assert.equal(releases[0].type, "releases-status");
});

test("short music and playlist shelves consolidate into full rows while Hindi releases lead New Releases", () => {
  const releases = { id: "hindi-new", title: "New Music Hindi", category: "new-releases", songs: songs("fresh", 10), playlists: [] };
  const home = [{ id: "small-1", title: "Small", songs: songs("one", 2), playlists: songs("playlist-one", 3) },
    { id: "small-2", title: "Small", songs: songs("two", 5), playlists: songs("playlist-two", 4) }];
  const albums = { id: "new-albums", title: "New albums", category: "new-releases", songs: [],
    playlists: songs("album", 9).map(item => ({ ...item, kind: "album" })) };
  const all = buildHomeSections("All", true, home, [], [albums], undefined, undefined, [releases]);
  const music = all.find(row => row.id === "youtube-more-discover").section;
  const playlists = all.at(-1).section;
  assert.equal(music.songs.length, 7);
  assert.equal(playlists.playlists.length, 7);
  assert.equal(playlists.songs.length, 0);
  const editorial = buildHomeSections("New Releases", true, home, [], [albums], undefined, undefined, [releases]);
  assert.deepEqual(Array.from(editorial, row => row.id), ["hindi-new", "youtube-new-releases"]);
});

test("country-specific playlist suggestions sit at the bottom, contain only playlists, and do not repeat IDs", () => {
  const album = { id: "album", kind: "album" };
  const playlist = { id: "local", kind: "playlist" };
  const home = [{ id: "mixed", title: "Mix", songs: [{ id: "song" }], playlists: [album, { id: "fallback" }] }];
  const regional = [{ id: "country", title: "Local picks", songs: [{ id: "skip" }], playlists: [album, playlist] },
    { id: "duplicate", title: "Playlist picks", songs: [], playlists: [playlist] }];
  const sections = buildHomeSections("All", true, home, [], [], ["hindi"], regional);
  assert.equal(sections.at(-2).type, "playlist-region");
  assert.equal(sections.at(-1).id, "playlists-country");
  assert.deepEqual(Array.from(sections.at(-1).section.playlists), [playlist]);
  assert.equal(sections.at(-1).section.songs.length, 0);
  assert.deepEqual(Array.from(sections.find(row => row.id === "mixed").section.playlists), [album]);
  const fallback = buildHomeSections("Playlists", true, home, [], [], undefined, []);
  assert.equal(fallback[0].hasPlaylists, true);
  assert.equal(fallback[1].section.playlists[0].id, "fallback");
});

test("an empty regional result keeps Home playlists visible without needing location permission", () => {
  const playlists = songs("playlist", 8).map(item => ({ ...item, kind: "playlist" }));
  const home = [{ id: "device-fallback", title: "Tamil playlists", songs: songs("track", 2), playlists }];
  const result = buildHomeSections("All", true, home, [], [], ["hindi"], []);
  assert.equal(result.find(row => row.type === "playlist-region").hasPlaylists, true);
  assert.deepEqual(Array.from(result.at(-1).section.playlists), playlists);
  assert.equal(result.at(-1).section.songs.length, 0);
  assert.equal(buildHomeSections("Playlists", true, [], [])[0].hasPlaylists, false);
});

test("Trending prefers regional charts and keeps release and discovery rows separate", () => {
  const global = { id: "global-chart", title: "Top Songs", category: "trending", songs: [{ id: "global" }], playlists: [] };
  const regional = { ...global, id: "youtube-regional-hindi-chart", songs: [{ id: "regional" }] };
  const release = { ...regional, id: "regional-release", category: "new-releases" };
  const discover = { ...regional, id: "regional-discover", category: "discover" };
  assert.deepEqual(Array.from(buildHomeSections("Trending", true, [global], jio, [regional, release, discover]), row => row.id), [regional.id]);
  assert.equal(buildHomeSections("Trending", true, [global], jio, [discover])[0].id, global.id);
  assert.equal(buildHomeSections("Trending", true, [], jio, [release, discover])[0].type, "trending-status");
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

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function options({ online = true, hydrated = true, seeds } = {}) {
  const queries = [];
  let stateIndex = 0;
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync("src/features/home/hooks/useYouTubeHomeFeed.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, require(name) {
    if (name === "react") return {
      useState: (initial) => {
        const idx = stateIndex++;
        if (idx === 0) return [seeds ? { account: "account-a", seeds } : undefined, () => {}];
        if (idx === 1) return [hydrated ? { account: "account-a", country: "US", generation: 5 } : undefined, () => {}];
        return [typeof initial === "function" ? initial() : initial, () => {}];
      },
      useCallback: fn => fn,
      useEffect() {},
    };
    if (name === "expo-router") return { useFocusEffect(fn) { queries.onFocus = fn; } };
    if (name === "@tanstack/react-query") return { useQuery: config => { queries.push(config); return {}; }, useQueryClient: () => ({}) };
    if (name === "react-native") return { AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) } };
    if (name.endsWith("AuthContext")) return { useAuth: () => ({ user: { id: "account-a" } }) };
    if (name.endsWith("NetworkContext")) return { useNetwork: () => ({ isOnline: online }) };
    if (name.endsWith("accountScope")) return { getAccountScope: () => ({ generation: 5 }), isCurrentAccount: () => true };
    if (name.endsWith("YouTubeMusic")) return { clearYouTubeHomeCache: () => {}, youTubeAvailable: () => true, isYouTubeSong: () => true };
    if (name.endsWith("YouTubeHomeRecommendations")) return { getYouTubeHomeRecommendations: async seeds => seeds };
    if (name.endsWith("countryPreferences")) return require("./helpers/load-ts-module.cjs").countryPreferencesStub;
    if (name.endsWith("storage")) return { getRecentlyPlayed: async () => [], subscribeHistoryClear: () => () => {} };
    if (name.endsWith("homeFeedCache")) return { readHomeFeedCache: async () => null, recommendationsCacheKey: (a, c) => `${a}:${c}`, writeHomeFeedCache: async () => {} };
    throw new Error(name);
  } });
  module.exports.useYouTubeHomeFeed();
  return queries;
}

test("home feed waits for seeds, disk hydration, and online status", () => {
  const [ready] = options({ hydrated: true, online: true, seeds: [] });
  assert.equal(ready.enabled, true);
  for (const config of [{ hydrated: false, seeds: [] }, { online: false, seeds: [] }, { hydrated: true, seeds: undefined }]) {
    const [home] = options(config);
    assert.equal(home.enabled, false);
  }
});

test("returning focus reads recent history without asking QueryClient to reload shelves", async () => {
  const queries = options({ seeds: [] });
  for (let i = 0; i < 3; i++) {
    const cleanup = queries.onFocus();
    await Promise.resolve();
    cleanup();
  }
});

test("history changes keep one query identity and explicit refresh uses the latest seeds", async () => {
  const [first] = options({ seeds: [{ id: "youtube_a" }] });
  const [next] = options({ seeds: [{ id: "youtube_b" }] });
  assert.deepEqual(Array.from(first.queryKey), Array.from(next.queryKey));
  assert.equal(next.enabled, true);
  assert.equal((await next.queryFn({ signal: new AbortController().signal }))[0].id, "youtube_b");
  assert.equal(next.refetchOnMount, false);
  assert.equal(next.refetchOnWindowFocus, false);
  assert.equal(next.refetchOnReconnect, false);
});

test("history changes retain visible rows only within the same account, country, and generation", () => {
  const [home] = options();
  const previous = { sections: [{ id: "cached-row" }] };
  assert.equal(home.placeholderData(previous, { queryKey: ["youtube-home", "account-a", "US", 5] }), previous);
  assert.equal(home.placeholderData(previous, { queryKey: ["youtube-home", "account-b", "US", 5] }), undefined);
  assert.equal(home.placeholderData(previous, { queryKey: ["youtube-home", "account-a", "IN", 5] }), undefined);
  assert.equal(home.placeholderData(previous, { queryKey: ["youtube-home", "account-a", "US", 4] }), undefined);
});

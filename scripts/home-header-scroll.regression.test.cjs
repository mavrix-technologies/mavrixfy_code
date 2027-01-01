const withAppearanceMocks = require("./appearance-test-mocks.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function loadTs(filename, dependencies = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    require: withAppearanceMocks(function (name) {
      if (!(name in dependencies)) throw new Error(`Unexpected runtime import: ${name}`);
      return dependencies[name];
    }),
  });
  return module.exports;
}

function loadHeader() {
  const jsx = (type, props) => ({ type, props });
  const react = { memo: fn => fn, useCallback: fn => fn, useMemo: fn => fn(), useRef: initial => ({ current: initial }), useEffect: fn => fn() };
  const imports = {
    react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { Platform: { OS: "ios" }, View: "View", FlatList: "FlatList", Pressable: "Pressable", StyleSheet: { create: value => value } },
    "react-native-reanimated": {
      __esModule: true,
      default: { View: "AnimatedView" },
      useAnimatedStyle: fn => fn(),
      useDerivedValue: fn => ({ value: fn() }),
    },
    "@/components/LiquidGlassView": { LiquidGlassView: "LiquidGlassView" },
    "@/constants/colors": require("../src/constants/colors.ts"),
    "@/lib/colorMath": require("../src/lib/colorMath.ts"),
    "@/contexts/AuthContext": { useAuth: () => ({ user: null, isAuthenticated: false }) },
    "@/lib/colorExtractor": { colorWithAlpha: value => value },
    "@/services/festivalPresets": require("../src/services/festivalPresets.ts"),
    "@/lib/haptics": {},
    "expo-haptics": {},
    "expo-linear-gradient": { LinearGradient: "Gradient" },
    "expo-router": { useRouter: () => ({ push() { } }) },
    "../constants/homeNavConstants": { MAVRIXFY_MUSIC_CATEGORIES: [{ id: "All", label: "All" }], UNIFIED_HEADER_MENU_HEIGHT: 50, UNIFIED_HEADER_TOP_BAR_HEIGHT: 48 },
    "./CategoryTabItem": { CategoryTabItem: "CategoryTabItem", HomeAiMenuPill: "HomeAiMenuPill" },
    "./FestivalDecorationOverlay": { FestivalDecorationOverlay: "FestivalDecorationOverlay" },
    "./HomeTopBarRow": { HomeTopBarRow: "HomeTopBarRow" },
  };
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync("src/features/home/components/HomeUnifiedTopHeader.tsx", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(code, {
    module, exports: module.exports,
    require: withAppearanceMocks(function (name) {
      if (!(name in imports)) throw new Error(`Unexpected header import: ${name}`);
      return imports[name];
    }),
  });
  return module.exports.HomeUnifiedTopHeader;
}

function children(tree) {
  return [tree?.props?.children].flat().filter(child => child && typeof child === "object");
}

function find(tree, type) {
  if (!tree || typeof tree !== "object") return undefined;
  if (tree.type === type && !(type === "Feed" && tree.props?.testID === "home-category-pager")) return tree;
  if (typeof tree.type === "function" && tree.type !== Header) {
    return find(tree.type(tree.props), type);
  }
  if (tree.props?.testID === "home-category-pager" && typeof tree.props.renderItem === "function") {
    const pages = Array.isArray(tree.props.data) ? tree.props.data : [];
    for (let i = 0; i < pages.length; i += 1) {
      if (!pages[i]?.mounted) continue;
      const pageTree = tree.props.renderItem({ item: pages[i], index: i });
      const foundInPage = find(pageTree, type);
      if (foundInPage) return foundInPage;
    }
  }
  return children(tree).map(child => find(child, type)).find(Boolean);
}

function findByTestId(tree, testID) {
  if (!tree || typeof tree !== "object") return undefined;
  if (tree.props?.testID === testID) return tree;
  if (typeof tree.type === "function" && tree.type !== Header) {
    return findByTestId(tree.type(tree.props), testID);
  }
  return children(tree).map(child => findByTestId(child, testID)).find(Boolean);
}

const Header = loadHeader();
function render(y, noticeHeight = 72, topInset = 47) {
  return Header({
    topInset, scrollY: { value: y }, selectedCategory: "All", onSelectCategory() { },
    announcement: noticeHeight ? { type: "Notice", props: {} } : undefined, announcementHeight: noticeHeight
  });
}

test("hideTopBar pins the category rail directly under SharedTabHeader and collapses only the notice", () => {
  for (const [y, expectedHeight, expectedTranslation] of [
    [0, 122, 0], [36, 86, -36], [72, 50, -72], [200, 50, -72],
  ]) {
    const tree = Header({
      topInset: 47, scrollY: { value: y }, selectedCategory: "All", onSelectCategory() { },
      announcement: { type: "Notice", props: {} }, announcementHeight: 72, hideTopBar: true,
    });
    assert.equal(tree.props.style[1].top, 95);
    assert.equal(tree.props.style[1].height, expectedHeight);
    const moving = children(tree).find(child => child.props.style?.transform);
    assert.equal(moving.props.style.transform[0].translateY, expectedTranslation || -0);
    assert.equal(find(tree, "HomeTopBarRow"), undefined);
  }
});

test("notice scrolls away, MAVRIXFY top row collapses, and pill menus dock safely below the status bar", () => {
  // Single compact stack: 48px branding row + 50px pill menu row = 98px total header.
  for (const [y, expectedHeight, expectedTranslation] of [
    [0, 217, 0], [36, 181, -36], [72, 145, -72], [96, 121, -96],
    [120, 97, -120], [900, 97, -120], [36, 181, -36], [0, 217, 0], [-40, 217, 0],
  ]) {
    const tree = render(y);
    assert.equal(tree.props.style[1].height, expectedHeight, `header bounds at scroll ${y}`);
    const moving = children(tree).find(child => child.props.style?.transform);
    assert.equal(moving.props.style.transform[0].translateY, expectedTranslation || -0);
    const menuTop = 47 + 72 + 48 + expectedTranslation;
    assert.ok(menuTop >= 47, "pill menus must never move behind the status bar");
    assert.equal(expectedHeight - menuTop, 50, "pill menu rail retains its full 50px touch area");
  }
});

test("branding collapses after notice, Ask AI sits first in the menu rail, and the active pill uses green fill", () => {
  const before = render(36);
  assert.equal(find(before, "HomeTopBarRow").props.topBarAnimatedStyle.opacity, 1);
  const after = render(96);
  assert.ok(find(after, "HomeTopBarRow").props.topBarAnimatedStyle.opacity < 1);
  assert.equal(find(before, "FlatList").props.ListHeaderComponent.type, "HomeAiMenuPill");

  const jsx = (type, props) => ({ type, props });
  const pillMod = loadTs("src/features/home/components/CategoryTabItem.tsx", {
    react: { __esModule: true, default: { memo: fn => fn }, memo: fn => fn, useCallback: fn => fn, useEffect: () => { } },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { Pressable: "Pressable", StyleSheet: { create: v => v, hairlineWidth: 0.5, absoluteFill: {} }, Text: "Text", View: "View" },
    "expo-linear-gradient": { LinearGradient: "LinearGradient" },
    "../constants/aiFlowColors": loadTs("src/features/home/constants/aiFlowColors.ts"),
    "react-native-reanimated": {
      __esModule: true,
      default: { View: "Animated.View" },
      Easing: { linear: fn => fn, inOut: () => fn => fn, ease: fn => fn },
      useAnimatedStyle: fn => fn(),
      useSharedValue: v => ({ value: v }),
      withRepeat: v => v,
      withTiming: v => v,
    },
    "@/components/LiquidGlassView": { LiquidGlassView: "LiquidGlassView" },
    "@/features/assistant/components/VoiceOrb": { __esModule: true, default: "VoiceOrb" },
    "@/constants/colors": require("../src/constants/colors.ts"),
    "@/lib/colorMath": require("../src/lib/colorMath.ts"),
    "@expo/vector-icons/Ionicons": { __esModule: true, default: "Ionicons" },
  });
  const aiPressable = pillMod.HomeAiMenuPill({ onPress() { } });
  assert.equal(aiPressable.type, "Pressable");
  const contentRow = aiPressable.props.children[1];
  assert.equal(contentRow.type, "View");
  assert.equal(contentRow.props.children[0].type, "VoiceOrb");
  assert.equal(contentRow.props.children[0].props.phase, "idle");
  assert.equal(contentRow.props.children[1].props.children.trim(), "Mav AI");
  const activeAll = pillMod.CategoryTabItem({ item: { id: "All", label: "All" }, active: true, onPress() { } });
  assert.equal(activeAll.props.accessibilityState.selected, true);
});

test("disabled notices reserve no space; measured notices and varying device insets collapse completely", () => {
  for (const inset of [0, 24, 47, 59]) {
    for (const height of [0, 72, 115]) {
      assert.equal(render(0, height, inset).props.style[1].height, inset + height + 98);
      assert.equal(render(1000, height, inset).props.style[1].height, inset + 50);
    }
  }
});

test("timed entrance and dismissal reclaim header space at every intermediate animation height", () => {
  for (const height of [0, 18, 36, 54, 72, 54, 36, 18, 0]) {
    const tree = Header({
      topInset: 47, scrollY: { value: 0 }, selectedCategory: "All", onSelectCategory() { },
      announcement: { type: "Notice", props: {} }, announcementHeight: { value: height }
    });
    assert.equal(tree.props.style[1].height, 47 + 98 + height);
    assert.equal(find(tree, "HomeTopBarRow").props.topBarAnimatedStyle.opacity, 1);
  }
});

test("bottom navigation uses native vector icons for active and inactive tabs", () => {
  const jsx = (type, props) => ({ type, props });
  const navTabConstants = loadTs("src/features/navigation/navTabConstants.ts");
  const navItemMod = loadTs("src/features/navigation/NavTabItem.tsx", {
    react: { __esModule: true, default: { memo: fn => fn }, memo: fn => fn, useCallback: fn => fn },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { Pressable: "Pressable", Text: "Text", View: "View" },
    "@/constants/platform": { IS_WEB: false },
    "@/lib/haptics": {},
    "expo-haptics": {},
    "@expo/vector-icons/Ionicons": { __esModule: true, default: "Ionicons" },
    "./layoutStyles": { useStyles: () => ({}) },
    "./navTabConstants": navTabConstants,
  });
  const activeHome = navItemMod.TabIcon({ route: "index", isFocused: true, size: 24, color: "#FFFFFF" });
  const inactiveSearch = navItemMod.TabIcon({ route: "search", isFocused: false, size: 24, color: "#999999" });
  const activeImport = navItemMod.TabIcon({ route: "import-songs", isFocused: true, size: 24, color: "#FFFFFF" });
  assert.equal(activeHome.type, "Ionicons");
  assert.equal(activeHome.props.name, "home");
  assert.equal(inactiveSearch.props.name, "search-outline");
  assert.equal(activeImport.props.name, "cloud-upload");
});

function homeFixture(topInset, platform = "ios") {
  let cursor = 0, slots = [];
  const mode = {
    visible: false, online: true, hasContent: true, artists: undefined, cachedArtists: [], storedArtists: [],
    events: [], haptics: [], announcements: [], refreshCatalog: () => Promise.resolve(), refreshMusic: () => Promise.resolve()
  };
  const homeScrollRef = { current: null };
  const jsx = (type, props) => ({ type, props });
  const react = {
    memo: fn => fn,
    useState(initial) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = typeof initial === "function" ? initial() : initial;
      return [slots[i], next => { slots[i] = typeof next === "function" ? next(slots[i]) : next; }];
    },
    useRef(initial) { const i = cursor++; return slots[i] || (slots[i] = { current: initial }); },
    useMemo: fn => fn(), useCallback: fn => fn, useEffect: fn => fn(),
  };
  const noop = () => { };
  const artists = mode.cachedArtists ?? mode.artists ?? [];
  const query = {
    data: { sections: [], artists }, isFetching: false, isSuccess: true,
    refetch: async () => { mode.events.push("home"); return mode.refreshMusic(); },
  };
  const imports = {
    react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "@tanstack/react-query": { useQuery: () => ({ ...query, data: mode.artists, refetch: async () => { mode.events.push("artists"); } }) },
    "@/data/providers/ArtistProvider": {
      getCachedFeaturedArtists: async () => mode.storedArtists,
      clearFeaturedArtistsCache: async () => { mode.events.push("clear-artists"); }
    },
    "@/constants/colors": { __esModule: true, default: { background: "#0B0F14" } },
    "@/components/AdMobBanner": {}, "@/components/OfflineBanner": {}, "@/components/OfflineScreen": {},
    "@/contexts/NetworkContext": { useNetwork: () => ({ isOnline: mode.online, isChecking: false }) },
    "@/contexts/PlayerContext": { usePlayerRowActions: () => ({ playSong: noop }) },
    "@/lib/homeScrollRef": { globalHomeScrollRef: homeScrollRef },
    "@/lib/haptics": { triggerImpact: async style => { mode.haptics.push(style); } },
    "expo-haptics": { ImpactFeedbackStyle: { Light: "light", Soft: "soft" } },
    "react-native": {
      AccessibilityInfo: { announceForAccessibility: text => { mode.announcements.push(text); } },
      FlatList: "FeedList",
      Platform: { OS: platform },
      View: "View",
      RefreshControl: "RefreshControl",
      StyleSheet: { create: value => value },
      useWindowDimensions: () => ({ width: 390, height: 844 }),
    },
    "react-native-reanimated": {
      __esModule: true, default: { FlatList: "Feed", ScrollView: "AnimatedScrollView", View: "AnimatedView" },
      useAnimatedStyle: fn => fn(), useAnimatedScrollHandler: fn => fn, useAnimatedReaction: () => { },
      useSharedValue: initial => react.useRef({
        value: initial,
        get() { return this.value; },
        set(next) { this.value = typeof next === "function" ? next(this.value) : next; },
      }).current,
      withTiming: value => value
    },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: topInset, bottom: 0 }) },
    "@/data/providers/QuickPicksProvider": { getQuickPicksForCategory: () => [] },
    "@/lib/miniPlayerBannerConfig": {
      getCachedMiniPlayerBannerConfig: () => ({ enabled: true, items: [{ text: "Offer", linkUrl: "https://example.com" }] }),
      subscribeToMiniPlayerBannerConfig: () => noop,
    },
    "../components/HomeUnifiedTopHeader": { HomeUnifiedTopHeader: Header, UNIFIED_HEADER_TOTAL_HEIGHT: 98 },
    "../components/HomeAnnouncementBanner": { HomeAnnouncementBanner: "Notice" },
    "../hooks/useHomeAnnouncement": { useHomeAnnouncement: () => ({ visible: mode.visible, dismiss: () => { mode.visible = false; } }) },
    "../hooks/useFestivalTheme": { useFestivalTheme: () => undefined },
    "../hooks/useHomeFeedData": {
      useHomeFeedData: () => ({
        hasContent: mode.hasContent, quickPicksPool: [], quickPickSongs: [], publicPlaylists: [], featuredArtists: mode.cachedArtists, preferredLanguages: ["english"],
        handleRefresh: () => { mode.events.push("catalog"); return mode.refreshCatalog(); }
      })
    },
    "../hooks/useYouTubeHomeFeed": { useYouTubeHomeFeed: () => ({ ...query, data: { sections: [], artists: mode.cachedArtists?.length ? mode.cachedArtists : (mode.storedArtists?.length ? mode.storedArtists : (mode.artists ?? [])) }, refetch: async () => { mode.events.push("home"); return mode.refreshMusic(); }, explore: { ...query, refetch: async () => { mode.events.push("explore"); } } }) },
    "../hooks/useRegionalPlaylists": { useRegionalPlaylists: () => ({ country: "IN" }) },
    "../hooks/useAppShowcasePrompt": { useAppShowcasePrompt: noop },
    "../hooks/useHomeSectionData": { useHomeSectionData: () => [], buildHomeSectionItems: () => [] },
    "../hooks/buildHomeSections": { buildHomeSections: () => [] },
    "../hooks/homeRefreshProgress": { HomeRefreshProgress: { Provider: "HomeRefreshProgress" }, useHomeRefreshActivity: () => ({ value: 0 }) },
    "../constants/homeNavConstants": {
      MAVRIXFY_MUSIC_CATEGORIES: [
        { id: "All", label: "All" },
        { id: "Spotify", label: "Featured" },
        { id: "Songs", label: "Songs" },
        { id: "Playlists", label: "Playlists" },
        { id: "Albums", label: "Albums" },
        { id: "New Releases", label: "New Releases" },
        { id: "Trending", label: "Trending" },
        { id: "Recently Played", label: "Recent" },
      ],
    },
    "@/features/navigation/sharedTabHeaderContext": {
      useOptionalSharedTabHeaderStore: () => null,
      useSyncSharedTabHeader: () => false,
    },
    "@/lib/colorMath": require("../src/lib/colorMath.ts"),
    "@/services/festivalPresets": require("../src/services/festivalPresets.ts"),
    "react-native-worklets": { scheduleOnRN: fn => fn() },
    "@/components/AppShowcaseModal": {}, "@/components/AdMobNativeVideo": { AdMobNativeVideo: "AdMobNativeVideo" }, "@/services/youtube/YouTubeMusic": { clearYouTubeHomeCache: () => { mode.events.push("clear"); }, clearYouTubeSearchCache: () => { } },
    "@/lib/performance": { startPerfTrace: async () => ({ stop: async () => { } }) },
  };
  // These children do not participate in header measurement in this fixture.
  for (const name of ["FestivalHeaderBanner", "HomeAmbientBackdrop", "HomeArtistsSection", "HomeHorizontalSection", "homeDisplayText", "HomeQuickPicks", "HomeRecentlyPlayed", "HomeSkeletons", "HomeYouTubeContent"])
    imports[`../components/${name}`] = {};
  imports['../components/HomeArtistsSection'] = { HomeArtistsSection: 'Artists' };
  imports["../components/HomeAmbientBackdrop"] = { HomeAmbientBackdrop: "HomeAmbientBackdrop" };
  imports["../components/HomeRefreshIndicator"] = { HomeRefreshIndicator: "HomeRefreshIndicator" };
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync("src/features/home/screens/HomeScreen.tsx", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(code, {
    module, exports: module.exports, require: withAppearanceMocks(function (name) {
      if (!(name in imports)) throw new Error(`Unexpected Home import: ${name}`);
      return imports[name];
    })
  });
  return { mode, homeScrollRef, render() { cursor = 0; return module.exports.HomeScreen(); } };
}

test("Home closes both the banner clip and feed spacer fully without painting a black status-bar block", () => {
  const f = homeFixture(47);
  let home = f.render(), header = find(home, Header);
  const measure = find(header.props.announcement, "View").props.onLayout;
  measure({ nativeEvent: { layout: { height: 84 } } });
  f.mode.visible = true;
  home = f.render(); header = find(home, Header);
  assert.equal(header.props.announcement.props.style[1].height, 84);
  assert.equal(Header(header.props).props.style[1].height, 47 + 98 + 84);
  find(header.props.announcement, "Notice").props.onDismiss();
  home = f.render(); header = find(home, Header);
  assert.equal(header.props.announcement.props.style[1].height, 0, "closed banner must retain no safe-area wrapper height");
  assert.equal(find(home, "Feed").props.ListHeaderComponent.props.children[0].props.style.height, 0);
  const closedHeader = Header(header.props);
  assert.equal(closedHeader.props.style[1].height, 47 + 98);
  assert.equal(children(closedHeader).at(-1).props.style[2].opacity, 0, "dismissal must reveal the normal ambient backdrop");
});

test("measured compact and wrapped messages resize Home without subtracting or duplicating safe-area space", () => {
  for (const inset of [0, 47, 59]) {
    const f = homeFixture(inset);
    for (const contentHeight of [52, 84, 160, 248, 52]) {
      let home = f.render(), header = find(home, Header);
      find(header.props.announcement, "View").props.onLayout({ nativeEvent: { layout: { height: contentHeight } } });
      f.mode.visible = true;
      home = f.render(); header = find(home, Header);
      assert.equal(header.props.announcement.props.style[1].height, contentHeight);
      assert.equal(Header(header.props).props.style[1].height, inset + 98 + contentHeight);
      const feed = find(home, "Feed");
      assert.equal(feed.props.contentContainerStyle[1].paddingTop + feed.props.ListHeaderComponent.props.children[0].props.style.height,
        inset + 98 + contentHeight, "feed and visible header must agree on content height");
    }
  }
});

test("Home list connects tab scroll-to-top and category changes to the same live list", () => {
  const f = homeFixture(47), calls = [];
  let home = f.render();
  const list = { scrollToOffset: value => calls.push(value) };
  find(home, "Feed").props.ref(list);
  assert.equal(f.homeScrollRef.current, list);
  find(home, Header).props.onSelectCategory("Albums");
  home = f.render();
  assert.equal(find(home, Header).props.selectedCategory, "Albums");
  assert.deepEqual({ ...calls[0] }, { offset: 0, animated: false });
  find(home, Header).props.onSelectCategory("Albums");
  assert.equal(calls.length, 1, "selecting the current category leaves scrolling alone");
  f.homeScrollRef.current.scrollToOffset({ offset: 0, animated: true });
  assert.equal(calls.length, 2);
  find(home, "Feed").props.ref(null);
  assert.equal(f.homeScrollRef.current, null);
});

test("pull-to-refresh loads feeds concurrently and coalesces repeated pulls", async () => {
  const f = homeFixture(47);
  let finishCatalog;
  f.mode.refreshMusic = () => new Promise(resolve => { finishCatalog = resolve; });
  const initial = f.render();
  assert.equal(find(initial, "HomeRefreshIndicator"), undefined);
  const refresh = find(initial, "Feed").props.refreshControl.props.onRefresh;
  assert.equal(find(initial, Header).props.onRefresh, refresh);
  const first = refresh(), repeated = refresh();
  assert.deepEqual(f.mode.events, ["clear", "home"], "refresh clears YouTube caches and starts home refresh while catalog refresh is pending");
  const pending = f.render();
  const control = find(pending, "Feed").props.refreshControl;
  assert.equal(control.props.refreshing, true);
  assert.equal(control.props.tintColor, "transparent");
  assert.ok(find(pending, "HomeRefreshIndicator"));
  assert.equal(find(pending, Header).props.onRefresh, undefined);
  await Promise.resolve(); await Promise.resolve();
  finishCatalog(); await Promise.all([first, repeated]);
  assert.deepEqual(f.mode.events, ["clear", "home"]);
  const refreshed = f.render();
  assert.equal(find(refreshed, "Feed").props.refreshControl.props.refreshing, false);
  assert.equal(find(refreshed, "HomeRefreshIndicator"), undefined);
  assert.equal(find(refreshed, "HomeAmbientBackdrop").props.homeRefreshRevision, 1);
  assert.deepEqual(f.mode.haptics, ["light", "soft"]);
  assert.deepEqual(f.mode.announcements, ["Refreshing Home", "Home refreshed"]);
});

test("a catalog refresh failure does not block artist refresh or leave the spinner running", async () => {
  const f = homeFixture(47);
  f.mode.refreshMusic = async () => { throw Error('Catalog offline'); };
  await find(f.render(), "Feed").props.refreshControl.props.onRefresh();
  assert.equal(f.mode.events.includes('home'), true);
  assert.equal(find(f.render(), "Feed").props.refreshControl.props.refreshing, false);
});

test("web refresh skips disabled native queries and offline pull does no work", async () => {
  const f = homeFixture(0, "web");
  await find(f.render(), "Feed").props.refreshControl.props.onRefresh();
  assert.deepEqual(f.mode.events, ["catalog"]);
  f.mode.online = false;
  await find(f.render(), "Feed").props.refreshControl.props.onRefresh();
  assert.deepEqual(f.mode.events, ["catalog"]);
});

test("Android keeps the native pull gesture and puts the system spinner outside the feed", () => {
  const f = homeFixture(0, "android");
  const control = find(f.render(), "Feed").props.refreshControl;
  assert.equal(control.props.enabled, true);
  assert.ok(control.props.progressViewOffset < -64);
});

test("Home renders artist profiles and preserves saved cards when fresh discovery returns empty", () => {
  const f = homeFixture(47);
  const saved = [{ id: 'youtube_artist_saved', name: 'Saved', image: [] }];
  f.mode.cachedArtists = saved; f.mode.artists = [];
  const row = find(f.render(), 'Feed').props.renderItem({ item: { id: 'artists', type: 'artists' } });
  const artists = row.type(row.props);
  assert.equal(artists.type, 'Artists');
  assert.equal(artists.props.artists, saved);
});

test("offline Home uses disk-cached profiles instead of hiding them behind the offline screen", async () => {
  const f = homeFixture(47);
  f.mode.online = false; f.mode.hasContent = false;
  f.mode.storedArtists = [{ id: 'youtube_artist_saved', name: 'Saved', image: [] }];
  f.render(); await Promise.resolve();
  const feed = find(f.render(), 'Feed');
  assert.ok(feed);
  const row = feed.props.renderItem({ item: { id: 'artists', type: 'artists' } });
  assert.equal(row.type(row.props).props.artists, f.mode.storedArtists);
  assert.equal(f.mode.events.length, 0);
});

test("Home category selection updates the single vertical feed", () => {
  const f = homeFixture(47);
  let home = f.render();
  assert.equal(find(home, Header).props.selectedCategory, "All");
  find(home, Header).props.onSelectCategory("Songs");
  home = f.render();
  assert.equal(find(home, Header).props.selectedCategory, "Songs");
  assert.equal(findByTestId(home, "home-category-pager"), undefined, "Home uses a single vertical feed without a nested horizontal category pager");
});

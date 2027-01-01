const withAppearanceMocks = require("./appearance-test-mocks.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function loadTsModule(filePath, overrides = {}) {
  const slots = [];
  let cursor = 0;
  let pending = [];
  const changed = (a, b) => !a || !b || a.length !== b.length || a.some((v, i) => v !== b[i]);
  const react = {
    memo: (fn) => fn,
    useState(initial) {
      const i = cursor++;
      slots[i] ??= { value: typeof initial === "function" ? initial() : initial };
      return [
        slots[i].value,
        (next) => {
          slots[i].value = typeof next === "function" ? next(slots[i].value) : next;
        },
      ];
    },
    useRef(initial) {
      return (slots[cursor++] ??= { current: initial });
    },
    useMemo(fn, deps) {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].deps, deps)) {
        slots[i] = { value: fn(), deps };
      }
      return slots[i].value;
    },
    useCallback(fn, deps) {
      return react.useMemo(() => fn, deps);
    },
    useEffect(fn, deps) {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].deps, deps)) {
        pending.push(() => {
          slots[i]?.cleanup?.();
          slots[i] = { deps, cleanup: fn() };
        });
      }
    },
  };

  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(filePath, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;

  const baseRequire = withAppearanceMocks((name) => {
    throw new Error(`Unexpected import: ${name}`);
  });
  const customRequire = (name) => {
    if (name === "@/lib/colorMath") return require("../src/lib/colorMath.ts");
    if (name === "react") return react;
    if (name === "react/jsx-runtime") {
      const jsx = (type, props) => ({ type, props });
      return { jsx, jsxs: jsx, Fragment: "Fragment" };
    }
    if (name in overrides) return overrides[name];
    return baseRequire(name);
  };

  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    require: customRequire,
    requestAnimationFrame: (fn) => {
      fn();
      return 1;
    },
    cancelAnimationFrame: () => { },
    console,
    process,
  });

  return {
    exports: module.exports,
    render(fn) {
      cursor = 0;
      pending = [];
      const tree = fn(module.exports);
      const effects = pending.splice(0);
      effects.forEach((effect) => effect());
      return tree;
    },
  };
}

function collectNodes(node, out = []) {
  if (!node || typeof node !== "object") return out;
  out.push(node);
  const children = Array.isArray(node.children) ? node.children : [node.props?.children];
  for (const child of children.flat()) {
    collectNodes(child, out);
  }
  return out;
}

test("resolveLightAmbientPalette turns dark and monochrome artwork into chill high-contrast pastels", () => {
  const math = require("../src/lib/colorMath.ts");
  const lightText = "#17211C";
  const lightSubtext = "#4C5B53";

  const darkCrimson = math.resolveLightAmbientPalette({
    rawDominant: "#180A0F",
    rawVibrant: "#B8294A",
    accent: "#D94366",
    secondaryAccent: "#4E2A7A",
  });
  const crimsonRgb = math.normalizeHexColor(darkCrimson.screenTint);
  assert.ok(crimsonRgb);
  assert.ok(math.getContrastRatio(lightText, darkCrimson.screenTint) >= 7);
  assert.ok(math.getContrastRatio(lightSubtext, darkCrimson.screenTint) >= 4.5);
  assert.ok(math.getContrastRatio(darkCrimson.accentColor, darkCrimson.surfaceTint) >= 3.6);
  // Saturated rose pastel rather than neutral gray: R significantly higher than G/B.
  const r = Number.parseInt(crimsonRgb.slice(1, 3), 16);
  const g = Number.parseInt(crimsonRgb.slice(3, 5), 16);
  assert.ok(r - g > 20, `expected warm pastel tint, got ${darkCrimson.screenTint}`);

  const monochrome = math.resolveLightAmbientPalette({
    rawDominant: "#141414",
    rawVibrant: "#2B2B2B",
    accent: "#888888",
  });
  const monoHex = math.normalizeHexColor(monochrome.surfaceTint);
  const mr = Number.parseInt(monoHex.slice(1, 3), 16);
  const mb = Number.parseInt(monoHex.slice(5, 7), 16);
  assert.ok(mb > mr + 10, `expected cool atmospheric mist instead of gray, got ${monochrome.surfaceTint}`);
});

test("HomeAmbientBackdrop sustains chill pastel glow in light mode even for dark covers", async () => {
  const math = require("../src/lib/colorMath.ts");
  let currentSong;
  const refreshTimings = [];
  const mod = loadTsModule("src/features/home/components/HomeAmbientBackdrop.tsx", {
    "../constants/aiFlowColors": require("../src/features/home/constants/aiFlowColors.ts"),
    "@/services/audio/PlaybackEngine": {
      usePlaybackNowPlaying: () => ({ currentSong }),
    },
    "@/lib/colorExtractor": {
      extractArtworkColors: async () => ({
        rawDominant: "#140D18",
        rawVibrant: "#6E44B8",
        accent: "#835AD0",
        secondaryAccent: "#2A7298",
        background: "#120D18",
      }),
      colorWithAlpha: (hex, alpha) => `${hex}-${alpha}`,
      getArtworkAmbientGradientStops: () => ["#000", "#000", "#000", "#000"],
      ARTWORK_AMBIENT_GRADIENT_LOCATIONS: [0, 0.4, 0.75, 1],
      ARTWORK_AMBIENT_TRANSITION_DURATION_MS: 0,
    },
    "@/services/festivalPresets": require("../src/services/festivalPresets.ts"),
    "@/services/festivalThemeService": {},
    "react-native-reanimated": {
      __esModule: true,
      default: { View: "AnimatedView", createAnimatedComponent: (c) => c },
      createAnimatedComponent: (c) => c,
      Easing: { bezier: () => () => 0, out: () => () => 0, inOut: () => () => 0 },
      Extrapolation: { CLAMP: 0 },
      ReduceMotion: { Never: "never" },
      useReducedMotion: () => false,
      interpolate: (value, _input, output) => value === 1 ? output.at(-1) : output[0],
      useAnimatedStyle: (fn) => fn(),
      useDerivedValue: (fn) => ({ value: fn() }),
      useSharedValue: (v) => ({ value: v }),
      withTiming: (value, options) => {
        refreshTimings.push([value, options?.duration]);
        return value;
      },
    },
    "react-native": {
      StyleSheet: { absoluteFillObject: { position: "absolute" }, create: (s) => s },
    },
    "expo-linear-gradient": { LinearGradient: "LinearGradient" },
  });

  const render = () => mod.render((m) => m.HomeAmbientBackdrop({}));
  const idle = render();
  const idleColors = collectNodes(idle).find((node) => node.type === "LinearGradient").props.colors;
  assert.equal(new Set(idleColors).size, 1);
  assert.equal(idleColors[3], "#FAFBFA");
  assert.deepEqual(collectNodes(render()).find((node) => node.type === "LinearGradient").props.colors, idleColors);

  const renderHome = revision => mod.render((m) => m.HomeAmbientBackdrop({ homeRefreshRevision: revision }));
  const home = renderHome(0);
  assert.equal(collectNodes(home).some(node => node.props.testID === "home-refresh-ambient"), false);
  const refreshed = renderHome(1);
  const wash = collectNodes(refreshed).find(node => node.props.testID === "home-refresh-ambient");
  assert.deepEqual({ ...wash.props.style }, { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 });
  assert.equal(wash.props.pointerEvents, "none");
  const washColors = collectNodes(wash).filter(node => node.type === "LinearGradient").map(node => node.props.colors);
  assert.notEqual(washColors[0][3], "#FAFBFA");
  assert.notEqual(washColors[0][3], washColors[1][3]);
  assert.deepEqual(refreshTimings.at(-1), [1, 1450]);
  const timingCount = refreshTimings.length;
  renderHome(1);
  assert.equal(refreshTimings.length, timingCount);

  currentSong = { id: "dark-cover", coverUrl: "https://example.test/dark.jpg" };
  render();
  await new Promise((r) => setTimeout(r, 10));
  const tree = render();
  const gradients = collectNodes(tree).filter((n) => n.type === "LinearGradient");
  assert.ok(gradients.length > 0);
  const pastelGradient = gradients.find((g) => {
    if (g.props?.colors === idleColors) return false;
    const stop1 = g.props?.colors?.[1];
    if (!stop1 || stop1 === "#FAFBFA") return false;
    const hsl = math.rgbToHsl(
      Number.parseInt(stop1.slice(1, 3), 16),
      Number.parseInt(stop1.slice(3, 5), 16),
      Number.parseInt(stop1.slice(5, 7), 16)
    );
    return hsl.s >= 0.3 && hsl.l >= 0.8 && hsl.l <= 0.94;
  });
  assert.ok(pastelGradient, `expected active layer with chill pastel stop 1, got ${JSON.stringify(gradients.map((g) => g.props?.colors))}`);
});

test("PlayerAmbientBackdrop carries chill artwork aura down into lower player controls in light mode", () => {
  const math = require("../src/lib/colorMath.ts");
  const mod = loadTsModule("src/features/player/components/PlayerAmbientBackdrop.tsx", {
    "@/lib/colorExtractor": {
      getArtworkAmbientGradientStops: () => ["#000", "#000", "#000", "#000"],
      PLAYER_AMBIENT_GRADIENT_LOCATIONS: [0, 0.12, 0.26, 0.42, 0.58, 0.74, 1],
    },
    "@/lib/storage": {},
    "@/lib/musicData": {},
    "./BackgroundYoutubeVideo": { BackgroundYoutubeVideo: "BackgroundYoutubeVideo" },
    "@/lib/nativeAnimated": {
      View: "AnimatedView",
      Value: class {
        constructor(v) { this.v = v; }
        setValue(v) { this.v = v; }
        interpolate() { return 0; }
      },
      timing: () => ({ start: (cb) => cb?.({ finished: true }) }),
    },
    "react-native": {
      StyleSheet: { absoluteFill: { position: "absolute" }, absoluteFillObject: { position: "absolute" } },
    },
    "expo-linear-gradient": { LinearGradient: "LinearGradient" },
    "../styles/playerScreenStyles": { useStyles: () => ({ ambientColorContainer: {} }) },
  });

  const tree = mod.render((m) =>
    m.PlayerAmbientBackdrop({
      ambientH: 844,
      trackScrollX: { interpolate: () => 0 },
      artworkPalette: {
        rawDominant: "#101824",
        rawVibrant: "#2A72D6",
        accent: "#3E8BFF",
        secondaryAccent: "#299E9A",
        background: "#121A24",
      },
      shouldRender: true,
      hasVisual: false,
      active: true,
      fadeOutOnly: false,
      currentSong: { id: "song-1", coverUrl: "https://example.test/cover.jpg" },
      playerVisible: true,
      visualPaused: false,
      ambientVideoReady: false,
    })
  );
  const gradient = collectNodes(tree).find((n) => n.type === "LinearGradient");
  assert.ok(gradient);
  // Stop 4 sits near playback controls (58% down screen): must still retain clear chromatic chill tint.
  const controlStop = gradient.props.colors[4];
  const controlHsl = math.rgbToHsl(
    Number.parseInt(controlStop.slice(1, 3), 16),
    Number.parseInt(controlStop.slice(3, 5), 16),
    Number.parseInt(controlStop.slice(5, 7), 16)
  );
  assert.ok(controlHsl.s >= 0.25, `expected noticeable chill color behind controls, got ${controlStop}`);
  assert.notEqual(controlStop, "#FAFBFA");
});

test("PlayerStickyHeader uses chill light artwork tint when forceDarkHeader is false", () => {
  const math = require("../src/lib/colorMath.ts");
  const mod = loadTsModule("src/features/player/components/PlayerStickyHeader.tsx", {
    "react-native-reanimated": {
      __esModule: true,
      default: { View: "AnimatedView" },
      Extrapolation: { CLAMP: 0 },
      interpolate: () => 1,
      useAnimatedStyle: (fn) => fn(),
    },
    "react-native": { View: "View", Pressable: "Pressable", Text: "Text", StyleSheet: { create: (s) => s, absoluteFillObject: {}, hairlineWidth: 1 } },
    "@/lib/colorExtractor": { getSolidHeaderColor: () => "#000000" },
    "@/services/audio/playbackProgressStore": { usePlaybackProgressStore: () => ({ positionMillis: 0, duration: 0 }) },
    "@expo/vector-icons/Ionicons": { __esModule: true, default: "Ionicons" },
    "@/utils/stringUtils": { unescapeHtml: (v) => v },
    "react-native-gesture-handler": { Pressable: "Pressable" },
  });

  const tree = mod.render((m) =>
    m.PlayerStickyHeader({
      topInset: 0,
      topBarHeight: 54,
      scrollY: { value: 200 },
      isScrolled: true,
      isPlaying: false,
      forceDarkHeader: false,
      accentColor: "#2D85C4",
      backgroundColor: "#141B24",
    })
  );
  const allNodes = collectNodes(tree);
  const solidBgNode = allNodes.find((v) =>
    [v.props?.style].flat(4).some((entry) => entry && typeof entry === "object" && "backgroundColor" in entry)
  );
  assert.ok(solidBgNode);
  const bgStyle = [solidBgNode.props.style].flat(4).find((entry) => entry && typeof entry === "object" && "backgroundColor" in entry);
  const hsl = math.rgbToHsl(
    Number.parseInt(bgStyle.backgroundColor.slice(1, 3), 16),
    Number.parseInt(bgStyle.backgroundColor.slice(3, 5), 16),
    Number.parseInt(bgStyle.backgroundColor.slice(5, 7), 16)
  );
  assert.ok(hsl.s >= 0.35 && hsl.l >= 0.80, `expected chill airy pastel header, got ${bgStyle.backgroundColor}`);
});

test("PlaylistHero and BrowseCategoryCard render chill pastel washes without harsh dark-tint muting", () => {
  const math = require("../src/lib/colorMath.ts");
  const heroMod = loadTsModule("src/features/playlists/components/PlaylistHero.tsx", {
    "@/components/CollectionActionRow": { CollectionActionRow: "CollectionActionRow" },
    "@/lib/colorExtractor": {
      useArtworkPalette: () => ({
        rawDominant: "#180C12",
        rawVibrant: "#C0305E",
        accent: "#E04878",
        background: "#160A10",
      }),
      colorWithAlpha: (hex, alpha) => `${hex}@${alpha}`,
    },
    "@/lib/musicData": {},
    "@expo/vector-icons/Ionicons": { __esModule: true, default: "Ionicons" },
    "@/components/MusicArtwork": { MusicArtwork: "MusicArtwork" },
    "expo-linear-gradient": { LinearGradient: "LinearGradient" },
    "react-native": {
      StyleSheet: {
        absoluteFill: { position: "absolute" },
        hairlineWidth: 1,
        create: (s) => s,
      },
      Text: "Text",
      View: "View",
    },
  });

  const heroTree = heroMod.render((m) =>
    m.PlaylistHero({
      topInset: 0,
      playlistCover: "https://example.test/cover.jpg",
      playlistName: "Late Night Chill",
      collectionKind: "Playlist",
      effectiveSongCount: 12,
      totalMinutes: 42,
      stateFlags: {
        isFirestoreSource: false,
        playlistIsPublic: true,
        loading: false,
        isPlayingFromThisPlaylist: false,
        isPlaying: false,
        isLiked: false,
      },
      songs: [],
      onPlayAll: () => { },
      onShufflePlay: () => { },
      onLike: () => { },
    })
  );
  const heroGradients = collectNodes(heroTree).filter((n) => n.type === "LinearGradient");
  assert.equal(heroGradients.length, 2);
  const topVignetteStop = heroGradients[0].props.colors[0];
  const [heroBgHex, heroTopAlpha] = topVignetteStop.split("@");
  assert.equal(Number(heroTopAlpha), 0.52);
  const heroHsl = math.rgbToHsl(
    Number.parseInt(heroBgHex.slice(1, 3), 16),
    Number.parseInt(heroBgHex.slice(3, 5), 16),
    Number.parseInt(heroBgHex.slice(5, 7), 16)
  );
  assert.ok(heroHsl.s >= 0.45 && heroHsl.l >= 0.82, `expected vibrant chill hero pastel, got ${heroBgHex}`);

  const browseMod = loadTsModule("src/features/search/components/SearchBrowseSection.tsx", {
    "@/components/AdMobBanner": { __esModule: true, default: "AdMobBanner" },
    "@/components/AdMobNativeVideo": { __esModule: true, default: "AdMobNativeVideo" },
    "@expo/vector-icons/Ionicons": { __esModule: true, default: "Ionicons" },
    "expo-image": { Image: "Image" },
    "react-native": {
      FlatList: "FlatList",
      Pressable: "Pressable",
      ScrollView: "ScrollView",
      Text: "Text",
      View: "View",
    },
    "../styles/searchStyles": { useStyles: () => ({ browseCard: {}, browseCardPressed: {}, browseCardTitle: {}, browseCardImage: {} }) },
    "../types": { CARD_ROTATION_PATTERN: [12] },
  });

  const cardTree = browseMod.render((m) =>
    m.BrowseCategoryCard({
      category: { id: "rock", title: "Rock", color: "#540804", imageUrl: "https://example.test/rock.jpg" },
      index: 0,
      onPress: () => { },
    })
  );
  const cardStyles = cardTree.props.style({ pressed: false });
  const bgStyle = [cardStyles].flat(3).find((s) => s && typeof s === "object" && "backgroundColor" in s);
  assert.ok(bgStyle);
  const cardHsl = math.rgbToHsl(
    Number.parseInt(bgStyle.backgroundColor.slice(1, 3), 16),
    Number.parseInt(bgStyle.backgroundColor.slice(3, 5), 16),
    Number.parseInt(bgStyle.backgroundColor.slice(5, 7), 16)
  );
  assert.ok(cardHsl.s >= 0.35 && cardHsl.l >= 0.82, `expected chill pastel card tint, got ${bgStyle.backgroundColor}`);
});

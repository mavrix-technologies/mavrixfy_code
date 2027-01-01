const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function loadTs(filename, dependencies = {}, globals = {}) {
  const mod = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  vm.runInNewContext(code, {
    module: mod,
    exports: mod.exports,
    Date,
    Set,
    Math,
    Number,
    JSON,
    Object,
    Array,
    Boolean,
    String,
    require: (name) => {
      if (name in dependencies) return dependencies[name];
      throw new Error(`Unexpected import in ${filename}: ${name}`);
    },
    ...globals,
  });
  return mod.exports;
}

const presets = loadTs("src/services/festivalPresets.ts");
const seasonalConfig = loadTs("src/config/seasonalTheme.ts");

function loadService() {
  return loadTs("src/services/festivalThemeService.ts", {
    "@/config/seasonalTheme": seasonalConfig,
    "@/lib/firebase": { db: null },
    "@react-native-async-storage/async-storage": {
      __esModule: true,
      default: { getItem: async () => null, setItem: async () => { } },
    },
    "firebase/firestore": { doc: () => ({}), onSnapshot: () => () => { } },
    "./festivalPresets": presets,
  });
}

test("winter_newyear, winter, and new_year presets resolve distinct dark and light palettes", () => {
  for (const id of ["winter_newyear", "winter", "new_year"]) {
    const preset = presets.getFestivalPreset(id);
    assert.ok(preset, `preset ${id} must exist`);
    const dark = presets.resolveFestivalModePalette(id, true);
    const light = presets.resolveFestivalModePalette(id, false);
    assert.ok(dark && light);
    assert.notEqual(dark.headerTop, light.headerTop);
    assert.notEqual(dark.titleColor, light.titleColor);
    assert.notEqual(dark.progressStart, dark.progressEnd);
    assert.notEqual(light.progressStart, light.progressEnd);
    assert.ok(dark.activeNavColor.startsWith("#"));
    assert.ok(light.activeNavColor.startsWith("#"));
  }

  assert.equal(presets.getFestivalPreset("Winter NYE 2027").id, "winter_newyear");
  assert.equal(presets.getFestivalPreset("Christmas").id, "winter");
  assert.equal(presets.getFestivalPreset("nye").id, "new_year");
  assert.equal(presets.resolveFestivalModePalette(undefined, true), null);
});

test("festival countdown badge and date window enforce expiry cleanly", () => {
  const target = "2027-01-01T00:00:00+05:30";
  assert.equal(
    presets.formatFestivalBadgeText("FALLBACK", target, Date.parse("2026-12-29T12:00:00+05:30")),
    "NEW YEAR • 3D LEFT",
  );
  assert.equal(
    presets.formatFestivalBadgeText("FALLBACK", target, Date.parse("2026-12-31T12:00:00+05:30")),
    "NEW YEAR • TONIGHT",
  );
  assert.equal(
    presets.formatFestivalBadgeText("FALLBACK", target, Date.parse("2027-01-02T12:00:00+05:30")),
    "HAPPY NEW YEAR 2027",
  );
  assert.equal(
    presets.formatFestivalBadgeText("FALLBACK", target, Date.parse("2027-01-12T12:00:00+05:30")),
    "WINTER EDITION",
  );
  assert.equal(
    presets.isWithinFestivalWindow("2026-12-25T00:00:00Z", "2027-01-05T00:00:00Z", Date.parse("2026-12-29T00:00:00Z")),
    true,
  );
  assert.equal(
    presets.isWithinFestivalWindow("2026-12-30T00:00:00Z", "2027-01-05T00:00:00Z", Date.parse("2026-12-29T00:00:00Z")),
    false,
  );
  assert.equal(
    presets.isWithinFestivalWindow("2026-12-20T00:00:00Z", "2026-12-28T00:00:00Z", Date.parse("2026-12-29T00:00:00Z")),
    false,
  );
});

test("resolveFestivalThemeConfig merges preset defaults, expires past endAt, and notifies shared snapshot store", () => {
  const svc = loadService();
  const active = svc.resolveFestivalThemeConfig(
    { enabled: true, preset: "winter_newyear" },
    undefined,
    false,
    Date.parse("2026-12-30T10:00:00+05:30"),
  );
  assert.equal(active.enabled, true);
  assert.equal(active.preset, "winter_newyear");
  assert.equal(active.decoration, "winter_newyear");
  assert.equal(active.backgroundImageUrl, null);
  assert.equal(active.mainTitle, "Winter & New Year 2027");
  assert.equal(active.badgeText, "NEW YEAR • 2D LEFT");
  assert.equal(active.targetQuery, "New Year 2027 party songs");

  const expired = svc.resolveFestivalThemeConfig(
    { enabled: true, preset: "winter_newyear", endAt: "2026-12-28T00:00:00Z" },
    undefined,
    false,
    Date.parse("2026-12-30T10:00:00Z"),
  );
  assert.equal(expired.enabled, false);

  let notified = 0;
  const unsub = svc.subscribeActiveFestivalTheme(() => {
    notified += 1;
  });
  svc.publishActiveFestivalTheme(active);
  assert.equal(notified, 1);
  assert.equal(svc.getActiveFestivalThemeSnapshot().preset, "winter_newyear");
  unsub();
  svc.publishActiveFestivalTheme(svc.DEFAULT_FESTIVAL_THEME);
  assert.equal(notified, 1);
});

test("FestivalHeaderBanner renders bundled WebP when no remote URL is set, overrides with remote URL, and navigates on press", () => {
  const pushed = [];
  const jsx = (type, props) => ({ type, props });
  const collect = (node, out = []) => {
    if (!node || typeof node !== "object") return out;
    out.push(node);
    for (const child of [node.props?.children].flat()) collect(child, out);
    return out;
  };
  const bundledDark = { uri: "bundled-dark.webp" };
  const bundledLight = { uri: "bundled-light.webp" };

  const loadBanner = (darkMode) =>
    loadTs("src/features/home/components/FestivalHeaderBanner.tsx", {
      react: { memo: (fn) => fn, useCallback: (fn) => fn, useState: (init) => [init, () => { }] },
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "@/contexts/AppearanceContext": {
        useAppColors: () => ({ darkMode, background: darkMode ? "#0B0F14" : "#FFFFFF" }),
      },
      "@/lib/useVisibleImageAnimation": {
        useVisibleImageAnimation: () => ({ imageRef: {}, animationActive: true }),
      },
      "@/services/festivalPresets": presets,
      "expo-image": { Image: "Image" },
      "expo-linear-gradient": { LinearGradient: "Gradient" },
      "expo-router": { useRouter: () => ({ push: (arg) => pushed.push(arg) }) },
      "react-native": {
        View: "View",
        Text: "Text",
        Pressable: "Pressable",
        ActivityIndicator: "Loading",
        PixelRatio: { get: () => 2 },
        useWindowDimensions: () => ({ width: 390, height: 844 }),
        StyleSheet: { absoluteFillObject: { position: "absolute" }, hairlineWidth: 0.5, create: (s) => s },
      },
      "./festivalAssets": {
        getBundledFestivalHeroSource: (_preset, isDark) => (isDark ? bundledDark : bundledLight),
      },
      "./festivalArtwork": { getFestivalArtworkUrl: (url) => url },
      "./FestivalDecorationOverlay": { FestivalDecorationOverlay: "FestivalDecorationOverlay" },
    });

  const darkTree = loadBanner(true).FestivalHeaderBanner({
    themeConfig: {
      enabled: true,
      preset: "winter_newyear",
      decoration: "winter_newyear",
      mainTitle: "Winter & New Year 2027",
      subTitle: "Cozy nights",
      badgeText: "NEW YEAR • 2D LEFT",
      backgroundImageUrl: null,
      targetQuery: "New Year 2027 party songs",
    },
  });
  const darkNodes = collect(darkTree);
  const darkImg = darkNodes.find((n) => n.type === "Image");
  assert.equal(darkImg.props.source, bundledDark);
  const pressable = darkNodes.find((n) => n.type === "Pressable");
  assert.ok(pressable);
  pressable.props.onPress();
  assert.deepEqual(JSON.parse(JSON.stringify(pushed[0])), {
    pathname: "/search",
    params: { q: "New Year 2027 party songs" },
  });

  const lightTree = loadBanner(false).FestivalHeaderBanner({
    themeConfig: {
      enabled: true,
      preset: "winter_newyear",
      decoration: "winter_newyear",
      mainTitle: "Winter & New Year 2027",
      backgroundImageUrl: null,
    },
  });
  assert.equal(collect(lightTree).find((n) => n.type === "Image").props.source, bundledLight);

  const remoteTree = loadBanner(true).FestivalHeaderBanner({
    themeConfig: {
      enabled: true,
      preset: "winter_newyear",
      backgroundImageUrl: "https://example.com/override.webp",
    },
  });
  assert.deepEqual(
    JSON.parse(JSON.stringify(collect(remoteTree).find((n) => n.type === "Image").props.source)),
    { uri: "https://example.com/override.webp" },
  );
});

test("FestivalDecorationOverlay disables particles for none and pauses animation under reduced motion", () => {
  const jsx = (type, props) => ({ type, props });
  const loadOverlay = (reduced) =>
    loadTs("src/features/home/components/FestivalDecorationOverlay.tsx", {
      react: { memo: (fn) => fn, useEffect: () => { } },
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "@/lib/appActivity": { useAppIsActive: () => true },
      "react-native": { View: "View", StyleSheet: { absoluteFillObject: { position: "absolute" }, create: (s) => s } },
      "react-native-reanimated": {
        __esModule: true,
        default: { View: "AnimatedView" },
        cancelAnimation: () => { },
        Easing: { inOut: (x) => x, sin: (x) => x },
        useAnimatedStyle: (fn) => fn(),
        useReducedMotion: () => reduced,
        useSharedValue: (v) => ({ get: () => v, set: () => { } }),
        withDelay: (_d, v) => v,
        withRepeat: (v) => v,
        withSequence: (v) => v,
        withTiming: (v) => v,
      },
      "react-native-svg": { __esModule: true, default: "Svg", Circle: "Circle", Path: "Path" },
    });

  const mod = loadOverlay(true);
  assert.equal(mod.FestivalDecorationOverlay({ decoration: "none", darkMode: true }), null);
  const tree = mod.FestivalDecorationOverlay({ decoration: "winter_newyear", darkMode: true });
  assert.equal(tree.props.pointerEvents, "none");
  assert.equal(tree.props.children.length, 12);
  assert.ok(tree.props.children.every((child) => child.props.animate === false));

  const snowOnly = loadOverlay(false).FestivalDecorationOverlay({ decoration: "snow", darkMode: false });
  assert.ok(snowOnly.props.children.length > 0 && snowOnly.props.children.length < 12);
  assert.ok(snowOnly.props.children.every((child) => child.props.animate === true));
});

test("resolveLocalSeasonalTheme turns on Winter & New Year 2027 without Firestore, reverts when null, and auto-expires", () => {
  const svc = loadService();
  const active = svc.resolveLocalSeasonalTheme(
    seasonalConfig.ACTIVE_SEASONAL_THEME,
    Date.parse("2026-12-29T12:00:00+05:30"),
  );
  assert.ok(active);
  assert.equal(active.enabled, true);
  assert.equal(active.preset, "winter_newyear");
  assert.equal(active.decoration, "winter_newyear");
  assert.equal(active.backgroundImageUrl, null);
  assert.equal(active.badgeText, "NEW YEAR • 3D LEFT");

  assert.equal(svc.resolveLocalSeasonalTheme(null), null);
  assert.equal(
    svc.resolveLocalSeasonalTheme(
      seasonalConfig.ACTIVE_SEASONAL_THEME,
      Date.parse("2027-01-10T00:00:00+05:30"),
    ),
    null,
  );
});

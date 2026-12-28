const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { loadTsModule } = require("./helpers/load-ts-module.cjs");

const ROOT = path.resolve(__dirname, "..");

function loadTsxModule(filePath, dependencies = {}, globals = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(filePath, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    Date,
    setTimeout,
    clearTimeout,
    ...globals,
    require: (name) => {
      if (name in dependencies) return dependencies[name];
      throw new Error(`Unexpected dependency: ${name}`);
    },
  });
  return module.exports;
}

function createFakeClock(start = 1_700_000_000_000) {
  let now = start;
  let nextId = 1;
  const timers = new Map();
  return {
    now: () => now,
    advance: (ms) => {
      now += ms;
    },
    Date: class FakeDate extends Date {
      static now() {
        return now;
      }
    },
    setTimeout: (fn, ms = 0) => {
      const id = nextId++;
      timers.set(id, { fn, ms, at: now + ms });
      return id;
    },
    clearTimeout: (id) => {
      timers.delete(id);
    },
  };
}

function createFakeFullScreenAd(events) {
  const listeners = new Set();
  const ad = {
    loaded: false,
    destroyed: false,
    loadCalls: 0,
    showCalls: 0,
    addAdEventsListener(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    destroy() {
      ad.destroyed = true;
      ad.loaded = false;
      listeners.clear();
    },
    load() {
      ad.loadCalls += 1;
      events.push({ kind: "load", ad });
    },
    show() {
      ad.showCalls += 1;
      events.push({ kind: "show", ad });
      return Promise.resolve();
    },
    emit(type, payload) {
      if (type === "loaded") ad.loaded = true;
      if (type === "closed" || type === "error") ad.loaded = false;
      [...listeners].forEach((cb) => cb({ type, payload }));
    },
  };
  return ad;
}

test("AdMob production and dev Android unit IDs and AndroidManifest App ID match", () => {
  const rn = { Platform: { select: (obj) => obj.android, OS: "android" } };
  const prod = loadTsModule("src/constants/admob.ts", { "react-native": rn }, { __DEV__: false, process: { env: {} } });
  assert.equal(prod.AD_UNITS.APP_OPEN, "ca-app-pub-6003470714469240/2046651085");
  assert.equal(prod.AD_UNITS.BANNER, "ca-app-pub-6003470714469240/5428822540");
  assert.equal(prod.AD_UNITS.INTERSTITIAL, "ca-app-pub-6003470714469240/4602826035");
  assert.equal(prod.AD_UNITS.NATIVE_VIDEO, "ca-app-pub-6003470714469240/1788794195");
  assert.equal(prod.AD_UNITS.REWARDED, "ca-app-pub-6003470714469240/1484577834");
  assert.equal(prod.hasDedicatedAppOpenUnit(), true);

  const dev = loadTsModule("src/constants/admob.ts", { "react-native": rn }, { __DEV__: true, process: { env: {} } });
  assert.equal(dev.AD_UNITS.APP_OPEN, "ca-app-pub-3940256099942544/9257395921");
  assert.equal(dev.AD_UNITS.BANNER, "ca-app-pub-3940256099942544/6300978111");
  assert.equal(dev.AD_UNITS.INTERSTITIAL, "ca-app-pub-3940256099942544/1033173712");
  assert.equal(dev.AD_UNITS.NATIVE_VIDEO, "ca-app-pub-3940256099942544/1044960115");
  assert.equal(dev.AD_UNITS.REWARDED, "ca-app-pub-3940256099942544/5224354917");

  const manifest = fs.readFileSync(path.join(ROOT, "android/app/src/main/AndroidManifest.xml"), "utf8");
  const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf8"));
  const admobPlugin = appJson.expo.plugins.find((p) => Array.isArray(p) && p[0] === "react-native-google-mobile-ads");
  assert.ok(manifest.includes('android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="ca-app-pub-6003470714469240~2133470244"'));
  assert.equal(admobPlugin[1].androidAppId, "ca-app-pub-6003470714469240~2133470244");
});

test("adDiagnostics classifies no-fill vs config error and logs analytics event", () => {
  const events = [];
  const diag = loadTsModule(
    "src/services/ads/adDiagnostics.ts",
    { "@/lib/analytics": { logEvent: (name, params) => events.push({ name, params }) } },
    { __DEV__: false },
  );

  const noFill = diag.reportAdLoadFailure("banner_anchored", "unit-1", {
    code: "error-code-no-fill",
    reason: "no-fill",
    phase: "load",
    message: "No fill",
  });
  assert.equal(noFill.category, "no_fill");
  assert.equal(noFill.isNoFill, true);

  const configErr = diag.reportAdLoadFailure("interstitial", "unit-2", {
    code: "error-code-invalid-request",
    reason: "invalid-request",
    phase: "load",
    message: "Invalid ad unit",
  });
  assert.equal(configErr.category, "config_error");
  assert.equal(configErr.isConfigError, true);

  assert.equal(events.length, 2);
  assert.equal(events[0].params.error_category, "no_fill");
  assert.equal(events[1].params.error_category, "config_error");
});

test("UMP consent gates initialization on official canRequestAds and sets NPA from GDPR choices", async () => {
  const makeAds = ({ gatherResults, info, gdprApplies = false, choices = { selectPersonalisedAds: true, storeAndAccessInformationOnDevice: true } }) => {
    const order = [];
    let gatherCalls = 0;
    const api = loadTsModule("src/lib/googleMobileAds.ts", {
      react: { useSyncExternalStore: () => false },
      "@/lib/analytics": { logEvent: () => {} },
      "@/lib/logger": { logger: { warn() {} } },
      "@/services/ads/adDiagnostics": { logAdEvent: () => {} },
      "expo-constants": { default: { executionEnvironment: "bare" }, ExecutionEnvironment: { StoreClient: "store" }, __esModule: true },
      "react-native": { Platform: { OS: "android" }, AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) } },
      "react-native-google-mobile-ads": {
        default: () => ({
          setRequestConfiguration: async () => { order.push("config"); },
          initialize: async () => { order.push("init"); },
        }),
        MaxAdContentRating: { PG: "PG" },
        AdsConsentPrivacyOptionsRequirementStatus: { REQUIRED: "REQUIRED" },
        AdsConsent: {
          gatherConsent: async () => {
            gatherCalls += 1;
            order.push(`consent-${gatherCalls}`);
            const res = gatherResults.shift();
            if (res instanceof Error) throw res;
            return res;
          },
          getConsentInfo: async () => info,
          getGdprApplies: async () => gdprApplies,
          getUserChoices: async () => choices,
        },
      },
    }, { __DEV__: false, setTimeout: (fn) => { fn(); return 1; }, clearTimeout: () => {} });
    return { api, order };
  };

  // null-activity retries once, then GDPR non-personalized choice sets requestNonPersonalizedAdsOnly=true
  const declined = makeAds({
    gatherResults: [
      new Error("null-activity: current Activity was null"),
      { status: "OBTAINED", canRequestAds: true, privacyOptionsRequirementStatus: "REQUIRED" },
    ],
    info: { status: "OBTAINED", canRequestAds: true, privacyOptionsRequirementStatus: "REQUIRED" },
    gdprApplies: true,
    choices: { selectPersonalisedAds: false, storeAndAccessInformationOnDevice: false },
  });
  await declined.api.initializeMobileAds();
  assert.deepEqual(declined.order, ["consent-1", "consent-2", "config", "init"]);
  assert.equal(declined.api.canRequestAds(), true);
  assert.equal(declined.api.getAdRequestOptions().requestNonPersonalizedAdsOnly, true);

  // Official UMP gate: when canRequestAds=false, SDK is NOT initialized
  const blocked = makeAds({
    gatherResults: [{ status: "OBTAINED", canRequestAds: false, privacyOptionsRequirementStatus: "REQUIRED" }],
    info: { status: "OBTAINED", canRequestAds: false, privacyOptionsRequirementStatus: "REQUIRED" },
  });
  await blocked.api.initializeMobileAds();
  assert.deepEqual(blocked.order, ["consent-1"]);
  assert.equal(blocked.api.canRequestAds(), false);
  assert.equal(blocked.api.getAdRequestOptions().requestNonPersonalizedAdsOnly, true);
});

test("App Open enforces 4-hour expiry, destroys failed ads without retry timers, and logs errors", async () => {
  const clock = createFakeClock();
  const events = [];
  const adsCreated = [];
  const failures = [];
  let lockHeld = false;

  const diag = loadTsModule(
    "src/services/ads/adDiagnostics.ts",
    { "@/lib/analytics": { logEvent: (n, p) => failures.push({ n, p }) } },
    { __DEV__: false },
  );

  const service = loadTsModule("src/services/ads/appOpenAdService.ts", {
    "@/constants/admob": {
      AD_UNITS: { APP_OPEN: "ca-app-pub-6003470714469240/2046651085" },
      hasDedicatedAppOpenUnit: () => true,
    },
    "@/lib/googleMobileAds": {
      canRequestAds: () => true,
      getAdRequestOptions: () => ({ requestNonPersonalizedAdsOnly: false }),
      getGoogleMobileAdsModule: () => ({
        AdEventType: { LOADED: "loaded", ERROR: "error", PAID: "paid", OPENED: "opened", CLOSED: "closed" },
        AppOpenAd: {
          createForAdRequest: () => {
            const ad = createFakeFullScreenAd(events);
            adsCreated.push(ad);
            return ad;
          },
        },
      }),
      getLastFullScreenAdClosedAt: () => 0,
      initializeMobileAds: async () => {},
      isFullScreenAdShowing: () => lockHeld,
      recordAdPaidEvent: () => {},
      releaseFullScreenAd: () => { lockHeld = false; },
      tryAcquireFullScreenAd: () => { if (lockHeld) return false; lockHeld = true; return true; },
    },
    "@/services/audio/PlaybackEngine": {
      getPlaybackEngineSnapshot: () => ({}),
      isPlaybackRequested: () => false,
    },
    "./adDiagnostics": diag,
  }, { Date: clock.Date, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout });

  await service.preloadAppOpenAd();
  assert.equal(adsCreated.length, 1);
  adsCreated[0].emit("error", { code: "error-code-no-fill", reason: "no-fill", phase: "load", message: "no fill" });
  assert.equal(adsCreated[0].destroyed, true);
  assert.equal(failures.length, 1);
  assert.equal(failures[0].p.error_category, "no_fill");

  // Reloads cleanly on next explicit offer / resume opportunity (no background storm)
  await service.preloadAppOpenAd();
  assert.equal(adsCreated.length, 2);
  adsCreated[1].emit("loaded");
  assert.equal(service.isAppOpenAdLoaded(), true);

  // After 4 hours, cached ad expires and gets destroyed without showing
  clock.advance(service.APP_OPEN_EXPIRY_MS + 1);
  assert.equal(await service.maybeShowAppOpenAdOnResume(60_000), false);
  assert.equal(adsCreated[1].destroyed, true);
});

test("Interstitial coalesces in-flight preload, checks loaded state, and destroys after close", async () => {
  const clock = createFakeClock();
  const events = [];
  const adsCreated = [];
  let lockHeld = false;

  const diag = loadTsModule("src/services/ads/adDiagnostics.ts", { "@/lib/analytics": { logEvent: () => {} } }, { __DEV__: false });

  const service = loadTsModule("src/services/ads/interstitialAdService.ts", {
    "@/constants/admob": { AD_UNITS: { INTERSTITIAL: "ca-app-pub-6003470714469240/4602826035" } },
    "@/lib/googleMobileAds": {
      canRequestAds: () => true,
      getAdRequestOptions: () => ({ requestNonPersonalizedAdsOnly: false }),
      getGoogleMobileAdsModule: () => ({
        AdEventType: { LOADED: "loaded", ERROR: "error", PAID: "paid", OPENED: "opened", CLOSED: "closed" },
        InterstitialAd: {
          createForAdRequest: () => {
            const ad = createFakeFullScreenAd(events);
            adsCreated.push(ad);
            return ad;
          },
        },
      }),
      getLastFullScreenAdClosedAt: () => 0,
      initializeMobileAds: async () => {},
      isFullScreenAdShowing: () => lockHeld,
      recordAdPaidEvent: () => {},
      releaseFullScreenAd: () => { lockHeld = false; },
      tryAcquireFullScreenAd: () => { if (lockHeld) return false; lockHeld = true; return true; },
    },
    "./adDiagnostics": diag,
  }, { Date: clock.Date, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout });

  await service.preloadInterstitialAd();
  const showPromise = service.maybeShowInterstitialAd();
  await Promise.resolve();
  assert.equal(adsCreated.length, 1);
  adsCreated[0].emit("loaded");
  await new Promise((r) => setImmediate(r));
  assert.equal(adsCreated[0].showCalls, 1);
  adsCreated[0].emit("closed");
  assert.equal(await showPromise, true);
  assert.equal(adsCreated[0].destroyed, true);
});

test("AdMobBanner enforces 60s cross-screen spacing and never remounts/loops on failure", () => {
  const clock = createFakeClock();
  const slots = [];
  let cursor = 0;
  let effects = [];
  const timers = [];
  const diag = loadTsModule("src/services/ads/adDiagnostics.ts", { "@/lib/analytics": { logEvent: () => {} } }, { __DEV__: false });

  const Banner = loadTsxModule("src/components/AdMobBanner.tsx", {
    "@/constants/admob": { AD_UNITS: { BANNER: "ca-app-pub-6003470714469240/5428822540" } },
    "@/contexts/AppearanceContext": { createThemedStyles: (fn) => () => fn({}), useAppColors: () => ({}) },
    "@/contexts/NetworkContext": { useNetwork: () => ({ isOnline: true }) },
    "@/lib/appActivity": { useAppIsActive: () => true },
    "@/lib/googleMobileAds": {
      useCanRequestAds: () => true,
      getAdRequestOptions: () => ({ requestNonPersonalizedAdsOnly: false }),
      recordAdPaidEvent: () => {},
      getGoogleMobileAdsModule: () => ({ BannerAd: "BannerAd", BannerAdSize: { LARGE_ANCHORED_ADAPTIVE_BANNER: "large", INLINE_ADAPTIVE_BANNER: "inline" } }),
    },
    "@/services/ads/adDiagnostics": diag,
    react: {
      memo: (fn) => fn,
      useEffect: (fn) => { effects.push(fn); },
      useMemo: (fn) => fn(),
      useState: (initial) => {
        const i = cursor++;
        if (!(i in slots)) slots[i] = initial;
        return [slots[i], (next) => { slots[i] = typeof next === "function" ? next(slots[i]) : next; }];
      },
    },
    "react-native": { StyleSheet: { create: (v) => v }, View: "View", Text: "Text", useWindowDimensions: () => ({ width: 390, height: 844 }) },
    "react/jsx-runtime": { jsx: (type, props, key) => ({ type, props, key }), jsxs: (type, props, key) => ({ type, props, key }) },
  }, {
    Date: clock.Date,
    setTimeout: (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; },
    clearTimeout: () => {},
  }).default;

  const render = () => { cursor = 0; effects = []; return Banner({ loadDelayMs: 0, variant: "anchored" }); };
  render();
  effects.forEach((fn) => fn());
  timers[0].fn();
  const tree1 = render();
  const bannerNode = tree1.props.children.props.children[1].props.children;
  assert.equal(bannerNode.type, "BannerAd");
  assert.equal(bannerNode.key, "banner-anchored");

  // Failure collapses visually, keeps the same BannerAd mounted, and schedules ZERO retry timers
  const timerCountBeforeError = timers.length;
  bannerNode.props.onAdFailedToLoad({ code: "error-code-no-fill", reason: "no-fill", phase: "load", message: "no fill" });
  const tree2 = render();
  assert.equal(tree2.props.children.props.children[1].props.children.key, "banner-anchored");
  effects.forEach((fn) => fn());
  assert.equal(timers.length, timerCountBeforeError);

  // Mounting another banner within 60s does not request a new AdView
  slots.length = 0;
  clock.advance(10_000);
  render();
  effects.forEach((fn) => fn());
  timers[timers.length - 1].fn();
  assert.equal(slots[2], null);
});

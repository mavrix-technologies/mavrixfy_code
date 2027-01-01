const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const firebaseObservabilityStubs = {
  "@/lib/analytics": {
    getCurrentScreenName: () => "unknown",
    getCurrentUserType: () => "guest",
    logEvent: () => {},
    setUserProperties: () => {},
    setUserType: () => {},
    setUserId: () => {},
    logAppOpen: () => {},
    logSession: () => {},
    logScreenView: () => {},
    logLogin: () => {},
    logSignUp: () => {},
    logSongPlay: () => {},
    logSongComplete: () => {},
    logDownloadComplete: () => {},
    logSearch: () => {},
    logPlaylistCreate: () => {},
    logLikeSong: () => {},
    logSharePlaylist: () => {},
    logMavAiQuery: () => {},
    logNotificationOpen: () => {},
  },
  "@/lib/crashlytics": {
    initCrashlytics: () => {},
    recordNonFatalError: () => {},
    triggerDebugTestCrash: async () => {},
  },
  "@/lib/performance": {
    startPerfTrace: async () => ({ stop: async () => {} }),
    startColdStartTrace: () => {},
    stopColdStartTrace: () => {},
  },
};

function loadTsModule(filePath, dependencies = {}, globals = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(filePath, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    URL,
    URLSearchParams,
    Date,
    AbortController,
    setTimeout,
    clearTimeout,
    ...globals,
    require: (name) => {
      if (name in dependencies) return dependencies[name];
      if (name in firebaseObservabilityStubs) return firebaseObservabilityStubs[name];
      throw new Error(`Unexpected dependency: ${name}`);
    },
  });
  return module.exports;
}

const countryPreferencesStub = {
  getActiveContentCountry: () => "US",
  getCountryDisplayName: (code) => (code === "IN" ? "India" : code || "United States"),
  useContentCountry: () => ({ country: "US", preference: undefined, effective: "US", setCountry: async () => {} }),
  normalizeIsoCountryCode: (value) =>
    typeof value === "string" && /^[a-z]{2}$/i.test(value.trim()) ? value.trim().toUpperCase() : undefined,
};

const apiUrlPolicy = loadTsModule("src/lib/apiUrlPolicy.ts", {}, { process: { env: {} }, __DEV__: true });

const stringUtils = loadTsModule("src/utils/stringUtils.ts");

function loadVerifyJioSaavnMatch() {
  return loadTsModule("src/services/audio/verifyJioSaavnMatch.ts", {
    "@/utils/stringUtils": stringUtils,
    "@/utils/timeFormatters": { toDurationSeconds: (v) => (Number.isFinite(Number(v)) ? Number(v) : 0) },
  });
}

function loadAudioPlaybackPolicy(isYouTubeSong = () => false, youTubePlaybackErrorDetails = String) {
  return loadTsModule("src/services/audio/audioPlaybackPolicy.ts", {
    "@/services/youtube/YouTubeMusic": { isYouTubeSong, youTubePlaybackErrorDetails },
  });
}

function loadLyricsParser() {
  return loadTsModule("src/services/lyricsParser.ts", {
    "@/utils/stringUtils": stringUtils,
  });
}

module.exports = {
  loadTsModule,
  countryPreferencesStub,
  firebaseObservabilityStubs,
  apiUrlPolicy,
  stringUtils,
  loadVerifyJioSaavnMatch,
  loadAudioPlaybackPolicy,
  loadLyricsParser,
};

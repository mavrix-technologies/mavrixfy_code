const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadTsModule } = require("./helpers/load-ts-module.cjs");

const ROOT = path.resolve(__dirname, "..");

function createAnalyticsFixture() {
  const events = [];
  const userPropsCalls = [];
  const analytics = loadTsModule("src/lib/analytics.ts", {
    "./analyticsClient": {
      sendAnalyticsEvent: async (name, params) => {
        events.push({ name, params });
      },
      setAnalyticsUserProperties: async (properties) => {
        userPropsCalls.push(properties);
      },
      setAnalyticsUserId: async () => {},
    },
  });
  return { analytics, events, userPropsCalls };
}

test("analytics attaches source_screen and user_type to download_complete, playlist_create, and search", () => {
  const { analytics, events, userPropsCalls } = createAnalyticsFixture();

  analytics.logScreenView("/player");
  analytics.setUserProperties({ user_type: "registered", app_version: "4.0.0" });
  assert.equal(analytics.getCurrentUserType(), "registered");
  assert.deepEqual({ ...userPropsCalls.at(-1) }, { user_type: "registered", app_version: "4.0.0" });

  analytics.logDownloadComplete({ song_id: "yt_abc123", quality: "high" });
  analytics.logSearch("arijit singh", 12);
  analytics.logPlaylistCreate("Late Night Vibes", 8);

  assert.deepEqual({ ...events.find((e) => e.name === "download_complete").params }, {
    song_id: "yt_abc123",
    source_screen: "/player",
    user_type: "registered",
    quality: "high",
  });
  assert.deepEqual({ ...events.find((e) => e.name === "search").params }, {
    search_term: "arijit singh",
    results_count: 12,
    source_screen: "/player",
    user_type: "registered",
  });
  assert.deepEqual({ ...events.find((e) => e.name === "playlist_create").params }, {
    playlist_name: "Late Night Vibes",
    song_count: 8,
    source_screen: "/player",
    user_type: "registered",
  });

  analytics.setUserType("admin");
  analytics.logDownloadComplete({
    song_id: "yt_xyz",
    source_screen: "/library",
    quality: "lossless",
  });
  assert.equal(events.at(-1).params.user_type, "admin");
  assert.equal(events.at(-1).params.source_screen, "/library");
});

test("_layout sets user_type (guest/registered/admin) and native ad_impression/ad_click are not manually logged", () => {
  const layoutSrc = fs.readFileSync(path.join(ROOT, "app/_layout.tsx"), "utf8");
  const adsSrc = fs.readFileSync(path.join(ROOT, "src/lib/googleMobileAds.ts"), "utf8");
  const queueSrc = fs.readFileSync(path.join(ROOT, "src/lib/downloads/downloadQueue.ts"), "utf8");

  assert.ok(layoutSrc.includes('user?.isAdmin'));
  assert.ok(layoutSrc.includes('"admin"'));
  assert.ok(layoutSrc.includes('"guest"'));
  assert.ok(layoutSrc.includes('"registered"'));
  assert.ok(layoutSrc.includes("user_type: userType"));

  assert.ok(queueSrc.includes("logDownloadComplete("));
  assert.ok(queueSrc.includes("queuedSourceScreens.set(songId, getCurrentScreenName())"));

  assert.ok(adsSrc.includes('if (Platform.OS !== "web") return;'));
  assert.ok(!adsSrc.includes('logEvent("ad_click"'));
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSpotifyIndia, combineIndia } from "../vercel-ai/lib/indiaCharts.mjs";

const now = Date.parse("2026-12-19T07:00:00Z");
const html = 'Spotify Daily Chart - India - 2026/12/17<tr><td class="np">1</td>' +
  '<td><a href="../artist/abc.html">First</a> - <a href="../track/test.html">Day &amp; Night</a></td>';
const spotify = parseSpotifyIndia(html, now);
const apple = {
  chartUpdatedAt: new Date(now).toISOString(),
  sources: [{ url: "https://music.apple.com/in/" }],
  liveTracks: [{ title: "Day & Night", artist: "Second" }, { title: "Day & Night", artist: "First" }],
};

test("India daily chart requires current India date, artist, title and ranked rows", () => {
  assert.deepEqual(spotify.tracks, [{ title: "Day & Night", artist: "First" }]);
  for (const bad of ["2026/12/16", "2026/12/20", "2026/02/30"]) {
    assert.equal(parseSpotifyIndia(html.replace("2026/12/17", bad), now), null);
  }
  for (const field of ["India", "artist", "track", ">1<"]) {
    assert.equal(parseSpotifyIndia(html.replace(field, "x"), now), null);
  }
});

test("combined ranks distinguish artists and only attach relevant supporting sources", () => {
  const evidence = [
    { source: "YouTube", url: "https://www.youtube.com/playlist", text: "Day & Night by First" },
    { source: "Bing", url: "https://example.com/", text: "unrelated results" },
  ];
  const plan = combineIndia({ apple, spotify, evidence, count: 10, start: now });
  assert.deepEqual(plan.liveTracks.map(t => t.artist), ["First", "Second"]);
  assert.equal(plan.sources.length, 3);
  assert.match(plan.reply, /\[1\] #2 · \[2\] #1 · \[3\]/);
  assert.doesNotMatch(plan.reply, /Second.*\[3\]/);
});

test("one chart can stand alone and unverified web hits cannot create a ranking", () => {
  assert.equal(combineIndia({ spotify, count: 1, start: now }).sources[0].url, spotify.url);
  assert.equal(combineIndia({ apple, count: 1, start: now }).liveTracks.length, 1);
  assert.equal(combineIndia({ count: 1, start: now, evidence: [{ text: "fake" }] }), null);
});

const SPOTIFY = "https://kworb.net/spotify/country/in_daily.html";
const DAY = 86400000;
let cache;

function freshDay(date, now) {
  const day = Date.parse(date + "T00:00:00Z");
  const age = Math.floor((now + 19800000) / DAY) - day / DAY;
  return Number.isFinite(age) && age >= 0 && age <= 2 && new Date(day).toISOString().slice(0, 10) === date;
}

function text(value) {
  return value.replaceAll("&amp;", "&").replaceAll("&#39;", "'").replaceAll("&quot;", '"').trim();
}

// A daily chart has a calendar date, not a publication timestamp. Compare Indian dates.
export function parseSpotifyIndia(html, now = Date.now()) {
  const date = html.match(/Spotify Daily Chart - India - (\d{4}\/\d{2}\/\d{2})/)?.[1]?.replaceAll("/", "-");
  if (!freshDay(date, now)) return null;
  const tracks = [];
  for (const row of html.split("<tr>")) {
    const rank = Number(row.match(/^<td class="np">(\d+)<\/td>/)?.[1]);
    const title = row.match(/href="\.\.\/track\/\w+\.html">([^<]+)<\/a>/)?.[1];
    const artists = Array.from(row.matchAll(/href="\.\.\/artist\/\w+\.html">([^<]+)<\/a>/g), m => text(m[1]));
    if (!rank) continue;
    if (rank !== tracks.length + 1 || !title || !text(title) || !artists[0]) break;
    tracks.push({ title: text(title), artist: artists.join(", ") });
    if (tracks.length === 20) break;
  }
  return tracks.length ? { date, tracks, url: SPOTIFY } : null;
}

export async function spotifyIndia(signal, trace) {
  const now = Date.now();
  if (cache && now >= cache.at && now - cache.at < 300000 && freshDay(cache.chart.date, now)) {
    trace?.("Spotify via Kworb", "Cache hit · " + cache.chart.date);
    return cache.chart;
  }
  trace?.("GET Spotify India via Kworb", SPOTIFY);
  const timeout = AbortSignal.timeout(5000);
  const res = await fetch(SPOTIFY, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  if (!res.ok) throw Error("Chart unavailable");
  const html = await res.text();
  const chart = parseSpotifyIndia(html);
  trace?.("Spotify via Kworb", chart ? chart.tracks.length + " ranked tracks · " + chart.date : "Rejected · date, region or rows invalid");
  if (chart) cache = { at: now, chart };
  return chart;
}

const norm = v => v.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
const lead = artist => norm(artist.split(/[,;&]/)[0]);

export function combineIndia({ apple, spotify, evidence, count, start, trace }) {
  if (!apple && !spotify) return null;
  const charts = [];
  if (apple) charts.push({ name: "Apple Music", date: apple.chartUpdatedAt.slice(0, 10), url: apple.sources[0].url, tracks: apple.liveTracks });
  if (spotify) charts.push({ name: "Spotify via Kworb", ...spotify });
  const sources = charts.map(c => ({ title: c.name + " India · " + c.date, url: c.url }));
  const rows = new Map();
  for (const [i, chart] of charts.entries()) {
    chart.tracks.forEach(({ title, artist }, index) => {
      const key = norm(title) + "|" + lead(artist);
      const row = rows.get(key) ?? { title, artist, ranks: new Map(), score: 0 };
      if (row.ranks.has(i)) return;
      row.ranks.set(i, index + 1);
      row.score += 1 / (20 + index + 1);
      rows.set(key, row);
    });
  }
  // Reciprocal rank fusion gives both daily charts equal weight. Weekly videos
  // and search snippets can corroborate identity but never create a ranked entry.
  const selected = [...rows.values()].sort((a,b) => b.score - a.score).slice(0, count);
  if (!selected.length) return null;
  for (const hit of evidence ?? []) {
    const line = " " + norm(hit.text) + " ";
    for (const row of selected) {
      const title = norm(row.title.replace(/\s+\(From .+$/i, ""));
      const artist = lead(row.artist);
      if (title.length < 4 || artist.length < 3 || !line.includes(" " + title + " ") || !line.includes(" " + artist + " ")) continue;
      let idx = sources.findIndex(s => s.url === hit.url);
      if (idx === -1 && sources.length < 10) idx = sources.push({ title: hit.source, url: hit.url }) - 1;
      if (idx >= charts.length) row.ranks.set(idx, null);
    }
  }
  const tracks = selected.map(({ title, artist }) => ({ title, artist }));
  const lines = selected.map(({ title, artist, ranks }, i) => {
    const refs = [...ranks].map(([id, pos]) => "[" + (id + 1) + "]" + (pos ? " #" + pos : ""));
    return (i + 1) + ". " + title + " — " + artist + "  " + refs.join(" · ");
  });
  trace?.("Cross-check", charts.length + " daily charts · " + (sources.length - charts.length) + " supporting link(s)");
  const intro = charts.length > 1 ? "India · combined daily rankings" : "India · one available chart";
  const supporting = sources.slice(charts.length).map((s,i) => "[" + (charts.length+i+1) + "] " + s.title + " · identity only");
  return {
    action: "suggest_songs", playlistTitle: "Trending in India",
    liveProvider: sources.length === 1 && apple ? "apple-chart" : "india-charts",
    reply: [intro, ...charts.map((c,i) => "[" + (i+1) + "] " + c.name + " · " + c.date), ...supporting, ...lines].join("\n"),
    queries: tracks.map(t => t.title + " - " + t.artist), liveTracks: tracks, sources,
    searchedAt: new Date().toISOString(), searchDurationMs: Date.now() - start,
    ...(apple ? { chartUpdatedAt: apple.chartUpdatedAt } : {}),
  };
}

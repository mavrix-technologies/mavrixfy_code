import { chromium } from "playwright-core";

const playlist = "https://www.youtube.com/playlist?list=PL4fGSI1pDJn4pTWyM3t61lOyZ6_4jcNOw";
const query = "top songs India daily music charts Spotify Apple Music";
const engines = [
  ["Google", "https://www.google.com/search?gl=in&hl=en&q=" + encodeURIComponent(query), "#search a:has(h3)"],
  ["Bing", "https://www.bing.com/search?cc=in&q=" + encodeURIComponent(query), ".b_algo h2 a"],
  ["YouTube", "https://www.youtube.com/results?search_query=top+songs+india+charts&gl=IN&hl=en", 'a[href*="playlist?list=PL4fGSI1pDJn4pTWyM3t61lOyZ6_4jcNOw"]'],
];

async function search(browser, [name, url, selector], trace) {
  const page = await browser.newPage({ locale: "en-IN", permissions: [], acceptDownloads: false });
  const label = name + " Search";
  trace(label, url);
  try {
    await page.route("**/*", route => ["image", "media", "font"].includes(route.request().resourceType()) ? route.abort() : route.continue());
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 7500 });
    const links = page.locator(selector);
    await links.first().waitFor({ state: "attached", timeout: 2800 }).catch(() => {});
    const body = await page.locator("body").innerText({ timeout: 1200 });
    if (/unusual traffic|not a robot|verify you are human|captcha|before you continue to Google/i.test(body) || response?.status() === 429) {
      trace(label, "Verification required · skipped");
      return [];
    }
    if (name === "YouTube") {
      if (!await links.count() || !/Top 100 Songs India\s+YouTube Music Global Charts\s+Playlist\s+Updated (today|yesterday|\d+ hours? ago)/i.test(body)) {
        trace(label, "Current official India playlist not verified");
        return [];
      }
      trace(label, "Opening Top 100 Songs India · weekly");
      await page.goto(playlist + "&hl=en&gl=IN", { waitUntil: "domcontentloaded", timeout: 7000 });
      await page.waitForFunction(() => /\n\d+:\d\d\n/.test(document.body.innerText), null, { timeout: 3000 });
      const content = await page.locator("body").innerText({ timeout: 1000 });
      if (!content.includes("YouTube Music Global Charts") || !content.includes("Top 100 Songs India")) return [];
      const videos = [...content.matchAll(/\n\d+:\d\d\n([^\n]+)/g)].slice(0, 50);
      trace(label, videos.length + " weekly video titles · identity checks only");
      return videos.map(m => ({ text: m[1], url: playlist, source: "YouTube Music · India weekly" }));
    }
    const results = await links.evaluateAll(nodes => nodes.slice(0, 10).map(a => ({
      url: a.href, text: (a.closest(".b_algo, .MjjYud") ?? a).innerText.slice(0, 420),
    })));
    const hits = results.filter(hit => {
      try {
        const target = new URL(hit.url);
        return target.protocol === "https:" && /^(music\.apple\.com|open\.spotify\.com|www\.jiosaavn\.com|music\.youtube\.com)$/.test(target.hostname)
          && /india/i.test(hit.text);
      } catch { return false; }
    });
    trace(label, results.length + " results · " + hits.length + " relevant music links");
    for (const hit of hits) trace(name + " result", hit.text.slice(0, 140));
    return hits.map(hit => ({ ...hit, source: name + " · " + new URL(hit.url).hostname }));
  } catch (error) {
    trace(label, error.name === "TimeoutError" ? "Search timed out" : "Could not verify results");
    return [];
  } finally { await page.close().catch(() => {}); }
}

let pending;
let cached;
export async function browserSearch(report) {
  if (cached && Date.now() - cached.at < 300000) {
    report("Browser cache", "Reusing search evidence · " + Math.round((Date.now() - cached.at) / 1000) + "s old");
    for (const [label, detail] of cached.events) report(label + " · cached", detail);
    return cached.hits;
  }
  if (pending) { report("Chrome", "Joining current search"); return pending; }
  const events = [];
  const trace = (label, detail) => {
    if (label.endsWith(" Search") && !detail.startsWith("https://")) events.push([label, detail]);
    report(label, detail);
  };
  pending = (async () => {
    const browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 6000 });
    trace("Chrome", "Headless · " + browser.version() + " · isolated sessions");
    const timer = setTimeout(() => browser.close().catch(() => {}), 13000);
    try {
      const results = await Promise.allSettled(engines.map(engine => search(browser, engine, trace)));
      const hits = results.flatMap(r => r.status === "fulfilled" ? r.value : []);
      cached = { at: Date.now(), hits, events };
      return hits;
    } finally {
      clearTimeout(timer);
      await browser.close().catch(() => {});
    }
  })();
  try { return await pending; } finally { pending = undefined; }
}

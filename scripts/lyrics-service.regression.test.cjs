const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const { loadLyricsParser } = require("./helpers/load-ts-module.cjs");

function loadLyricsService(fetchImpl = async () => { throw new Error("Unexpected fetch"); }, storageOverrides = {}) {
  const module = { exports: {} };
  const storage = { getItem: async () => null, setItem: async () => {}, ...storageOverrides };
  const dependencies = {
    "@react-native-async-storage/async-storage": storage,
    "./lyricsParser": loadLyricsParser(),
    "@/lib/apiUrlPolicy": require("../src/lib/apiUrlPolicy.ts"),
    "@/utils/stringUtils": {
      unescapeHtml: value => String(value || "")
        .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
        .replace(/&quot;/g, "\"").replace(/&apos;|&#039;/g, "'"),
    },
  };
  const compiled = ts.transpileModule(fs.readFileSync("src/services/lyricsService.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText + "\nmodule.exports.__parseTtml = require('./lyricsParser').parseTtml;";
  vm.runInNewContext(compiled, {
    module,
    exports: module.exports,
    require: name => {
      if (!(name in dependencies)) throw new Error(`Unexpected dependency ${name}`);
      return dependencies[name];
    },
    fetch: fetchImpl,
    URLSearchParams,
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
    Date,
  });
  return module.exports;
}

test("TTML prefers a complete romanized layer and keeps its timings", () => {
  const service = loadLyricsService();
  const lines = service.__parseTtml(`<tt><body><div>
    <p begin="1s" end="2s"><span begin="1s" end="1.5s">नमस्ते</span><span ttm:role="x-roman" begin="1.5s" end="2s">Namaste</span></p>
    <p begin="3s" end="4s"><span begin="3s" end="3.5s">दुनिया</span><span ttm:role="x-roman" begin="3.5s" end="4s">Duniya</span></p>
  </div></body></tt>`);

  assert.deepEqual(Array.from(lines, line => line.text), ["Namaste", "Duniya"]);
  assert.equal(lines[0].words[0].start, 1.5);
});

test("TTML keeps original lyrics when romanized text is absent", () => {
  const service = loadLyricsService();
  const lines = service.__parseTtml(`<tt><body><div>
    <p begin="1s" end="2s"><span begin="1s" end="2s">नमस्ते दुनिया</span></p>
  </div></body></tt>`);
  assert.equal(lines[0].text, "नमस्ते दुनिया");
});

test("preview and fullscreen share one exact-match lookup across different song IDs", async () => {
  let requests = 0;
  const service = loadLyricsService(async () => {
    requests++;
    return {
      ok: true,
      headers: { get: () => "application/json" },
      json: async () => [{
        trackName: "Song A", artistName: "Artist One", albumName: "Album", duration: 210,
        syncedLyrics: "[00:01.00]First line\n[00:03.00]Second line", plainLyrics: null,
      }],
    };
  });
  const base = { title: "Song A", artist: "Artist One", album: "Album", duration: 210 };
  const [preview, fullscreen] = await Promise.all([
    service.getSongLyrics({ ...base, id: "youtube_a" }),
    service.getSongLyrics({ ...base, id: "youtube_b" }),
  ]);

  assert.equal(requests, 2); // One request per provider, shared by both consumers.
  assert.equal(preview, fullscreen);
  assert.equal(preview.synced, true);
  assert.deepEqual(Array.from(preview.lines, line => line.time), [1, 3]);
});

test("wrong-artist search results are rejected and a no-match result is briefly cached", async () => {
  let requests = 0;
  const service = loadLyricsService(async url => {
    requests++;
    if (String(url).includes("lrclib.net")) {
      return {
        ok: true,
        headers: { get: () => "application/json" },
        json: async () => [{ trackName: "Song A", artistName: "Different Artist", duration: 210, syncedLyrics: "[00:01]Wrong" }],
      };
    }
    return { ok: true, json: async () => ({ results: [] }) };
  });
  const song = { title: "Song A", artist: "Artist One", duration: 210 };

  const first = await service.getSongLyrics(song);
  const second = await service.getSongLyrics(song);
  assert.equal(first.provider, "none");
  assert.equal(second.provider, "none");
  assert.equal(requests, 2);
});

test("TTML preserves joined syllables, nested timing, voice alignment and skips translations", () => {
  const service = loadLyricsService();
  const lines = service.__parseTtml(`<tt><body><div>
    <p begin='1s' end='4s' ttm:agent='v2'><span><span begin='1s' end='1.5s'>Ano</span><span begin='1.5s' end='2s'>ther</span> <span begin='2s' end='4s'>day</span></span><span ttm:role='x-translation'>Un autre jour</span></p>
  </div></body></tt>`);
  assert.equal(lines[0].text, 'Another day');
  assert.equal(lines[0].words.length, 3);
  assert.equal(lines[0].words[1].joinedWithPrev, true);
  assert.equal(lines[0].words[2].joinedWithPrev, false);
  assert.equal(lines[0].align, 'right');
  assert.equal(lines[0].duration, 3);
});

test("untimed TTML spans remain line-synced and do not invent word timestamps", () => {
  const lines = loadLyricsService().__parseTtml(`<tt><p begin="1s" end="4s"><span>Hello</span> world</p></tt>`);
  assert.equal(lines[0].text, 'Hello world');
  assert.equal(lines[0].words, undefined);
});

test("enhanced LRC retains word timing and applies the declared offset", () => {
  const lines = loadLyricsService().parseLrc('[offset:+100]\n[00:01]<00:01.00>Slow <00:02.00>flow<00:03.00>\n[00:04]Next');
  assert.equal(lines[0].time, 1.1);
  assert.equal(lines[0].words[0].text, 'Slow');
  assert.equal(lines[0].words[0].start, 1.1);
  assert.equal(lines[0].words[0].end, 2.1);
  assert.equal(lines[0].words[1].end, 3.1);
});

test("lyrics candidates outside the public HTTPS policy never reach fetch", async () => {
  const unsafe = ["http://example.test/words", "https://localhost./words", "https://[fd00::1]/words",
    "https://name@example.test/words", "file:///words", "bad URL"];
  for (const url of unsafe) {
    const downloads = [];
    const service = loadLyricsService(async input => {
      const address = String(input);
      if (address.startsWith("https://lyrics-api.binimum.org/")) return { ok: true, json: async () => ({
        results: [url, "https://example.test/safe"].map(lyricsUrl => ({
          track_name: "Song A", artist_name: "Artist One", duration: 210, timing_type: "word", lyricsUrl,
        })),
      }) };
      if (!address.includes("lrclib.net") && !address.includes("lyricsplus.binimum.org")) downloads.push(address);
      return { ok: false };
    });
    await service.getSongLyrics({ title: "Song A", artist: "Artist One", duration: 210 });
    assert.deepEqual(downloads, ["https://example.test/safe"]);
  }
});

test("a real word-timed result wins over an available line-synced match", async () => {
  const service = loadLyricsService(async url => {
    const address = String(url);
    if (address.includes('lrclib.net')) return { ok: true, json: async () => [{
      trackName: 'Song A', artistName: 'Artist One', duration: 210, syncedLyrics: '[00:01]Line only',
    }] };
    if (address.includes('binimum.org')) return { ok: true, json: async () => ({ results: [{
      track_name: 'Song A', artist_name: 'Artist One', duration: 210,
      timing_type: 'word', lyricsUrl: 'https://example.test/song.ttml',
    }] }) };
    return { ok: true, text: async () => '<tt><p begin="1s" end="2s"><span begin="1s" end="2s">Singing</span></p></tt>' };
  });
  const result = await service.getSongLyrics({ title: 'Song A', artist: 'Artist One', duration: 210 });
  assert.equal(result.provider, 'apple');
  assert.equal(result.lines[0].words[0].start, 1);
  assert.equal(result.lines[0].words[0].end, 2);
});

test('Tere Bin soundtrack collaborators outrank a lead-artist compilation with different timestamps', async () => {
  const service = loadLyricsService(async url => String(url).includes('lrclib.net') ? {
    ok: true, headers: { get: () => 'application/json' }, json: async () => [
      { trackName: 'Tere Bin (From "Simmba")', artistName: 'Rahat Fateh Ali Khan', albumName: 'World Music Day', duration: 230,
        syncedLyrics: '[00:01.44]Compilation intro\n[00:21.98]Compilation phrase' },
      { trackName: 'Tere Bin (From "Simmba")', artistName: 'Rahat Fateh Ali Khan, Asees Kaur, Tanishk Bagchi',
        albumName: 'Tere Bin (From "Simmba")', duration: 230, syncedLyrics: '[00:22.65]Soundtrack phrase\n[00:28.18]Next phrase' },
    ],
  } : { ok: false });
  const result = await service.getSongLyrics({ title: 'Tere Bin (From "Simmba")',
    artist: 'Rahat Fateh Ali Khan, Asees Kaur, Tanishk Bagchi', album: 'Tere Bin (From "Simmba")', duration: 230 });
  assert.equal(result.artistName, 'Rahat Fateh Ali Khan, Asees Kaur, Tanishk Bagchi');
  assert.equal(result.lines.find(line => !line.isBreak).time, 22.65);
});

test('Romanized phrase timing is not presented as individual word timing', () => {
  const lines = loadLyricsService().__parseTtml(`<tt><p begin="1s" end="4s">
    <span begin="1s" end="2s">नमस्ते</span> <span begin="2s" end="4s">दुनिया</span>
    <span ttm:role="x-roman" begin="1s" end="4s">Namaste duniya</span>
  </p></tt>`);
  assert.equal(lines[0].text, 'Namaste duniya');
  assert.equal(lines[0].words, undefined);
  assert.equal(lines[0].time, 1);
  assert.equal(lines[0].duration, 3);
});

test('Romanized text remains the default when its source supplies only line timing', () => {
  const lines = loadLyricsService().__parseTtml(`<tt><p begin="1s" end="4s"><span begin="1s" end="2s">नमस्ते</span> <span begin="2s" end="4s">दुनिया</span><span ttm:role="x-roman">Namaste duniya</span></p></tt>`);
  assert.equal(lines[0].text, 'Namaste duniya');
  assert.equal(lines[0].words, undefined);
});

test('Romanized results are selected instead of Urdu, Punjabi, Hindi or mixed-script variants', async () => {
  const scripts = ['تیرے بن', 'ਤੇਰੇ ਬਿਨ', 'तेरे बिन', 'Tere ਬਿਨ'];
  const service = loadLyricsService(async url => String(url).includes('lrclib.net') ? {
    ok: true, headers: { get: () => 'application/json' }, json: async () => [
      ...scripts.map(text => ({ trackName: 'Tere Bin', artistName: 'Artist One', duration: 230, syncedLyrics: `[00:01]${text}` })),
      { trackName: 'Tere Bin', artistName: 'Artist One', duration: 230, syncedLyrics: '[00:01]Tere bin\n[00:04]Dil mera' },
    ],
  } : { ok: false });
  const result = await service.getSongLyrics({ title: 'Tere Bin', artist: 'Artist One', duration: 230 });
  assert.equal(result.lines[0].text, 'Tere bin');
  assert.equal(result.synced, true);
});

test('another-script-only lyrics are not silently displayed or persisted as Romanized', async () => {
  const service = loadLyricsService(async url => String(url).includes('lrclib.net') ? {
    ok: true, headers: { get: () => 'application/json' }, json: async () => [{
      trackName: 'Song A', artistName: 'Artist One', duration: 210, syncedLyrics: '[00:01]تیرے بن', plainLyrics: 'تیرے بن',
    }],
  } : { ok: false });
  const result = await service.getSongLyrics({ title: 'Song A', artist: 'Artist One', duration: 210 });
  assert.equal(result.provider, 'none');
  assert.equal(result.lines.length, 0);
});

test('a plain Romanized version is used when synced text has another script', async () => {
  const service = loadLyricsService(async url => String(url).includes('lrclib.net') ? {
    ok: true, headers: { get: () => 'application/json' }, json: async () => [{
      trackName: 'Song A', artistName: 'Artist One', duration: 210, syncedLyrics: '[00:01]तेरे बिन', plainLyrics: 'Tere bin',
    }],
  } : { ok: false });
  const result = await service.getSongLyrics({ title: 'Song A', artist: 'Artist One', duration: 210 });
  assert.equal(result.synced, false);
  assert.equal(result.lines[0].text, 'Tere bin');
});

test('word-timed Romanized TTML retains each supplied word timestamp', async () => {
  const service = loadLyricsService(async url => {
    if (String(url).includes('lrclib.net')) return { ok: false };
    if (String(url).includes('binimum.org')) return { ok: true, json: async () => ({ results: [{
      track_name: 'Song A', artist_name: 'Artist One', duration: 210, timing_type: 'word', lyricsUrl: 'https://example.test/romanized',
    }] }) };
    return { ok: true, text: async () => '<tt><p begin="1s" end="4s"><span begin="1s" end="2s">नमस्ते</span> <span begin="2s" end="4s">दुनिया</span><span ttm:role="x-roman"><span begin="1s" end="2s">Namaste</span> <span begin="2s" end="4s">duniya</span></span></p></tt>' };
  });
  const result = await service.getSongLyrics({ title: 'Song A', artist: 'Artist One', duration: 210 });
  assert.equal(result.provider, 'apple');
  assert.equal(result.lines[0].text, 'Namaste duniya');
  assert.equal(result.lines[0].words[1].start, 2);
  assert.equal(result.lines[0].words[1].end, 4);
});

test('a line fallback still allows a core-title word-timing lookup', async () => {
  const service = loadLyricsService(async url => {
    const address = String(url);
    if (address.includes('lrclib.net')) return { ok: true, headers: { get: () => 'application/json' }, json: async () => [{
      trackName: 'Song A - Theme', artistName: 'Artist One', duration: 210, syncedLyrics: '[00:01]Line fallback',
    }] };
    if (address.includes('binimum.org')) {
      const title = new URL(address).searchParams.get('track');
      return { ok: true, json: async () => ({ results: title === 'Song A' ? [{
        track_name: 'Song A', artist_name: 'Artist One', duration: 210, timing_type: 'word', lyricsUrl: 'https://example.test/words',
      }] : [] }) };
    }
    return { ok: true, text: async () => '<tt><p begin="1s" end="3s"><span begin="1s" end="2s">Word</span> <span begin="2s" end="3s">timing</span></p></tt>' };
  });
  assert.equal((await service.getSongLyrics({ title: 'Song A - Theme', artist: 'Artist One', duration: 210 })).provider, 'apple');
});

function romanizationFetch({ segments = ['Namaste\nduniya'], extraArtist = 'Artist One', rich = true } = {}) {
  return async url => {
    const address = String(url);
    if (address.includes('lrclib.net')) return { ok: true, headers: { get: () => 'application/json' }, json: async () => [{
      trackName: 'Song A', artistName: 'Artist One', duration: 184, syncedLyrics: '[00:11.68]नमस्ते दुनिया',
    }] };
    if (address.includes('lyricsplus.binimum.org')) return rich ? { ok: true, json: async () => ({
      metadata: { title: 'Song A', artist: extraArtist, totalDuration: '3:04' },
      lyrics: [{ time: 11683, duration: 5918, text: 'नमस्ते दुनिया', syllabus: [
        { time: 11683, duration: 261, text: 'नमस्ते ' }, { time: 11944, duration: 5657, text: 'दुनिया' },
      ] }],
    }) } : { ok: false };
    if (address.includes('translate.googleapis.com')) {
      const params = new URL(address).searchParams;
      assert.equal(params.get('dt'), 'rm');
      assert.equal(params.get('sl'), 'auto');
      return { ok: true, json: async () => [segments.map(text => [null, 'English translation must not be used', null, text])] };
    }
    return { ok: false };
  };
}

test('automatic Romanization restores another-script lyrics while preserving every supplied word timestamp', async () => {
  const service = loadLyricsService(romanizationFetch());
  const result = await service.getSongLyrics({ title: 'Song A', artist: 'Artist One', duration: 184 });
  assert.equal(result.provider, 'lyricsplus');
  assert.equal(result.synced, true);
  assert.equal(result.lines[0].text, 'Namaste duniya');
  assert.equal(result.lines[0].time, 11.683);
  assert.equal(result.lines[0].words[0].start, 11.683);
  assert.equal(result.lines[0].words[0].end, 11.944);
  assert.equal(result.lines[0].words[1].start, 11.944);
  assert.equal(result.lines[0].words[1].end, 17.601);
  assert.equal(result.plainLyrics, undefined);
});

test('partial or non-Roman conversion responses never produce incorrectly aligned words', async () => {
  for (const segments of [['Namaste'], ['Namaste\nदुनिया'], [null]]) {
    const service = loadLyricsService(romanizationFetch({ segments }));
    const result = await service.getSongLyrics({ title: 'Song A', artist: 'Artist One', duration: 184 });
    assert.equal(result.provider, 'none');
    assert.equal(result.lines.length, 0);
  }
});

test('a mismatched additional source is rejected and original line timing survives Romanization', async () => {
  for (const options of [{ extraArtist: 'Different Artist' }, { rich: false }]) {
    const service = loadLyricsService(romanizationFetch({ ...options, segments: ['Namaste duniya'] }));
    const result = await service.getSongLyrics({ title: 'Song A', artist: 'Artist One', duration: 184 });
    assert.equal(result.provider, 'lrclib');
    const vocal = result.lines.find(line => !line.isBreak);
    assert.equal(vocal.time, 11.68);
    assert.equal(vocal.text, 'Namaste duniya');
    assert.equal(vocal.words, undefined);
  }
});

test('parallel lyric lookups serialize cache writes and persist both songs without read/modify/write races', async () => {
  const writes = [];
  const release = [];
  let reads = 0;
  const service = loadLyricsService(async url => {
    const address = new URL(String(url));
    if (!address.hostname.includes('lrclib')) return { ok: false };
    return { ok: true, headers: { get: () => 'application/json' }, json: async () => [{
      trackName: address.searchParams.get('track_name'), artistName: 'Artist One', duration: 184,
      syncedLyrics: '[00:01]Hello world',
    }] };
  }, {
    getItem: async () => { reads++; return null; },
    setItem: async (_key, value) => { writes.push(JSON.parse(value)); await new Promise(resolve => release.push(resolve)); },
  });
  await Promise.all(['Song A', 'Song B'].map(title => service.getSongLyrics({ title, artist: 'Artist One', duration: 184 })));
  assert.equal(reads, 1, 'load persistent data once instead of reading it for every write');
  assert.equal(writes.length, 1, 'the second write waits for the first');
  release.shift()();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(writes.length, 2);
  assert.equal(Object.keys(writes[1]).length, 2);
  release.shift()();
});

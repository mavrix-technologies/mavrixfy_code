const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function loadClient(searchImpl, directSearchImpl = async () => [], dev = false, fetch = globalThis.fetch) {
  const { apiUrlPolicy, loadTsModule } = require('./helpers/load-ts-module.cjs');
  const globals = {
    fetch,
    AbortController,
    TextDecoder,
    URL,
    setTimeout,
    clearTimeout,
    process: { env: {} },
    __DEV__: dev,
  };
  const baseImports = {
    '@/lib/apiUrlPolicy': apiUrlPolicy,
    '@/utils/asyncUtils': loadTsModule('src/utils/asyncUtils.ts', {}, { AbortController, setTimeout, clearTimeout, fetch }),
    '@/lib/searchRepository': {
      searchRepository: searchImpl || (async () => ({ songs: [] })),
    },
    '@/services/audio/preferredJioSaavnStream': {
      normalizeRecordingTitle: title => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(),
      searchDirectJioSaavnSongs: directSearchImpl,
      stripOfficialTitleNoise: title => title,
      matchesOfficialJioSaavnFallback: (expected, song) => expected.title === song.title && expected.artist === song.artist,
    },
  };
  const cache = new Map();
  function loadTs(filePath) {
    if (cache.has(filePath)) return cache.get(filePath);
    const module = { exports: {} };
    cache.set(filePath, module.exports);
    vm.runInNewContext(
      ts.transpileModule(fs.readFileSync(filePath, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
      }).outputText,
      {
        module,
        exports: module.exports,
        ...globals,
        require(name) {
          if (name.startsWith('./assistant')) return loadTs(`src/services/ai/${name.slice(2)}.ts`);
          assert.ok(name in baseImports, `unexpected import ${name}`);
          return baseImports[name];
        },
      }
    );
    return module.exports;
  }
  return loadTs('src/services/ai/musicAssistantClient.ts');
}

test('parseGradioSseResponse extracts action, mood, playlistTitle, and queries from Gradio SSE', () => {
  const { parseGradioSseResponse } = loadClient();
  const sse = [
    'event: generating',
    'data: null',
    '',
    'event: complete',
    'data: ["{\\"action\\": \\"create_playlist\\", \\"playlistTitle\\": \\"Late Night Chill\\", \\"reply\\": \\"Here is your mix!\\", \\"mood\\": \\"chill\\", \\"queries\\": [\\"Kesariya - Arijit Singh\\", \\"Ilahi - Arijit Singh\\"]}"]',
    '',
  ].join('\n');

  const plan = parseGradioSseResponse(sse);
  assert.equal(plan.action, 'create_playlist');
  assert.equal(plan.playlistTitle, 'Late Night Chill');
  assert.equal(plan.mood, 'chill');
  assert.equal(plan.reply, 'Here is your mix!');
  assert.deepEqual(Array.from(plan.queries), ['Kesariya - Arijit Singh', 'Ilahi - Arijit Singh']);
});

test('askMavrixfyAi sends Gradio POST + GET and parses response', async () => {
  const { askMavrixfyAi } = loadClient();
  const calls = [];
  const fetchMock = async (url, init) => {
    calls.push({ url, method: init?.method || 'GET', body: init?.body });
    if (url.endsWith('/gradio_api/call/chat')) {
      return { ok: true, status: 200, json: async () => ({ event_id: 'evt-123' }) };
    }
    if (url.endsWith('/gradio_api/call/chat/evt-123')) {
      return {
        ok: true,
        status: 200,
        text: async () => 'event: complete\ndata: ["{\\"action\\":\\"suggest_songs\\",\\"reply\\":\\"Enjoy!\\",\\"queries\\":[\\"Tum Hi Ho - Arijit Singh\\"]}"]\n',
      };
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const plan = await askMavrixfyAi({
    prompt: '5 sad hindi songs',
    baseUrl: 'https://assistant-example.hf.space',
    languages: ['hindi', 'punjabi'],
    recentTitles: ['Kesariya'],
    fetchImpl: fetchMock,
  });

  assert.equal(calls.length, 2);
  assert.equal(calls[0].method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].body), { data: ['5 sad hindi songs', 'hindi, punjabi', 'Kesariya'] });
  assert.equal(plan.action, 'suggest_songs');
  assert.deepEqual(Array.from(plan.queries), ['Tum Hi Ho - Arijit Singh']);
});

test('resolveAiSongQueries deduplicates resolved songs across queries', async () => {
  const { resolveAiSongQueries } = loadClient(async (q) => ({
    songs: q.includes('A')
      ? [{ id: 's1', title: 'Song 1', artist: 'Artist' }]
      : [{ id: 's1', title: 'Song 1', artist: 'Artist' }],
  }));

  const songs = await resolveAiSongQueries(['Song 1 - Artist', 'Song 1 \u2014 Artist'], ['hindi']);
  assert.equal(songs.length, 1);
  assert.equal(songs[0].id, 's1');
});

test('parseGradioSseResponse filters placeholder queries and extracts rich curator fields', () => {
  const { parseGradioSseResponse } = loadClient();
  const inner = JSON.stringify({
    action: 'create_playlist',
    reply: 'Curated a midnight mix.',
    vibeSummary: 'Warm acoustic indie grooves.',
    mood: 'Late Night',
    energy: 'chill',
    playlistTitle: 'Midnight Sukoon',
    playlistDescription: 'Late night Hindi indie.',
    tags: ['Chill', 'Indie'],
    followUpSuggestions: ['Make it upbeat', 'Add 5 more'],
    queries: ['Song - Artist', 'Kasoor - Prateek Kuhad', 'kasoor - prateek kuhad'],
  });
  const sse = `event: complete\ndata: ${JSON.stringify([inner])}\n`;
  const plan = parseGradioSseResponse(sse);

  assert.equal(plan.vibeSummary, 'Warm acoustic indie grooves.');
  assert.equal(plan.energy, 'chill');
  assert.equal(plan.playlistDescription, 'Late night Hindi indie.');
  assert.deepEqual(Array.from(plan.tags), ['Chill', 'Indie']);
  assert.deepEqual(Array.from(plan.followUpSuggestions), ['Make it upbeat', 'Add 5 more']);
  assert.deepEqual(Array.from(plan.queries), ['Kasoor - Prateek Kuhad']);
});

test('askMavrixfyAi sends structured JSON context when currentSongTitle or history is present', async () => {
  const { askMavrixfyAi } = loadClient();
  let capturedBody = null;
  const fetchMock = async (url, init) => {
    if (url.endsWith('/gradio_api/call/chat')) {
      capturedBody = JSON.parse(init.body);
      return { ok: true, status: 200, json: async () => ({ event_id: 'evt-ctx' }) };
    }
    return {
      ok: true,
      status: 200,
      text: async () => `event: complete\ndata: ${JSON.stringify([JSON.stringify({ action: 'suggest_songs', reply: 'Here you go', queries: ['Ilahi - Arijit Singh'] })])}\n`,
    };
  };

  await askMavrixfyAi({
    prompt: 'More like this',
    baseUrl: 'https://assistant-example.hf.space',
    languages: ['hindi'],
    recentTitles: ['Kesariya'],
    currentSongTitle: 'Tum Hi Ho - Arijit Singh',
    history: [{ role: 'user', content: '5 sad hindi songs' }],
    fetchImpl: fetchMock,
  });

  const ctx = JSON.parse(capturedBody.data[2]);
  assert.equal(ctx.currentSong, 'Tum Hi Ho - Arijit Singh');
  assert.deepEqual(ctx.recentSongs, ['Kesariya']);
  assert.equal(ctx.history.length, 1);
});

test('parseGradioSseResponse surfaces Gradio event:error title and message', () => {
  const { parseGradioSseResponse } = loadClient();
  const sse = 'event: error\ndata: {"error":"You have exceeded your ZeroGPU runs limit.","title":"ZeroGPU quota exceeded"}\n';
  assert.throws(
    () => parseGradioSseResponse(sse),
    /ZeroGPU quota exceeded: You have exceeded your ZeroGPU runs limit\./
  );
});

test('askMavrixfyAi calls single-request /api/chat when baseUrl is a Vercel endpoint', async () => {
  const { askMavrixfyAi } = loadClient();
  let captured = null;
  const fetchMock = async (url, init) => {
    captured = { url, method: init.method, body: JSON.parse(init.body) };
    return {
      ok: true,
      status: 200,
      json: async () => ({
        action: 'create_playlist',
        reply: 'Built a chill mix.',
        playlistTitle: 'Vercel Chill',
        queries: ['Kasoor - Prateek Kuhad'],
      }),
    };
  };

  const plan = await askMavrixfyAi({
    prompt: 'Chill hindi mix',
    languages: ['hindi'],
    recentTitles: ['Kesariya'],
    baseUrl: 'https://mavrixfy-ai.vercel.app',
    fetchImpl: fetchMock,
  });

  assert.equal(captured.url, 'https://mavrixfy-ai.vercel.app/api/chat');
  assert.equal(captured.method, 'POST');
  assert.equal(plan.playlistTitle, 'Vercel Chill');
  assert.deepEqual(Array.from(plan.queries), ['Kasoor - Prateek Kuhad']);
});

test('provider errors reach the screen instead of returning a canned reply', async () => {
  const { askMavrixfyAi } = loadClient();
  const fetchMock = async () => ({ ok: false, status: 503, json: async () => ({}) });
  await assert.rejects(askMavrixfyAi({ prompt: 'hi', baseUrl: 'https://example.test', fetchImpl: fetchMock }), /503/);
});

test('release without Expo client environment variables uses the deployed assistant', async () => {
  const { askMavrixfyAi } = loadClient();
  const plan = await askMavrixfyAi({
    prompt: 'Suggest Hindi songs',
    fetchImpl: async (url, init) => {
      assert.equal(url, 'https://mavrixfy-ai.satvikpatel8373.workers.dev/api/chat');
      assert.equal(init.method, 'POST');
      return { ok: true, status: 200, json: async () => ({ reply: 'Try this mix', queries: ['Kasoor'] }) };
    },
  });
  assert.equal(plan.reply, 'Try this mix');
});

test('an explicitly empty endpoint stops before searching or sending context', async () => {
  const { askMavrixfyMusic } = loadClient(async () => assert.fail('should not search without a server'));
  await assert.rejects(askMavrixfyMusic({
    prompt: 'Suggest Hindi songs',
    baseUrl: '',
    fetchImpl: async () => assert.fail('should not send context without a server'),
  }), /server is not configured/);
});

test('a bare song title prefers the exact JioSaavn recording without filtering by listening language', async () => {
  const official = { id: 'BArxE6Mu', title: 'Sapphire', artist: 'Ed Sheeran', playCount: 14451860 };
  const searches = [];
  const { askMavrixfyMusic } = loadClient(async (term, _filter, _signal, _partial, options) => {
    searches.push({ term, options });
    return { songs: [{ id: 'wrapped', title: 'Sapphire', artist: 'Sound Tower' }] };
  }, async term => {
    assert.equal(term, 'Sapphire');
    return [
      { id: 'variant', title: 'Sapphire (Remix)', artist: 'Ed Sheeran', playCount: 20000000 },
      { id: 'different', title: 'Sapphire', artist: 'Another Artist', playCount: 100 },
      official,
    ];
  });
  const { plan, songs } = await askMavrixfyMusic({
    prompt: 'Sapphire',
    languages: ['hindi'],
    fetchImpl: async () => assert.fail('an exact title does not need a model request'),
  });
  assert.deepEqual(searches, [{ term: 'Sapphire', options: undefined }]);
  assert.match(plan.reply, /Sapphire by Ed Sheeran/);
  assert.deepEqual(Array.from(songs, song => song.id), [official.id]);
});

test('bare title can use the exact iTunes recording when direct JioSaavn search fails', async () => {
  const official = { id: 'itunes_123', title: 'Sapphire', artist: 'Ed Sheeran' };
  const { askMavrixfyMusic } = loadClient(async () => ({ songs: [
    { id: 'wrong', title: 'Sapphire', artist: 'Another Artist' }, official,
  ] }), async () => { throw new Error('JioSaavn unavailable'); });
  const { songs } = await askMavrixfyMusic({ prompt: 'Sapphire' });
  assert.deepEqual(Array.from(songs, song => song.id), [official.id]);
});

test('song facts use exact catalog tracks and never ask the model to fill missing metadata', async () => {
  const official = { id: 'one', title: 'Sapphire', artist: 'Ed Sheeran', album: 'Play', year: '2025', duration: 179 };
  const other = { ...official, id: 'two', artist: 'Sound Tower', duration: 200, year: '2026', playCount: 100 };
  const { askMavrixfyMusic } = loadClient(undefined, async () => [other, official]);
  const fetchImpl = async () => assert.fail('song facts should use verified metadata');
  for (const [prompt, expected] of [
    ['When was "Sapphire" by Ed Sheeran released?', /2025/],
    ['How long is Sapphire by Ed Sheeran?', /2:59/],
    ['Which album is Sapphire by Ed Sheeran on?', /on Play/],
    ['Who sings "Sapphire" by Ed Sheeran?', /Ed Sheeran/],
  ]) {
    const { plan, songs } = await askMavrixfyMusic({ prompt, fetchImpl });
    assert.match(plan.reply, expected);
    assert.deepEqual(Array.from(songs, song => song.id), [official.id]);
  }
  const miss = await askMavrixfyMusic({ prompt: 'When was Sapphire by Another Artist released?', fetchImpl });
  assert.equal(miss.songs.length, 0);
  assert.match(miss.plan.reply, /couldn't verify/);
});

test('only the supported taste summary and recent redacted chat are sent to the model', async () => {
  const { askMavrixfyAi } = loadClient();
  await askMavrixfyAi({
    prompt: 'Email me at fan@example.com',
    baseUrl: 'https://example.test',
    tasteProfile: { topArtists: ['Ed Sheeran'], dominantLanguages: ['english'], recentSearches: ['private search'] },
    history: [
      { role: 'user', content: 'old hidden message' },
      ...Array.from({ length: 6 }, () => ({ role: 'user', content: 'Call +1 (555) 123-4567' })),
    ],
    fetchImpl: async (_url, init) => {
      const sent = JSON.parse(init.body);
      assert.match(sent.prompt, /\[email\]/);
      assert.equal(sent.context.history.length, 6);
      assert.match(sent.context.history[0].content, /\[phone\]/);
      assert.deepEqual(sent.context.tasteProfile, { topArtists: ['Ed Sheeran'], dominantLanguages: ['english'] });
      assert.doesNotMatch(init.body, /private search|old hidden message|fan@example.com|123-4567/);
      return { ok: true, json: async () => ({ action: 'chat', reply: 'Hi' }) };
    },
  });
});

test('the assistant sends verified catalog metadata, rejects unknown IDs, and respects the requested count', async () => {
  const catalog = [
    { id: 's1', title: 'Ilahi', artist: 'Arijit Singh' },
    { id: 's2', title: 'Kasoor', artist: 'Prateek Kuhad' },
  ];
  const { askMavrixfyMusic } = loadClient(async () => ({ songs: catalog }));
  let context;
  const result = await askMavrixfyMusic({
    prompt: 'Suggest 1 Hindi road trip song',
    languages: ['hindi'],
    baseUrl: 'https://example.test',
    fetchImpl: async (_url, init) => {
      context = JSON.parse(init.body).context;
      return {
        ok: true,
        json: async () => ({
          action: 'play_song', reply: 'Try Ilahi for that trip.', songIds: ['unknown', 's1', 's2'],
        }),
      };
    },
  });

  assert.equal(context.app.name, 'Mavrixfy');
  assert.equal(context.requestedCount, 1);
  assert.deepEqual(context.catalogSongs, catalog);
  assert.equal(result.plan.action, 'suggest_songs');
  assert.deepEqual(Array.from(result.songs, song => song.id), ['s1']);
});

test('catalog search results cannot substitute an unrelated song for a named track', async () => {
  const { askMavrixfyMusic } = loadClient(async () => ({
    songs: [{ id: 'wrong', title: 'Wrong Song', artist: 'Different Artist' }],
  }));
  const result = await askMavrixfyMusic({
    prompt: 'Play Ilahi by Arijit Singh',
    baseUrl: 'https://example.test',
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ action: 'play_song', reply: 'Here is Ilahi.', queries: ['Ilahi - Arijit Singh'] }),
    }),
  });

  assert.equal(result.plan.action, 'chat');
  assert.equal(result.songs.length, 0);
  assert.match(result.plan.reply, /could not verify/);
});

test('a mix lists one recording when different catalog entries reorder the same artist credits', async () => {
  const recordings = [
    { id: 'original', title: 'Late Night Drive', artist: 'Manni Sandhu, Rav Hanjra & Tegi Pannu' },
    { id: 'duplicate', title: 'Late Night Drive', artist: 'Tegi Pannu, Manni Sandhu, Rav Hanjra' },
    { id: 'remix', title: 'Late Night Drive (Remix)', artist: 'Manni Sandhu, Rav Hanjra, Tegi Pannu' },
  ];
  const { askMavrixfyMusic } = loadClient(async () => ({ songs: recordings }));
  const { songs } = await askMavrixfyMusic({
    prompt: 'Make a late night drive mix',
    baseUrl: 'https://example.test',
    fetchImpl: async (_url, init) => {
      assert.deepEqual(JSON.parse(init.body).context.catalogSongs.map(song => song.id), ['original', 'remix']);
      return { ok: true, json: async () => ({ action: 'create_playlist', reply: 'Here is a mix.', songIds: ['original', 'duplicate', 'remix'] }) };
    },
  });
  assert.deepEqual(Array.from(songs, song => song.id), ['original', 'remix']);
});

test('greetings receive the provider reply and Mavrixfy app context without searching for songs', async () => {
  const { askMavrixfyMusic } = loadClient(async () => assert.fail('greetings should not search'));
  const { plan, songs } = await askMavrixfyMusic({
    prompt: 'Hi!',
    baseUrl: 'https://example.test',
    fetchImpl: async (_url, init) => {
      assert.equal(JSON.parse(init.body).context.app.name, 'Mavrixfy');
      return { ok: true, json: async () => ({ action: 'chat', reply: 'Hi! What would you like to hear?' }) };
    },
  });
  assert.equal(plan.reply, 'Hi! What would you like to hear?');
  assert.equal(songs.length, 0);
});

test('Vercel forwards catalog context to the provider and rejects an unstructured reply', async (t) => {
  const { default: handler } = await import('./vercel-ai/api/chat.mjs');
  const previousKey = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = 'local-regression-test';
  t.after(() => {
    if (previousKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = previousKey;
  });

  let providerReply = JSON.stringify({ action: 'suggest_songs', reply: 'Try Ilahi.', songIds: ['track-1'] });
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const { messages } = JSON.parse(init.body);
    assert.match(messages[0].content, /Never invent an ID/);
    assert.match(messages.at(-1).content, /"id":"track-1"/);
    return { ok: true, json: async () => ({ choices: [{ message: { content: providerReply } }] }) };
  });

  const request = {
    method: 'POST',
    body: { prompt: 'Suggest a road trip song', context: { catalogSongs: [{ id: 'track-1', title: 'Ilahi' }] } },
  };
  const invoke = async () => {
    const response = {
      setHeader() {},
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; },
    };
    await handler(request, response);
    return response;
  };

  const verified = await invoke();
  assert.equal(verified.statusCode, 200);
  assert.deepEqual(verified.body.songIds, ['track-1']);
  providerReply = 'This reply did not follow the response schema.';
  assert.equal((await invoke()).statusCode, 502);
});

test('the Worker blocks limited and oversized requests before invoking Gemini', async (t) => {
  const { default: worker } = await import('../workers/mavrixfy-ai/src/index.js');
  let providerCalls = 0;
  let allowed = false;
  t.mock.method(globalThis, 'fetch', async (_url, request) => {
    providerCalls++;
    assert.equal(request.headers['x-goog-api-key'], 'personal-test-key-123456789');
    return Response.json({ candidates: [{ content: { parts: [{ text: '{"action":"chat","reply":"Hello","queries":[]}' }] } }] });
  });
  const env = {
    GEMINI_API_KEY: 'test',
    AI_CHAT_LIMITER: { limit: async ({ key }) => {
      assert.equal(key, '203.0.113.10');
      return { success: allowed };
    } },
  };
  const request = body => new Request('https://example.test/api/chat', {
    method: 'POST', headers: { 'CF-Connecting-IP': '203.0.113.10', 'X-Gemini-API-Key': 'personal-test-key-123456789' }, body,
  });
  const blocked = await worker.fetch(request('{"prompt":"Hello"}'), env);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('Retry-After'), '60');
  allowed = true;
  assert.equal((await worker.fetch(request(JSON.stringify({ prompt: 'x'.repeat(17000) })), env)).status, 413);
  assert.equal(providerCalls, 0);
  assert.equal((await worker.fetch(request('{"prompt":"Hello"}'), env)).status, 200);
  assert.equal(providerCalls, 1);
});

test('the app displays verified live tracks when the backend selects live search for a freeform prompt', async () => {
  const official = { id: 'official', title: 'Ashke', artist: 'Karan Aujla & MXRCI', duration: 180 };
  const { askMavrixfyMusic } = loadClient(undefined, async search => search.startsWith('Ashke') ? [official] : []);
  const result = await askMavrixfyMusic({
    prompt: 'What are people in India putting on repeat?',
    baseUrl: 'https://example.test',
    fetchImpl: async (_url, init) => {
      const sent = JSON.parse(init.body);
      assert.equal(sent.prompt, 'What are people in India putting on repeat?');
      assert.equal(sent.context.freshMusic, undefined);
      return { ok: true, json: async () => ({
        action: 'suggest_songs', reply: 'From the current India chart.', liveProvider: 'apple-chart',
        queries: ['Ashke - Karan Aujla & MXRCI', 'Fake Song - Incorrect Artist'],
        sources: [{ title: 'Apple Music India', url: 'https://music.apple.com/in/new/top-charts' }],
      }) };
    },
  });
  assert.equal(result.plan.reply, 'From the current India chart.');
  assert.equal(result.plan.sources.length, 1);
  assert.deepEqual(Array.from(result.songs, song => song.id), ['official']);
});

test('Ask AI receives Google Search activity before the Worker finishes the live lookup', async t => {
  const { default: worker } = await import('../workers/mavrixfy-ai/src/index.js');
  const { askMavrixfyAi } = loadClient(undefined, undefined, true);
  const debug = [];
  let releaseSearch;
  const search = new Promise(resolve => { releaseSearch = resolve; });
  t.mock.method(globalThis, 'fetch', async (_url, request) => {
    const body = JSON.parse(request.body);
    if (!body.tools) {
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({
        action: 'chat', reply: 'Searching', queries: [], liveSearch: { query: 'Most played in India today', chartCountry: 'in' },
      }) }] } }] });
    }
    await search;
    const line = '1. दिलरुबा — Rito Riba & Siddhant Kaushal';
    return Response.json({ candidates: [{ content: { parts: [{ text: line }] }, groundingMetadata: {
      groundingChunks: [{ web: { uri: 'https://example.test/india-chart', title: 'India chart' } }],
      groundingSupports: [{ segment: { endIndex: Buffer.byteLength(line) }, groundingChunkIndices: [0] }],
      searchEntryPoint: { renderedContent: '<p>Google</p>' },
      webSearchQueries: ['most played songs in India today'],
    } }] });
  });
  const stages = [];
  const plan = await askMavrixfyAi({
    prompt: 'Search Google for the top 1 song in India today',
    onTrace: (label, detail) => debug.push([label, detail]),
    baseUrl: 'https://example.test',
    appContext: true,
    getGeminiKey: async () => 'personal-test-key-123456789',
    onProgress: stage => {
      stages.push(stage);
      if (stage === 'searching-google') releaseSearch();
    },
    fetchImpl: async (url, init) => {
      assert.match(init.headers.Accept, /application\/x-ndjson/);
      return worker.fetch(new Request(url, init), { AI_CHAT_LIMITER: { limit: async () => ({ success: true }) } });
    },
  });
  assert.deepEqual(stages, ['thinking', 'thinking', 'searching-google']);
  assert.ok(debug.some(([label, detail]) => label === 'Cited song line' && detail.includes('दिलरुबा')));
  assert.ok(debug.some(([label]) => label === 'Google evidence'));
  assert.doesNotMatch(JSON.stringify(debug), /personal-test-key/);
  assert.equal(plan.liveProvider, 'google');
  assert.match(plan.reply, /दिलरुबा/);
  assert.equal(plan.searchQueries[0], 'most played songs in India today');
  assert.equal(typeof plan.searchDurationMs, 'number');
});

test('the client preserves a streamed provider error even when frames span chunks', async () => {
  const { askMavrixfyAi } = loadClient();
  const stages = [];
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      controller.enqueue(encoder.encode('{"stage":"searching-'));
      controller.enqueue(encoder.encode('google"}\n{"error":"Provider quota reached","code":"AI_PERSONAL_QUOTA"}\n'));
      controller.close();
    },
  });
  await assert.rejects(askMavrixfyAi({
    prompt: 'Show live charts',
    baseUrl: 'https://example.test',
    onProgress: stage => stages.push(stage),
    fetchImpl: async () => new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson' } }),
  }), { code: 'AI_PERSONAL_QUOTA', message: 'Provider quota reached' });
  assert.deepEqual(stages, ['thinking', 'searching-google']);
});

test('the live backend prefers cited Google Search results and falls back to a fresh chart only when appropriate', async () => {
  const { lookupLiveMusic } = await import('./vercel-ai/lib/liveMusic.mjs');
  const prompt = 'Best trending song India today';
  const rawReply = 'संगीत\n1. **Ashke** — Karan Aujla & MXRCI\n2. Unsupported song — No Artist';
  const startIndex = Buffer.byteLength('संगीत\n');
  const endIndex = startIndex + Buffer.byteLength('1. **Ashke** — Karan Aujla & MXRCI');
  const google = await lookupLiveMusic({ prompt, requestedCount: 1, apiKey: 'test', fetchImpl: async (url, init) => {
    assert.match(url, /generativelanguage\.googleapis\.com/);
    const body = JSON.parse(init.body);
    assert.deepEqual(body.tools, [{ google_search: {} }]);
    assert.equal(body.generationConfig.responseMimeType, undefined);
    return Response.json({ candidates: [{ content: { parts: [{ text: rawReply }] }, groundingMetadata: {
      groundingChunks: [{ web: { uri: 'https://example.test/chart', title: 'Music chart' } }],
      groundingSupports: [{ segment: { startIndex, endIndex }, groundingChunkIndices: [0] }],
      searchEntryPoint: { renderedContent: '<p>Google Search</p>' },
    } }] });
  } });
  assert.equal(google.liveProvider, 'google');
  assert.match(google.reply, /Ashke — Karan Aujla & MXRCI \[1\]/);
  assert.doesNotMatch(google.reply, /Unsupported song/);
  assert.deepEqual(google.queries, ['Ashke - Karan Aujla & MXRCI']);

  const chart = updated => async url => {
    if (url.startsWith('https://music.apple.com/')) return new Response(null, { status: 502 });
    assert.match(url, /\/in\/music\/most-played/);
    return Response.json({ feed: { country: 'in', updated, results: [{ name: 'Ashke', artistName: 'Karan Aujla & MXRCI' }] } });
  };
  const fresh = await lookupLiveMusic({ prompt, chartCountry: 'in', fetchImpl: chart(new Date().toISOString()) });
  assert.equal(fresh.liveProvider, 'apple-chart');
  assert.match(fresh.reply, /Rankings vary by platform/);
  const temporaryOutage = await lookupLiveMusic({ prompt, chartCountry: 'in', fetchImpl: async () => new Response(null, { status: 502 }) });
  assert.deepEqual(temporaryOutage.queries, fresh.queries);
  assert.equal(temporaryOutage.chartUpdatedAt, fresh.chartUpdatedAt);
  const stale = await lookupLiveMusic({ prompt, chartCountry: 'in', fetchImpl: chart('2020-01-01T00:00:00Z') });
  assert.equal(stale.action, 'chat');
  const regional = await lookupLiveMusic({ prompt: 'Newest Gujarati songs today', fetchImpl: async () => assert.fail('a generic chart cannot answer this') });
  assert.equal(regional.action, 'chat');
});

test('the Worker lets the model decide whether a follow-up calls for live search', async t => {
  const { default: worker } = await import('../workers/mavrixfy-ai/src/index.js');
  let didSearch = false;
  let lookup = false;
  const query = 'Most played music in Canada this week';
  const respond = (text, groundingMetadata) => Response.json({ candidates: [{ content: { parts: [{ text }] }, groundingMetadata }] });
  t.mock.method(globalThis, 'fetch', async (_url, request) => {
    assert.equal(request.headers['x-goog-api-key'], 'personal-test-key-123456789');
    const body = JSON.parse(request.body);
    if (!body.tools) {
      assert.match(body.systemInstruction.parts[0].text, /Interpret the user's full request/);
      assert.match(body.contents[0].parts[0].text, /Canada/);
      return respond(JSON.stringify({ action: 'chat', reply: 'Hello', queries: [], ...(lookup ? { liveSearch: { query } } : {}) }));
    }
    didSearch = true;
    assert.equal(body.contents[0].parts[0].text, query);
    assert.doesNotMatch(request.body, /private detail/);
    return respond('Here is one match.\n1. Song Name — Artist Name', {
      groundingChunks: [{ web: { uri: 'https://example.test/chart', title: 'Canada chart' } }],
      groundingSupports: [{
        segment: { startIndex: Buffer.byteLength('Here is one match.\n'), endIndex: Buffer.byteLength('Here is one match.\n1. Song Name — Artist Name') },
        groundingChunkIndices: [0],
      }],
      searchEntryPoint: { renderedContent: '<p>Google Search</p>' },
    });
  });
  const env = { GEMINI_API_KEY: 'test', AI_CHAT_LIMITER: { limit: async () => ({ success: true }) } };
  const request = prompt => new Request('https://example.test/api/chat', { method: 'POST', headers: {
    'X-Gemini-API-Key': 'personal-test-key-123456789',
  }, body: JSON.stringify({
    prompt, context: { history: [{ role: 'user', content: 'I’m asking about Canada. This is a private detail.' }] },
  }) });
  assert.equal((await (await worker.fetch(request('Can you help me today?'), env)).json()).action, 'chat');
  assert.equal(didSearch, false);
  lookup = true;
  const response = await worker.fetch(request('What are they putting on repeat?'), env);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal((await response.json()).liveProvider, 'google');
  assert.equal(didSearch, true);
});

test('a top-ten India request uses the dated official playlist when Google cannot ground its answers', async () => {
  const { lookupLiveMusic } = await import('./vercel-ai/lib/liveMusic.mjs');
  const url = 'https://music.apple.com/in/playlist/top-100-india/pl.c0e98d2423e54c39b3df955c24df3cc5';
  const published = new Date().toISOString();
  const tracks = Array.from({ length: 12 }, (_, index) => ({
    title: `Original track - part ${index + 1}`, artistName: `Artist ${index + 1}`,
    rankingText: String(index + 1), contentDescriptor: { kind: 'song' },
  }));
  const chartPage = `<script id=schema:music-playlist type="application/ld+json">${JSON.stringify({ url, datePublished: published })}</script><script type="application/json" id="serialized-server-data">${JSON.stringify({
    data: [{
      intent: { contentDescriptor: { locale: { storefront: 'in' } } },
      data: { sections: [{ id: 'track-list - pl.c0e98d2423e54c39b3df955c24df3cc5', items: tracks }] },
    }],
  })}</script>`;
  const calls = [];
  const plan = await lookupLiveMusic({
    prompt: 'Best Treding top 10 song in india', chartCountry: 'in', requestedCount: 10, apiKey: 'test',
    fetchImpl: async (target, init) => {
      calls.push(target);
      if (target === url) return new Response(chartPage);
      assert.deepEqual(JSON.parse(init.body).tools, [{ google_search: {} }]);
      return Response.json({ candidates: [{ content: { parts: [{ text: '1. Unsourced — Fake Artist' }] },
        groundingMetadata: { groundingChunks: [{ web: { uri: url } }], searchEntryPoint: { renderedContent: '<p>Google</p>' } },
      }] });
    },
  });
  assert.match(calls[0], /generativelanguage\.googleapis\.com/);
  assert.equal(calls[1], url);
  assert.equal(plan.liveProvider, 'apple-chart');
  assert.equal(plan.chartUpdatedAt, published);
  assert.equal(plan.liveTracks.length, 10);
  assert.equal(plan.liveTracks[9].title, 'Original track - part 10');
  assert.doesNotMatch(plan.reply, /Unsourced|part 11/);
  const firstTrack = { id: 'catalog-song', ...plan.liveTracks[0], duration: 180 };
  const wrongTrack = { ...firstTrack, id: 'wrong-artist', artist: 'Different Artist' };
  const { askMavrixfyMusic } = loadClient(undefined, async query => {
    if (query === 'Original track - part 1 Artist 1') return [wrongTrack];
    return query === 'Original track - part 1' ? [firstTrack] : [];
  });
  const appResult = await askMavrixfyMusic({
    prompt: 'Best Treding top 10 song in india', baseUrl: 'https://example.test',
    fetchImpl: async (_endpoint, options) => {
      assert.equal(JSON.parse(options.body).context.requestedCount, 10);
      return Response.json({ ...plan, queries: [] });
    },
  });
  assert.deepEqual(Array.from(appResult.songs, song => song.id), ['catalog-song']);
});

test('debug streams chart extraction and playback matching without exposing credentials or saving traces in plans', async t => {
  const { default: worker } = await import('../workers/mavrixfy-ai/src/index.js');
  const key = 'personal-test-key-123456789';
  const song = { id: 'one', title: 'Morning', artist: 'First', duration: 180 };
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2031, 0, 1) });
  t.mock.method(globalThis, 'fetch', async url => {
    if (String(url).startsWith('https://music.apple.com/')) return new Response('', { status: 503 });
    assert.match(String(url), /rss\.marketingtools\.apple\.com/);
    return Response.json({ feed: { country: 'in', updated: new Date().toISOString(),
      results: [{ name: song.title, artistName: song.artist }, { name: 'Missing', artistName: 'Other' }] } });
  });
  for (const dev of [true, false]) {
    const { askMavrixfyMusic } = loadClient(undefined, async () => [song], dev);
    const events = [];
    const { plan, songs } = await askMavrixfyMusic({
      prompt: 'Top 2 songs in India', baseUrl: 'https://example.test',
      getGeminiKey: async () => key, onProgress: () => {},
      onTrace: (label, detail) => events.push([label, detail]),
      fetchImpl: async (url, init) => {
        assert.equal(JSON.parse(init.body).debugTrace, dev || undefined);
        return worker.fetch(new Request(url, init), { AI_CHAT_LIMITER: { limit: async () => ({ success: true }) } });
      },
    });
    assert.equal(plan.liveProvider, 'apple-chart');
    assert.equal(songs.length, 1);
    assert.equal(plan.trace, undefined);
    if (!dev) { assert.equal(events.length, 0); continue; }
    assert.doesNotMatch(JSON.stringify(events), new RegExp(key));
    for (const label of ['Direct India chart', 'GET playlist', 'GET chart feed', 'Chart verified',
      'Parsed tracks', 'JioSaavn', 'Catalog fallback', 'Matched', 'No match']) {
      assert.ok(events.some(([name]) => name === label), label);
    }
  }
});

test('local browser stream reaches playback without sending the prompt or Gemini credentials', async () => {
  const song = { id: 'test', title: 'Morning', artist: 'First', duration: 180 };
  const { askMavrixfyMusic } = loadClient(undefined, async () => [song], true);
  const trace = [];
  const localChartUrl = 'http://127.0.0.1:8081/__music_browser/india/1';
  const { plan, songs } = await askMavrixfyMusic({
    prompt: 'Top 1 song in India', baseUrl: 'https://example.test', localChartUrl,
    getGeminiKey: async () => assert.fail('must not read a key'),
    onTrace: label => trace.push(label),
    fetchImpl: async (url, init) => {
      assert.equal(url, localChartUrl);
      assert.equal(init.body, undefined);
      assert.deepEqual(Object.keys(init.headers), ['Accept']);
      const frames = [
        { trace: { local: true, label: 'Chrome', detail: 'Headless', ms: 1 } },
        { result: { action: 'suggest_songs', reply: 'Combined charts', queries: ['Morning - First'],
          liveTracks: [song], liveProvider: 'india-charts', sources: [{ title: 'India', url: 'https://kworb.net/' }] } },
      ];
      return new Response(frames.map(frame => JSON.stringify(frame)).join('\n'), {
        headers: { 'Content-Type': 'application/x-ndjson' },
      });
    },
  });
  assert.ok(trace.includes('Chrome'));
  assert.equal(plan.liveProvider, 'india-charts');
  assert.equal(songs[0].id, song.id);
});

test('only standalone current India rankings bypass the model', async () => {
  const { directIndiaChartCount } = await import('./vercel-ai/lib/liveMusic.mjs');
  assert.equal(directIndiaChartCount('Trending song in India'), 6);
  assert.equal(directIndiaChartCount('Best Treding top 10 song in india', 25), 10);
  assert.equal(directIndiaChartCount('भारत में टॉप ५ गाने बताओ।'), 5);
  assert.equal(directIndiaChartCount('India ke trending gaane batao', 25), 20);
  for (const prompt of ['Top Punjabi songs in India', 'Top songs in India 2020', 'Google trending songs in India',
    'Top Spotify songs in India', 'Top Arijit songs in India', 'Top songs in Canada', 'Play top songs in India']) {
    assert.equal(directIndiaChartCount(prompt), null);
  }
});

test('the Worker verifies identity, enforces both daily allowance limits, and switches to the personal key', async t => {
  const { DatabaseSync } = require('node:sqlite');
  const { exportJWK, generateKeyPair, SignJWT } = await import('jose');
  const { default: worker, AiChatAllowance } = await import('../workers/mavrixfy-ai/src/index.js');
  const project = 'example-project';
  const sharedKey = 'shared-test-key-123456789';
  const personalKey = 'personal-test-key-123456789';
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-09T22:00:00Z') });

  const allowance = new AiChatAllowance({ storage: {
    sql: {
      exec(query, ...values) {
        const statement = db.prepare(query);
        if (query.startsWith('SELECT')) return { toArray: () => statement.all(...values) };
        statement.run(...values);
      },
    },
    transactionSync(callback) {
      db.exec('BEGIN');
      try {
        const result = callback();
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  } }, { AI_FREE_DAILY_PER_USER: '1', AI_FREE_DAILY_TOTAL: '2' });

  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...await exportJWK(publicKey), kid: 'fixture' };
  const sign = (user, audience = project) => new SignJWT({ auth_time: Math.floor(Date.now() / 1000) })
    .setProtectedHeader({ alg: 'RS256', kid: jwk.kid })
    .setSubject(user)
    .setIssuer(`https://securetoken.google.com/${project}`)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(privateKey);

  const providerKeys = [];
  let chartReads = 0;
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    if (String(url).startsWith('https://www.googleapis.com/')) return Response.json({ keys: [jwk] });
    if (String(url).startsWith('https://music.apple.com/')) return new Response(null, { status: 503 });
    if (String(url).startsWith('https://rss.marketingtools.apple.com/')) {
      chartReads++;
      return Response.json({ feed: { country: 'in', updated: new Date().toISOString(),
        results: [{ name: 'One', artistName: 'Artist' }, { name: 'Two', artistName: 'Band' }] } });
    }
    assert.match(String(url), /gemini-3\.5-flash-lite:generateContent$/);
    assert.equal(JSON.parse(request.body).generationConfig.responseMimeType, 'application/json');
    const key = request.headers['x-goog-api-key'];
    providerKeys.push(key);
    if (key === 'invalid-test-key-123456789') {
      return Response.json({ error: { details: [{ reason: 'API_KEY_INVALID' }] } }, { status: 400 });
    }
    return Response.json({ candidates: [{ content: { parts: [{ text: '{"action":"chat","reply":"Hello","queries":[]}' }] } }] });
  });
  const env = {
    FIREBASE_PROJECT_ID: project,
    GEMINI_API_KEY: sharedKey,
    AI_CHAT_LIMITER: { limit: async () => ({ success: true }) },
    AI_CHAT_ALLOWANCE: {
      idFromName: name => name,
      get: () => ({ fetch: (url, init) => allowance.fetch(new Request(url, init)) }),
    },
  };
  const chat = headers => worker.fetch(new Request('https://example.test/api/chat', {
    method: 'POST', body: '{"prompt":"Hello"}', headers,
  }), env);
  const errorCode = async response => (await response.json()).code;
  const account = async (user, audience) => ({ Authorization: `Bearer ${await sign(user, audience)}` });

  assert.equal(await errorCode(await chat()), 'AI_SIGN_IN_REQUIRED');
  assert.equal(await errorCode(await chat(await account('wrong-project', 'other-project'))), 'AI_SIGN_IN_REQUIRED');
  const alice = await account('alice');
  const chart = headers => worker.fetch(new Request('https://example.test/api/chat', {
    method: 'POST', body: '{"prompt":"Top 1 song in India today"}', headers,
  }), env);
  assert.equal((await chart()).status, 401);
  assert.deepEqual((await (await chart(alice)).json()).queries, ['One - Artist']);
  const concurrent = await Promise.all([chat(alice), chat(alice)]);
  assert.deepEqual(concurrent.map(response => response.status).sort(), [200, 429]);
  assert.equal(await errorCode(concurrent.find(response => response.status === 429)), 'AI_FREE_LIMIT_REACHED');
  assert.equal((await chat(await account('bob'))).status, 200);
  assert.equal(await errorCode(await chat(await account('charlie'))), 'AI_FREE_LIMIT_REACHED');
  const stream = await chart({ ...alice, Accept: 'application/x-ndjson' });
  const events = (await stream.text()).trim().split('\n').map(line => JSON.parse(line));
  assert.equal(events[0].stage, 'checking-chart');
  assert.equal(events[1].result.liveProvider, 'apple-chart');
  assert.equal(chartReads, 1);
  assert.equal((await chat({ 'X-Gemini-API-Key': personalKey })).status, 200);
  assert.equal(await errorCode(await chat({ 'X-Gemini-API-Key': 'invalid-test-key-123456789' })), 'AI_PERSONAL_KEY_INVALID');
  assert.deepEqual(providerKeys, [sharedKey, sharedKey, personalKey, 'invalid-test-key-123456789']);
  t.mock.timers.setTime(new Date('2026-12-10T00:00:00Z').getTime());
  assert.equal((await chat(await account('alice'))).status, 200);
});

test('the app sends credentials in headers and preserves the free limit error', async () => {
  const { askMavrixfyAi } = loadClient();
  const personalKey = 'personal-test-key-123456789';
  const baseUrl = 'https://example.test';
  const common = {
    baseUrl,
    prompt: 'Hello',
    getIdToken: async () => 'signed-in-token',
  };
  await assert.rejects(askMavrixfyAi({
    ...common,
    fetchImpl: async (url, request) => {
      assert.equal(url, baseUrl + '/api/chat');
      assert.equal(request.headers.Authorization, 'Bearer signed-in-token');
      assert.doesNotMatch(request.body, /signed-in-token/);
      return Response.json({ code: 'AI_FREE_LIMIT_REACHED', error: 'Daily limit reached' }, { status: 429 });
    },
  }), { code: 'AI_FREE_LIMIT_REACHED' });
  await askMavrixfyAi({
    ...common,
    getGeminiKey: async () => personalKey,
    fetchImpl: async (url, request) => {
      assert.equal(request.headers.Authorization, undefined);
      assert.equal(request.headers['X-Gemini-API-Key'], personalKey);
      assert.doesNotMatch(url + request.body, new RegExp(personalKey));
      return Response.json({ action: 'chat', reply: 'Hello', queries: [] });
    },
  });
});

test('bare titles return multiple popular artist versions and follow-ups anchor cleanly without catalog pollution', async () => {
  const firstArtist = { id: 'a1', title: 'Echoes', artist: 'Artist One', playCount: 10000000 };
  const secondArtist = { id: 'a2', title: 'Echoes', artist: 'Artist Two', playCount: 450000 };
  const obscureCover = { id: 'a3', title: 'Echoes', artist: 'Random Cover', playCount: 150 };
  const { askMavrixfyMusic } = loadClient(
    async () => ({ songs: [] }),
    async () => [firstArtist, secondArtist, obscureCover],
  );
  const first = await askMavrixfyMusic({ prompt: 'Echoes', baseUrl: 'https://example.test' });
  assert.deepEqual(Array.from(first.songs, song => song.id), ['a1', 'a2']);

  const searchedTerms = [];
  const unrelatedCatalog = { id: 'u1', title: 'Unrelated Hit', artist: 'Other Singer' };
  const followUpPick = { id: 'f1', title: 'Echoes Acoustic', artist: 'Artist Two' };
  const { askMavrixfyMusic: askFollowUp } = loadClient(async (term) => {
    searchedTerms.push(term);
    if (term === 'Echoes Acoustic - Artist Two') return { songs: [followUpPick] };
    return { songs: [unrelatedCatalog] };
  });
  const followUp = await askFollowUp({
    prompt: 'need more',
    history: [
      { role: 'user', content: 'Echoes' },
      { role: 'assistant', content: 'I found 2 songs titled Echoes. | Tracks: Echoes - Artist One, Echoes - Artist Two' },
    ],
    baseUrl: 'https://example.test',
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        action: 'suggest_songs',
        reply: 'Here is another version.',
        queries: ['Echoes Acoustic - Artist Two'],
      }),
    }),
  });
  assert.equal(searchedTerms[0], 'Echoes');
  assert.deepEqual(Array.from(followUp.songs, song => song.id), ['f1']);
});
test('Mav verifies English, Hindi and Hinglish playback commands directly, even if the model hallucinated a different song', async () => {
  const one = { id: '1', title: 'Ilahi', artist: 'Arijit Singh' };
  const two = { id: '2', title: 'इलाही', artist: 'Arijit Singh' };
  const client = loadClient(undefined, async () => [one, two]);
  const wrong = { action: 'play_song', queries: ['Something Else - Wrong Artist'], reply: 'Playing another song' };
  for (const [command, id] of [['Hey Mav, play Ilahi by Arijit Singh.', '1'], ['Ilahi bajao', '1'], ['इलाही बजाओ।', '2']]) {
    const result = await client.resolveVoiceTurn(command, wrong, {});
    assert.equal(result.songs[0].id, id);
    assert.equal(result.plan.action, 'play_song');
    assert.doesNotMatch(result.plan.reply, /another song/);
  }
  const result = await client.askMavrixfyMusic({ prompt: 'Queue Ilahi by Arijit Singh', fetchImpl: () => assert.fail('no AI needed') });
  assert.equal(result.plan.action, 'queue_song');
  assert.equal(result.songs[0].id, '1');
  const miss = await client.resolveVoiceTurn('Play Ilahi by Unknown', wrong, {});
  assert.equal(miss.plan.action, 'chat');
  assert.equal(miss.songs.length, 0);
  const empty = await client.resolveVoiceTurn('Play something', wrong, {});
  assert.equal(empty.plan.action, 'chat');
  assert.doesNotMatch(empty.plan.reply, /playing/i);
});

test('voice POST sends the verified app guide, uses the saved key, and answers app help from local facts', async () => {
  const client = loadClient(undefined, undefined, false, async (url, init) => {
    assert.match(url, /api\/voice-chat$/);
    assert.equal(init.headers['X-Gemini-API-Key'], 'personal-test-key-123456789');
    assert.equal(init.headers.Authorization, undefined);
    const app = JSON.parse(init.body).context.app;
    assert.ok(JSON.stringify(app).length <= 2400);
    assert.match(app.help.lyrics, /Now Playing/);
    return Response.json({ transcript: 'How do I enable dark mode?', action: 'chat', reply: 'Wrong screen', queries: [] });
  });
  const { plan } = await client.askMavrixfyVoiceAudio({ audioBase64: 'YQ==', getGeminiKey: async () => 'personal-test-key-123456789' });
  assert.match(plan.reply, /Profile > Appearance/);
  const local = await client.askMavrixfyMusic({ prompt: 'Where can I find lyrics?', fetchImpl: () => assert.fail('no model') });
  assert.match(local.plan.reply, /Now Playing/);
});

test('a failed local browser uses a saved key only for a sourced fallback and never trusts unsourced rankings', async () => {
  const client = loadClient(undefined, undefined, true);
  const args = { prompt: 'Top 5 songs in India', localChartUrl: 'http://localhost:8081/__music_browser/india/5', baseUrl: 'https://example.test' };
  const fetchImpl = async (url, init) => {
    if (url === args.localChartUrl) throw Error('Network request failed');
    assert.equal(init.headers['X-Gemini-API-Key'], 'personal-test-key-123456789');
    assert.match(JSON.parse(init.body).prompt, /Search Google/);
    return Response.json({ action: 'suggest_songs', reply: 'Fake ranking', queries: ['Unverified - Someone'] });
  };
  const result = await client.askMavrixfyMusic({ ...args, fetchImpl, getGeminiKey: async () => 'personal-test-key-123456789' });
  assert.equal(result.songs.length, 0);
  assert.doesNotMatch(result.plan.reply, /Fake/);
  await assert.rejects(client.askMavrixfyMusic({ ...args, fetchImpl }), { code: 'LOCAL_CHART_OFFLINE' });
});

function loadTaste() {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/assistant/musicTaste.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { module, exports: module.exports });
  return module.exports;
}

test('first-use preferences override history, respect opt out and change suggestions by local time', () => {
  const { blankTaste, parseTaste, withTaste, tastePrompts } = loadTaste();
  const profile = parseTaste({ ...blankTaste(), artists: ['Asha', 'asha', 'test@example.org'],
    languages: ['Hindi'], genres: ['Indie'], times: ['Late night', 'Morning'], avoid: ['Other'] });
  const history = { topArtists: ['Other', 'Sonu'], dominantLanguages: ['French'] };
  assert.deepEqual(Array.from(withTaste(profile, history).topArtists), ['Asha', 'Sonu']);
  assert.deepEqual(Array.from(withTaste(profile, history).dominantLanguages), ['Hindi']);
  assert.match(tastePrompts(profile, 8)[0], /Morning Hindi Indie/);
  assert.match(tastePrompts(profile, 23)[0], /Late night/);
  assert.equal(parseTaste({ ...profile, genres: 'invalid' }), null);
  assert.equal(tastePrompts({ ...profile, enabled: false }, 9).length, 0);
  assert.equal(withTaste({ ...profile, enabled: false }, history), history);
});

test('a personal mix uses real catalog rows, avoids excluded artists and remixes, and keeps explicit requests separate', async () => {
  const catalog = ['Known', 'Second', 'Third', 'Skip', 'Fourth'].map((artist, i) => ({
    id: String(i), title: i === 4 ? 'Track Remix' : 'Track ' + i, artist, genre: 'Indie', language: 'Hindi', year: '1998',
  }));
  const client = loadClient(async () => ({ songs: catalog }));
  const tasteProfile = { genres: ['Indie'], topArtists: ['Known'], dominantLanguages: ['Hindi'], avoid: ['Skip', 'Remixes'] };
  const { songs } = await client.askMavrixfyMusic({ prompt: 'Make a mix for me', tasteProfile,
    fetchImpl: () => assert.fail('catalog has enough verified matches') });
  assert.deepEqual(Array.from(songs, s => s.artist), ['Known', 'Second', 'Third']);
  assert.deepEqual(Array.from(client.personalMix(catalog, { ...tasteProfile, discovery: ['New artists'] }), s => s.artist), ['Second', 'Third']);
  const direct = await client.askMavrixfyMusic({ prompt: 'Play Track 3 by Skip', tasteProfile });
  assert.equal(direct.songs[0].artist, 'Skip');
});

test('voice and text use the same allowlisted music answers, without arbitrary stored fields', async () => {
  const tasteProfile = { genres: ['Pop'], moments: ['Driving'], favorites: ['Ilahi'], times: ['Morning'],
    avoid: ['Covers'], discovery: ['New artists'], privateNote: 'not for AI' };
  const seen = [];
  const fetchImpl = async (_, init) => {
    seen.push(JSON.parse(init.body).context.tasteProfile);
    return Response.json({ transcript: 'Hello', action: 'chat', reply: 'Hi', queries: [] });
  };
  const client = loadClient(undefined, undefined, false, fetchImpl);
  await client.askMavrixfyAi({ prompt: 'Hello', appContext: true, tasteProfile, fetchImpl });
  await client.askMavrixfyVoiceAudio({ audioBase64: 'YQ==', tasteProfile });
  assert.deepEqual(seen[0], seen[1]);
  assert.equal(seen[0].privateNote, undefined);
  assert.deepEqual(seen[0].favorites, ['Ilahi']);
  assert.deepEqual(seen[0].moments, ['Driving']);
});

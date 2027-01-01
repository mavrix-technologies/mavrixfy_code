const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const ts = require('typescript');

function load(file, dependencies = {}, globals = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, {
    module, exports: module.exports, URL, Date, atob,
    require(name) {
      if (!(name in dependencies)) throw new Error(`Unmocked dependency ${name}`);
      return dependencies[name];
    }, ...globals,
  });
  return module.exports;
}

const formats = load('src/lib/audioFormats.ts');
const music = load('src/lib/musicData.ts', {
  './audioFormats': formats,
  '@/services/youtube/YouTubeArtwork': require('./helpers/youtube-artwork-fixture.cjs'),
  '@/lib/arrayUtils': { sortedCopy: (items, compare) => [...items].sort(compare), mapFilter: (items, map, filter) => items.map(map).filter(filter) },
  '@/utils/timeFormatters': {},
});
const quality = load('src/lib/downloads/audioQuality.ts');
const { loadAudioPlaybackPolicy, countryPreferencesStub } = require('./helpers/load-ts-module.cjs');
const youtube = load('src/services/youtube/YouTubeMusic.ts', {
  'react-native': { Platform: { OS: 'ios' } },
  '@/services/audio/audioPlaybackPolicy': loadAudioPlaybackPolicy(),
  '@/lib/countryPreferences': countryPreferencesStub,
  './YouTubeArtists': require('./helpers/youtube-artists-fixture.cjs'),
  './YouTubeArtwork': require('./helpers/youtube-artwork-fixture.cjs'),
  '../audio/audioTimeline': require('./helpers/audio-timeline-fixture.cjs'),
});

test('quality fallback reports the actual provider label and ranks numeric bitrates', () => {
  const candidates = [{ quality: '160kbps', url: 'https://audio.example/160.m4a' },
    { quality: ' 256kbps ', url: 'https://audio.example/256.m4a' }];
  assert.equal(music.getBestAudioUrl(candidates), candidates[1].url);
  const selected = music.resolveAudioStreamWithQuality([candidates[1]], 'high');
  assert.equal(selected.bitrate, 256);
  assert.equal(selected.qualityLabel, '256kbps');
  assert.equal(selected.isFallback, true);
});

test('a raw audio URL carries no invented 320kbps or 160kbps quality', () => {
  for (const source of ['https://audio.example/original.m4a', [{ url: 'https://audio.example/original.m4a' }]]) {
    const selected = music.resolveAudioStreamWithQuality(source, 'high');
    assert.equal(selected.bitrate, 0);
    assert.equal(selected.qualityLabel, 'Original audio');
    assert.equal(selected.url, 'https://audio.example/original.m4a');
  }
});

test('catalog quality tiers pick different renditions and never derive FLAC from a quality label', () => {
  const url = 'https://media.example/stream';
  const variants = [48, 96, 160, 320].map(rate => ({ url: `${url}/${rate}`, quality: `${rate}kbps` }));
  variants.push({ url: `${url}/lossless`, mimeType: 'audio/flac' });
  assert.equal(music.resolveAudioStreamWithQuality(variants, 'low').bitrate, 96);
  assert.equal(music.resolveAudioStreamWithQuality(variants, 'medium').bitrate, 160);
  assert.equal(music.resolveAudioStreamWithQuality(variants, 'high').bitrate, 320);
  assert.equal(music.resolveAudioStreamWithQuality(variants, 'lossless').url, `${url}/lossless`);
  const fallback = music.resolveAudioStreamWithQuality(variants.slice(0, 4), 'lossless', 'medium');
  assert.equal(fallback.bitrate, 160);
  assert.equal(fallback.isFallback, true);
  assert.equal(music.resolveAudioStreamWithQuality([{ url, quality: '24-bit FLAC' }], 'lossless').codec, undefined);
  const aboveLow = music.resolveAudioStreamWithQuality(variants.slice(2, 4), 'low');
  assert.equal(aboveLow.bitrate, 160);
  assert.equal(aboveLow.isFallback, true);
});

test('offline recovery finds orphan WebM audio even without its recorded path', async () => {
  const filesystem = load('src/lib/downloads/filesystem.ts', {
    '@/lib/audioFormats': formats, '@/lib/accountScope': { getAccountScope: () => ({ accountId: 'user' }) },
    '@/lib/logger': {}, '@/types/downloads': {}, 'react-native': { Platform: { OS: 'android' } },
    'expo-file-system/legacy': { documentDirectory: 'file:///storage/', getInfoAsync: async uri => ({
      exists: uri.endsWith('/track.webm'), isDirectory: false, size: 2048,
    }) },
  });
  assert.match(await filesystem.getValidatedTrackFileUri('song', 'user'), /\/track\.webm$/);
});

test('download quality preserves unrelated and signed stream URLs exactly', () => {
  for (const url of ['https://rr.googlevideo.com/audio_320.mp4?sig=token_320&expire=2000000000',
    'https://cdn.example/audio-320.m4a?sig=secret', 'https://notsaavncdn.com/audio_320.mp4',
    'https://saavncdn.com.example/audio_320.mp4', 'file:///audio_320.mp4']) {
    assert.equal(quality.getAudioUrlByQuality(url, 'low'), url);
  }
  assert.equal(quality.getAudioUrlByQuality('https://aac.saavncdn.com/original.mp4?sig=secret_320&other=a%2Bb', 'low'),
    'https://aac.saavncdn.com/original.mp4?sig=secret_320&other=a%2Bb');
});

test('download quality still supports provider bitrate paths without changing query bytes', () => {
  for (const [url, expected] of [
    ['https://aac.saavncdn.com/320/audio.mp4', 'https://aac.saavncdn.com/48/audio.mp4'],
    ['https://aac.saavncdn.com/audio_320.mp4?token=a%2Bb#track', 'https://aac.saavncdn.com/audio_48.mp4?token=a%2Bb#track'],
    ['https://aac.saavncdn.com/audio-320.mp4', 'https://aac.saavncdn.com/audio-48.mp4'],
  ]) assert.equal(quality.getAudioUrlByQuality(url, 'low'), expected);
});

function offlineFixture(item, { getInfo, validate, getSize } = {}) {
  let currentAccount = 'user';
  const reads = [];
  const manager = load('src/lib/downloads/downloadManager.ts', {
    '@/lib/audioFormats': formats,
    'react-native': { Platform: { OS: 'ios' } },
    '@/lib/accountScope': { getAccountScope: () => ({ accountId: currentAccount }),
      isCurrentAccount: scope => scope.accountId === currentAccount },
    'expo-file-system/legacy': { getInfoAsync: getInfo || (async () => ({ exists: true, isDirectory: false, size: 2048 })) },
    '@/lib/downloads/downloadQueue': {},
    '@/lib/downloads/downloadStore': { loadDownload: async () => item, loadAllDownloads: async () => item ? [item] : [],
      getDownloadSync: () => item, saveDownload: async next => { item = next; } },
    '@/lib/downloads/entitlement': {},
    '@/lib/downloads/filesystem': { getTrackFileSize: getSize, getValidatedTrackFileUri: async (...args) => {
      reads.push(args); return validate ? validate(...args) : 'file:///tracks/song.m4a';
    } },
    '@/lib/downloads/licenseSync': {}, '@/lib/logger': {}, '@/lib/musicData': {},
    '@/types/downloads': { LICENSE_GRACE_PERIOD_DAYS: 7 }, '@/services/youtube/YouTubeMusic': {},
    '@/services/spotify/SpotifyCatalogService': { isAudioPreviewUrl: () => false },
  });
  return { ...manager, reads, switchAccount: () => { currentAccount = 'other'; } };
}

test('older finished songs get measured on disk once and contribute to the library size', async () => {
  let measurements = 0;
  const fixture = offlineFixture({ songId: 'old', status: 'completed', accountId: 'user', localPath: 'file:///tracks/old.webm' }, {
    getSize: async (id, account, path) => {
      measurements++;
      assert.deepEqual([id, account, path], ['old', 'user', 'file:///tracks/old.webm']);
      return 12345;
    },
  });
  const [item] = await fixture.getDownloadsWithSizes();
  assert.equal(item.fileSizeBytes, 12345);
  assert.equal(fixture.summarizeDownloads([item]).totalDownloadedBytes, 12345);
  await fixture.getDownloadsWithSizes();
  assert.equal(measurements, 1);
});

test('revoked, expired, deleted and incomplete download records cannot fall through to an existing file', async () => {
  for (const status of ['revoked', 'expired', 'deleted', 'queued', 'downloading', 'paused', 'failed']) {
    const f = offlineFixture({ status, localPath: 'file:///tracks/song.m4a' });
    assert.equal(await f.getLocalPlaybackUrl('song'), null, status);
    assert.equal(f.reads.length, 0, status);
  }
});

test('completed downloads respect grace expiry and retain orphan-file restoration', async () => {
  const expired = offlineFixture({ status: 'completed', licenseExpiresAt: new Date(Date.now() - 8 * 86400000).toISOString() });
  assert.equal(await expired.getLocalPlaybackUrl('song'), null);
  assert.equal(expired.reads.length, 0);
  const valid = offlineFixture({ status: 'completed', licenseExpiresAt: new Date(Date.now() - 86400000).toISOString(), localPath: 'file:///tracks/song.m4a' });
  assert.equal(await valid.getLocalPlaybackUrl('song'), 'file:///tracks/song.m4a');
  const orphan = offlineFixture(null);
  assert.equal(await orphan.getLocalPlaybackUrl('song'), 'file:///tracks/song.m4a');
});

test('a delayed local-file validation cannot return a previous account download', async () => {
  let finish;
  const f = offlineFixture({ status: 'completed', accountId: 'user', localPath: null }, {
    validate: () => new Promise(resolve => { finish = resolve; }),
  });
  const pending = f.getLocalPlaybackUrl('song');
  await new Promise(resolve => setImmediate(resolve));
  f.switchAccount(); finish('file:///accounts/user/song.m4a');
  assert.equal(await pending, null);
});

function queueFixture({ source, cachedStream, selectMirror, onPause, onCancel, fetchResponse, promote, readHeader, screenName = '/player' } = {}) {
  const items = new Map(), transfers = [], timers = new Map(), errors = [], warnings = [], invalidated = [], deletedFiles = [], analyticsEvents = [];
  let now = Date.now();
  let writes = 0;
  let sequence = 0;
  const queue = load('src/lib/downloads/downloadQueue.ts', {
    '@/lib/analytics': {
      getCurrentScreenName: () => screenName,
      logDownloadComplete: payload => analyticsEvents.push({ name: 'download_complete', params: payload }),
    },
    './downloadMirrors': { selectFastDownloadMirror: selectMirror || (async mirrors => mirrors[0]) },
    '@/lib/audioFormats': formats,
    '@/lib/accountScope': { getAccountScope: () => ({ accountId: 'user' }), isCurrentAccount: () => true },
    '@/lib/api-config': { getMusicApiUrl: () => 'https://catalog.example' }, '@/lib/downloads/audioQuality': quality,
    '@/lib/downloads/downloadStore': {
      getDownloadSync: id => items.get(id),
      loadAllDownloads: async () => [...items.values()], loadDownload: async id => items.get(id),
      saveDownload: async item => { writes++; items.set(item.songId, item); },
      updateDownloadMemory: item => items.set(item.songId, item),
    },
    '@/lib/downloads/filesystem': {
      ensureDownloadsDirs: async () => {}, getArtworkFileUri: () => 'file:///art.jpg',
      getTempDownloadUri: id => `file:///temp/${id}`, hasSufficientStorage: async () => true,
      promoteTempToTrack: promote || (async id => ({ uri: `file:///tracks/${id}.m4a`, size: 2048 })),
    },
    '@/lib/logger': { logger: { warn: (...args) => warnings.push(args), error: (...args) => errors.push(args) } },
    '@/lib/musicData': music,
    '@/services/youtube/YouTubeMusic': { ...youtube, invalidateYouTubeStream: song => invalidated.push(song.id),
      peekYouTubeStream: cachedStream || (() => undefined),
      resolveYouTubeStream: source || (async () => ({ url: 'https://media.example/song.m4a', expiresAt: Date.now() + 300000 })) },
    'expo-file-system/legacy': { readAsStringAsync: readHeader, deleteAsync: async uri => { deletedFiles.push(uri); }, createDownloadResumable: (url, _uri, _options, progress, resumeData) => {
      const transfer = {
        url, progress, resumeData,
        downloadAsync: () => new Promise((resolve, reject) => { transfer.resolve = resolve; transfer.reject = reject; }),
        pauseAsync: async () => { const state = onPause?.(transfer, items); transfer.resolve(undefined); return state; },
        cancelAsync: async () => { onCancel?.(transfer, items); transfer.resolve(undefined); },
      };
      transfers.push(transfer); return transfer;
    } },
    'expo-network': { getNetworkStateAsync: async () => ({ type: 'wifi' }),
      NetworkStateType: { WIFI: 'wifi', ETHERNET: 'ethernet' } },
  }, { AbortController, fetch: fetchResponse, Date: class extends Date { static now() { return now; } },
    setTimeout: (fn, delay) => { const id = ++sequence; timers.set(id, { fn, delay }); return id; },
    clearTimeout: id => timers.delete(id) });
  const item = index => ({ songId: `youtube_abcdefghij${index}`, accountId: 'user', youtubeVideoId: `abcdefghij${index}`,
    title: 'Song', artist: 'Artist', album: '', coverUrl: '', duration: 180, quality: 'medium', status: 'queued', retryCount: 0 });
  return { ...queue, items, transfers, timers, errors, warnings, invalidated, deletedFiles, item,
    advance: elapsed => { now += elapsed; }, writes: () => writes };
}
const tick = () => new Promise(resolve => setImmediate(resolve));
const preferences = { wifiOnly: false, chargingOnly: false, quality: 'medium', autoDeleteExpired: false };

test('downloads reuse an already resolved rendition for the same recording and quality', async () => {
  let resolves = 0;
  const f = queueFixture({ cachedStream: (song, quality) => {
    assert.equal(quality, 'medium');
    return { videoId: song.youtubeVideoId, url: 'https://audio.example/cached.m4a', expiresAt: Date.now() + 300000 };
  }, source: async () => { resolves++; throw new Error('A fresh lookup was unnecessary'); } });
  await f.enqueueDownload(f.item(0), preferences); await tick();
  assert.equal(f.transfers[0].url, 'https://audio.example/cached.m4a');
  assert.equal(resolves, 0);
});

test('a licensed track uses its faster offline mirror before attempting the original provider', async () => {
  const mirrors = ['slow', 'fast'].map(host => ({ url: `https://${host}.example/track.m4a`, mimeType: 'audio/mp4', codec: 'aac', quality: '160kbps' }));
  let providerCalls = 0;
  const checked = [];
  const f = queueFixture({
    selectMirror: async candidates => { checked.push(candidates.map(candidate => candidate.url)); return candidates.at(-1); },
    source: async () => { providerCalls++; throw new Error('Unexpected resolver'); },
  });
  const item = { ...f.item(0), downloadMirrors: mirrors };
  await f.enqueueDownload(item, preferences); await tick();
  assert.equal(providerCalls, 0);
  assert.equal(f.transfers[0].url, mirrors[1].url);
  f.transfers[0].resolve({ status: 410 }); await tick();
  assert.deepEqual(checked.map(urls => urls.join(',')), [mirrors.map(mirror => mirror.url).join(','), mirrors[0].url]);
  assert.equal(f.transfers[1].url, mirrors[0].url);
});

test('mirror selection measures a bounded audio sample and rejects HTML responses', async () => {
  const requests = [];
  const cancelled = [];
  const candidates = ['slow', 'invalid', 'fast'].map(host => ({ url: `https://${host}.example/track.m4a`, mimeType: 'audio/mp4' }));
  const mirrors = load('src/lib/downloads/downloadMirrors.ts', {
    '@/lib/audioFormats': formats,
    'expo/fetch': { fetch: async (url, options) => {
      requests.push(options.headers.Range);
      const host = new URL(url).hostname;
      return { ok: true, url, status: 206, headers: { get: name => name === 'content-range' ? 'bytes 0-32767/6000000'
        : host.startsWith('invalid') ? 'text/html' : 'audio/mp4' }, body: { getReader: () => ({
          read: async () => {
            if (host.startsWith('slow')) await new Promise(resolve => setTimeout(resolve, 60));
            return { done: false, value: new Uint8Array(32768) };
          },
          cancel: async () => { cancelled.push(host); },
        }) } };
    } },
  }, { AbortController, setTimeout, clearTimeout });
  assert.equal((await mirrors.selectFastDownloadMirror(candidates)).url, candidates[2].url);
  assert.deepEqual(requests, Array(3).fill('bytes=0-32767'));
  assert.deepEqual([...cancelled].sort(), ['fast.example', 'slow.example']);
});

test('extensionless FLAC is promoted with parsed stream info only after the file header passes', async () => {
  const streamInfo = Buffer.alloc(42);
  streamInfo.write('fLaC');
  streamInfo[7] = 34;
  streamInfo.writeUInt32BE((96000 << 12) | (1 << 9) | (23 << 4), 18);
  for (const valid of [true, false]) {
    const extensions = [];
    const f = queueFixture({ readHeader: async () => (valid ? streamInfo : Buffer.alloc(42)).toString('base64'),
      promote: async (_id, ext) => { extensions.push(ext); return { uri: `file:///tracks/track.${ext}`, size: 3200 }; } });
    const item = { ...f.item(0), songId: 'licensed-track', youtubeVideoId: undefined,
      audioUrl: 'https://media.example/track?token=opaque', audioCodec: 'flac', quality: 'lossless' };
    await f.enqueueDownload(item, preferences); await tick();
    f.transfers[0].resolve({ status: 200, headers: { 'CONTENT-TYPE': 'audio/x-flac' } });
    await tick();
    assert.deepEqual(extensions, valid ? ['flac'] : []);
    if (valid) {
      const completed = f.items.get(item.songId);
      assert.equal(completed.status, 'completed');
      assert.equal(completed.flacStreamInfo.bitDepth, 24);
      assert.equal(completed.flacStreamInfo.sampleRate, 96000);
      assert.equal(completed.flacStreamInfo.channelCount, 2);
      assert.equal(completed.fileSizeBytes, 3200);
      assert.equal(completed.totalBytes, 3200);
      assert.equal(completed.bytesDownloaded, 3200);
    }
  }
});

test('streaming FLAC reads only its header even when an origin ignores the byte range', async () => {
  const header = Buffer.alloc(42);
  header.write('fLaC');
  header[7] = 34;
  header.writeUInt32BE((44100 << 12) | (15 << 4), 18);
  const chunks = [header.subarray(0, 18), header.subarray(18)];
  let reads = 0;
  let cancelled = false;
  const { probeFlacStream } = load('src/services/audio/flacStream.ts', {
    '@/lib/audioFormats': formats,
    'expo/fetch': { fetch: async (_url, request) => {
      assert.equal(request.headers.Range, 'bytes=0-41');
      return { ok: true, status: 200, body: { getReader: () => ({
        read: async () => ({ value: chunks[reads++], done: false }),
        cancel: async () => { cancelled = true; },
      }) } };
    } },
  }, { AbortController, setTimeout, clearTimeout });
  const verified = await probeFlacStream('https://media.example/native-flac');
  assert.equal(verified.sampleRate, 44100);
  assert.equal(verified.bitDepth, 16);
  assert.equal(reads, 2);
  assert.equal(cancelled, true);
});

for (const message of ['SIGN_IN_REQUIRED: Upstream verification required. Try again later.',
  'LOGIN_REQUIRED: Sign in to confirm you’re not a bot', 'Sign in to confirm you are not a bot']) {
  test(`verification stops this download after one attempt: ${message}`, async () => {
    let attempts = 0; const failures = [];
    const f = queueFixture({ source: async () => { attempts++; throw Error(message); } });
    f.onQueueEvent('failed', (id, item) => failures.push(item));
    const item = f.item(0);
    await f.enqueueDownload(item, preferences); await tick();
    const failed = f.items.get(item.songId);
    assert.equal(failed.status, 'failed'); assert.equal(failed.retryCount, 1);
    assert.match(failed.failureReason, /requires verification/);
    assert.doesNotMatch(failed.failureReason, /SIGN_IN_REQUIRED|LOGIN_REQUIRED/);
    assert.equal(failures.length, 1); assert.equal(attempts, 1);
    assert.equal(f.timers.size, 0); assert.equal(f.transfers.length, 0);
    assert.equal(f.errors.length, 0); assert.equal(f.warnings.length, 1);
    assert.equal(f.invalidated.length, 0, 'verification must not discard a separate cached playback source');
  });
}

test('manual retry can recover a verification failure without leaving the queue occupied', async () => {
  let blocked = true, attempts = 0;
  const f = queueFixture({ source: async () => {
    attempts++;
    if (blocked) throw Error('SIGN_IN_REQUIRED: Upstream verification required');
    return { url: 'https://media.example/song.m4a', expiresAt: Date.now() + 300000 };
  } });
  const item = f.item(0);
  await f.enqueueDownload(item, preferences); await tick();
  assert.equal(f.items.get(item.songId).status, 'failed');
  blocked = false;
  await f.retryDownload(item.songId, preferences); await tick();
  assert.equal(attempts, 2); assert.equal(f.transfers.length, 1);
  assert.equal(f.items.get(item.songId).failureReason, null);
  assert.equal(f.items.get(item.songId).retryCount, 0);
  f.transfers[0].resolve({ status: 200, headers: { 'Content-Type': 'audio/mp4' } }); await tick();
  assert.equal(f.items.get(item.songId).status, 'completed');
});

test('pausing during resolution survives a late verification rejection without failure or retry', async () => {
  let reject;
  const f = queueFixture({ source: () => new Promise((_, no) => { reject = no; }) });
  const item = f.item(0);
  await f.enqueueDownload(item, preferences); await tick();
  await f.pauseDownload(item.songId);
  reject(Error('SIGN_IN_REQUIRED: Upstream verification required')); await tick();
  assert.equal(f.items.get(item.songId).status, 'paused');
  assert.equal(f.timers.size, 0); assert.equal(f.warnings.length, 0);
});

test('pausing during source resolution survives a late source rejection without retrying', async () => {
  let failSource;
  const f = queueFixture({ source: () => new Promise((_, reject) => { failSource = reject; }) });
  const item = f.item(0);
  await f.enqueueDownload(item, preferences); await tick();
  await f.pauseDownload(item.songId);
  failSource(new Error('Network request failed')); await tick();
  assert.equal(f.items.get(item.songId).status, 'paused');
  assert.equal(f.timers.size, 0);
  assert.equal(f.transfers.length, 0);
  assert.equal(f.errors.length, 0);
});

for (const action of ['pause', 'cancel']) test(`${action} records user intent before native cancellation can fail`, async () => {
  const f = queueFixture({ [action === 'pause' ? 'onPause' : 'onCancel']: transfer => {
    transfer.reject(new Error('Network request failed during native cancellation'));
  } });
  const item = f.item(0);
  await f.enqueueDownload(item, preferences); await tick();
  assert.equal(f.transfers.length, 1);
  await f[action === 'pause' ? 'pauseDownload' : 'cancelDownload'](item.songId); await tick();
  assert.equal(f.items.get(item.songId).status, action === 'pause' ? 'paused' : 'deleted');
  assert.equal(f.timers.size, 0);
  assert.equal(f.errors.length, 0);
});

test('transfer failure retries three times, releases slots and stops after the fourth failure', async () => {
  const f = queueFixture(); const item = f.item(0);
  await f.enqueueDownload(item, preferences); await tick();
  for (let attempt = 0; attempt < 4; attempt++) {
    f.transfers.at(-1).reject(new Error('Network request failed')); await tick();
    assert.equal(f.items.get(item.songId).retryCount, attempt + 1);
    if (attempt < 3) {
      assert.equal(f.items.get(item.songId).status, 'queued');
      const [timerId, timer] = [...f.timers][0];
      assert.equal(timer.delay, [2000, 5000, 10000][attempt]);
      f.timers.delete(timerId); await timer.fn(); await tick();
      assert.equal(f.transfers.length, attempt + 2);
    }
  }
  assert.equal(f.items.get(item.songId).status, 'failed');
  assert.equal(f.timers.size, 0);
});

test('cancelling one transfer frees exactly one slot and keeps queued transfers bounded', async () => {
  const f = queueFixture();
  const songs = Array.from({ length: 4 }, (_, index) => f.item(index));
  for (const item of songs) await f.enqueueDownload(item, preferences);
  await tick(); assert.equal(f.transfers.length, 2);
  await f.cancelDownload(songs[0].songId); await tick();
  assert.equal(f.transfers.length, 3);
  assert.equal(f.items.get(songs[3].songId).status, 'queued');
  f.transfers[1].resolve({ status: 200, headers: { 'Content-Type': 'audio/mp4' } }); await tick();
  assert.equal(f.transfers.length, 4);
  assert.equal(f.items.get(songs[1].songId).status, 'completed');
});

test('catalog refresh timeout remains active while the response body is still downloading', async () => {
  let bodyStarted = false;
  const f = queueFixture({ fetchResponse: async (_url, { signal }) => ({ ok: true, json: () => {
    bodyStarted = true;
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('Aborted response body')), { once: true }));
  } }) });
  const item = { ...f.item(0), songId: 'catalog-song', youtubeVideoId: undefined, audioUrl: 'https://audio.example/song.m4a' };
  await f.enqueueDownload(item, preferences); await tick();
  assert.equal(bodyStarted, false, 'a ready catalog link starts without a catalog request');
  assert.equal(f.transfers.length, 1);
  f.transfers[0].resolve({ status: 403 }); await tick();
  assert.equal(bodyStarted, true);
  const timer = [...f.timers.values()].find(value => value.delay === 8000);
  assert.ok(timer, 'the deadline must not be cleared after headers arrive');
  timer.fn(); await tick();
  assert.equal(f.transfers.length, 1, 'a stalled refresh must not immediately retry the same rejected URL');
  assert.equal([...f.timers.values()].some(value => value.delay === 8000), false);
});

test('catalog download refreshes once for a rejected URL and persists the measured file size', async () => {
  let refreshes = 0;
  const itemId = 'catalog-song';
  const f = queueFixture({ fetchResponse: async () => ({ ok: true, json: async () => {
    refreshes++;
    return { data: [{ id: 'wrong', audioUrl: 'https://audio.example/wrong' }, { id: itemId, audioUrl: 'https://audio.example/fresh.m4a' }] };
  } }), promote: async (_id, _ext, _account, expectedBytes) => {
    assert.equal(expectedBytes, 4096);
    return { uri: 'file:///tracks/catalog.m4a', size: 4096 };
  } });
  const item = { ...f.item(0), songId: itemId, youtubeVideoId: undefined, audioUrl: 'https://audio.example/saved.m4a' };
  await f.enqueueDownload(item, preferences); await tick();
  assert.equal(f.transfers[0].url, item.audioUrl);
  assert.equal(refreshes, 0);
  f.transfers[0].resolve({ status: 403 }); await tick();
  assert.equal(f.transfers[1].url, 'https://audio.example/fresh.m4a');
  f.transfers[1].resolve({ status: 200, headers: { 'content-length': '4096' } }); await tick();
  assert.equal(refreshes, 1);
  assert.equal(f.items.get(itemId).fileSizeBytes, 4096);
});

test('progress measures actual throughput without persisting every native callback', async () => {
  const f = queueFixture();
  const item = f.item(0);
  await f.enqueueDownload(item, preferences); await tick();
  const writes = f.writes();
  const transfer = f.transfers[0];
  f.advance(500);
  transfer.progress({ totalBytesWritten: 1024, totalBytesExpectedToWrite: -1 });
  assert.equal(f.items.get(item.songId).bytesDownloaded, 1024);
  assert.equal(f.items.get(item.songId).transferBytesPerSecond, 2048);
  assert.equal(f.items.get(item.songId).totalBytes, 0);
  f.advance(500);
  transfer.progress({ totalBytesWritten: 2048, totalBytesExpectedToWrite: 4096 });
  assert.equal(f.items.get(item.songId).progress, 50);
  assert.equal(f.writes(), writes);
});

test('paused audio resumes with the native token and verifies the final length against Content-Range', async () => {
  const f = queueFixture({ onPause: () => ({ resumeData: '2048' }), promote: async (_id, _ext, _account, expectedBytes) => {
    assert.equal(expectedBytes, 4096);
    return { uri: 'file:///tracks/resumed.m4a', size: 4096 };
  } });
  const item = f.item(0);
  await f.enqueueDownload(item, preferences); await tick();
  await f.pauseDownload(item.songId); await tick();
  await f.resumeDownload(item.songId, preferences); await tick();
  assert.equal(f.transfers[1].resumeData, '2048');
  f.transfers[1].resolve({ status: 206, headers: { 'content-range': 'bytes 2048-4095/4096' } }); await tick();
  assert.equal(f.items.get(item.songId).fileSizeBytes, 4096);
});

for (const action of ['pause', 'cancel']) test(`${action} during file promotion cannot become completed`, async () => {
  let finishPromotion;
  const f = queueFixture({ promote: () => new Promise(resolve => { finishPromotion = resolve; }) });
  const item = f.item(0);
  await f.enqueueDownload(item, preferences); await tick();
  f.transfers[0].resolve({ status: 200, headers: { 'Content-Type': 'audio/mp4' } }); await tick();
  assert.equal(typeof finishPromotion, 'function');
  await f[action === 'pause' ? 'pauseDownload' : 'cancelDownload'](item.songId);
  const finalUri = `file:///tracks/${item.songId}.m4a`;
  finishPromotion({ uri: finalUri, size: 2048 }); await tick();
  assert.equal(f.items.get(item.songId).status, action === 'pause' ? 'paused' : 'deleted');
  assert.ok(f.deletedFiles.includes(finalUri), 'discard the promoted file from an abandoned transfer');
});

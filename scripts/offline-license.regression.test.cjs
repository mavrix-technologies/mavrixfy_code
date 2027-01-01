const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const ts = require('typescript');

function fixture(error, data, overrides = {}) {
  const module = { exports: {} }, warnings = [];
  const dependencies = {
    '@/lib/accountScope': {}, '@/lib/firebase': { __esModule: true, default: {}, auth: { currentUser: { uid: 'user' } } },
    '@/lib/logger': { logger: { warn: (...args) => warnings.push(args) } },
    'firebase/firestore': {},
    'firebase/functions': { getFunctions: () => ({}), httpsCallable: () => async () => {
      if (error) throw error;
      return { data };
    } },
    './deviceInfo': { getDeviceId: async () => 'device' }, './downloadStore': {},
    ...overrides,
  };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/lib/downloads/licenseSync.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { module, exports: module.exports, Date, require: name => {
    if (!(name in dependencies)) throw new Error(`Unmocked dependency ${name}`);
    return dependencies[name];
  } });
  return { ...module.exports, warnings };
}

for (const prefix of ['', 'functions/']) {
  for (const code of ['permission-denied', 'resource-exhausted', 'unauthenticated', 'invalid-argument', 'failed-precondition', 'unavailable']) {
    test(`offline license ${prefix + code} rejects the original denial without issuing a local license`, async () => {
      const denied = Object.assign(new Error('Server denied download'), { code: prefix + code });
      const f = fixture(denied);
      await assert.rejects(f.issueOfflineLicense('user', 'song', 'high'), error => error === denied);
      assert.equal(f.warnings.length, 0);
    });
  }
}

test('server grants must match the requested song and device and be active, current and within quality', async () => {
  const grant = { issuedByServer: true, songId: 'song', deviceId: 'device', status: 'active',
    quality: 'medium', expiresAt: new Date(Date.now() + 60000).toISOString() };
  assert.equal(await fixture(null, grant).issueOfflineLicense('user', 'song', 'high'), grant);
  for (const patch of [{ issuedByServer: false }, { songId: 'other' }, { deviceId: 'other' }, { status: 'revoked' },
    { quality: 'lossless' }, { expiresAt: 'invalid' }, { expiresAt: new Date(0).toISOString() }]) {
    await assert.rejects(fixture(null, { ...grant, ...patch }).issueOfflineLicense('user', 'song', 'high'), /Invalid offline license/);
  }
});

test('unavailable offline-license server retains the existing local grace policy', async () => {
  const f = fixture(Object.assign(new Error('Function unavailable'), { code: 'functions/not-found' }));
  const license = await f.issueOfflineLicense('user', 'song', 'medium');
  assert.equal(license.status, 'active');
  assert.equal(license.songId, 'song');
  assert.equal(license.quality, 'medium');
  assert.equal(license.issuedByServer, false);
  assert.ok(Date.parse(license.expiresAt) > Date.now() + 29 * 86400000);
  assert.equal(f.warnings.length, 1);
});

test('bulk refresh bounds concurrency and refuses late writes after a switch', async () => {
  for (const switchAccount of [false, true]) {
    const items = Array.from({ length: 11 }, (_, i) => ({ songId: String(i), quality: 'high' }));
    const writes = [];
    let current = true, active = 0, peak = 0;
    const f = fixture(null, null, {
      '@/lib/accountScope': { getAccountScope: () => ({ accountId: 'user' }), isCurrentAccount: () => current },
      '@/lib/firebase': { __esModule: true, default: {}, db: {}, auth: { currentUser: { uid: 'user' } } },
      'firebase/firestore': { collection: () => ({}), getDocs: async () => ({
        docs: items.map(item => ({ data: () => ({ ...item, deviceId: 'device', issuedByServer: true }) })),
      }) },
      'firebase/functions': { getFunctions: () => ({}), httpsCallable: () => async request => {
        peak = Math.max(peak, ++active);
        await new Promise(resolve => setImmediate(resolve));
        if (switchAccount) current = false;
        active--;
        return { data: { ...request, issuedByServer: true, status: 'active',
          expiresAt: new Date(Date.now() + 60000).toISOString() } };
      } },
      './downloadStore': { loadAllDownloads: async () => items, patchDownload: async id => writes.push(id) },
    });
    await f.refreshLicenses('user');
    assert.equal(peak, 2);
    assert.equal(new Set(writes).size, switchAccount ? 0 : items.length);
    assert.deepEqual(f.warnings, []);
  }
});

test('the license returns only approved HTTPS mirrors for the allowed quality after rights checks', async () => {
  const api = {};
  const reads = [];
  const writes = [];
  const ref = path => ({ path, doc: id => ref(`${path}/${id}`), collection: id => ref(`${path}/${id}`), where: () => ref(path) });
  let downloadable = true;
  const track = (url, quality, codec = 'aac') => ({ url, quality, codec, mimeType: codec === 'flac' ? 'audio/flac' : 'audio/mp4' });
  const transaction = {
    get: async ({ path }) => {
      reads.push(path);
      if (path === 'offlineMedia/song') return { data: () => ({
        medium: [track('https://one.example/song.m4a', '160kbps'), track('https://two.example/song.m4a', '160kbps'),
          track('https://above.example/song.m4a', '320kbps'), track('https://wrong.example/song.flac', '96kbps', 'flac'),
          track('http://plain.example/song.m4a', '160kbps')],
        high: [track('https://private.example/high.m4a', '320kbps')],
      }) };
      if (path === 'songs/song') return { data: () => ({ offlineMediaEnabled: true, offlineMaxQuality: 'medium', downloadable }) };
      if (path.endsWith('/downloadDevices') || path.endsWith('/offlineLicenses')) return { docs: [], size: 0 };
      return { exists: path === 'users/user', data: () => ({}) };
    },
    set: (destination, data) => writes.push([destination.path, data]),
  };
  vm.runInNewContext(fs.readFileSync('functions/index.js', 'utf8'), { URL, exports: api, require: name => ({
    'firebase-admin/app': { initializeApp() {} },
    'firebase-admin/firestore': { getFirestore: () => ({ doc: ref, runTransaction: fn => fn(transaction) }) },
    'firebase-functions/v2/https': { onCall: (_options, handler) => handler, HttpsError: Error },
    'firebase-functions/v1': { runWith: () => ({ auth: { user: () => ({ onDelete: fn => fn }) } }) },
  })[name] });
  const request = { auth: { uid: 'user', token: {} }, data: { songId: 'song', deviceId: 'device', quality: 'high' } };
  const license = await api.issueOfflineLicense(request);
  assert.equal(license.quality, 'medium');
  assert.equal(Array.from(license.offlineMediaUrls, entry => entry.url).join(','), 'https://one.example/song.m4a,https://two.example/song.m4a');
  assert.equal(writes.some(([, data]) => data.offlineMediaUrls), false);
  downloadable = false;
  reads.length = 0;
  await assert.rejects(api.issueOfflineLicense(request));
  assert.equal(reads.includes('offlineMedia/song'), false);
});

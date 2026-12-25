const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function fixture({ delayed = false, writeFailure = false } = {}) {
  const module = { exports: {} };
  const release = [];
  let reads = 0;
  let requests = 0;
  const dependencies = {
    '@react-native-async-storage/async-storage': {
      getItem: async () => { reads++; return delayed ? new Promise(resolve => release.push(resolve)) : null; },
      setItem: async () => { if (writeFailure) throw Error('Storage full'); },
    },
    './apiUrlPolicy': { normalizeApiUrl: value => value?.startsWith('https://') ? value : null },
    './firebase': { firebaseConfig: { projectId: 'test', apiKey: 'test', appId: 'test' } },
    './logger': { logger: { warn() {} } },
    '@/utils/listenerSet': require('./helpers/load-ts-module.cjs').loadTsModule('src/utils/listenerSet.ts', { '@/lib/logger': { logger: { warn() {} } } }),
  };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/lib/remoteConfig.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText, {
    module, exports: module.exports, require: name => dependencies[name], __DEV__: false, process: { env: {} },
    AbortController, setTimeout, clearTimeout,
    fetch: async () => { requests++; return { ok: true, json: async () => ({ entries: { musicApiUrl: 'https://new.example.test' } }) }; },
  });
  return { ...module.exports, release, reads: () => reads, requests: () => requests };
}

test('a forced remote refresh shares initial hydration and cannot be overwritten by older disk URLs', async () => {
  const f = fixture({ delayed: true });
  const refresh = f.fetchRemoteConfigNow();
  assert.equal(f.reads(), 2, 'one hydration reads the two cache keys');
  assert.equal(f.requests(), 0, 'refresh waits for disk hydration');
  f.release.forEach(resolve => resolve('https://old.example.test'));
  assert.equal(await refresh, true);
  assert.equal(f.getRemoteConfigMusicApiUrl(), 'https://new.example.test');
  assert.equal(f.getRemoteConfigAppApiUrl(), 'https://new.example.test');
});

test('remote configuration stays usable when saving the fetched URLs fails', async () => {
  const f = fixture({ writeFailure: true });
  assert.equal(await f.fetchRemoteConfigNow(), true);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.getRemoteConfigMusicApiUrl(), 'https://new.example.test');
});

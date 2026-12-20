const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function service({ platform = 'ios', expoGo = false, bridge = null, cachedPath = async () => null } = {}) {
  const module = { exports: {} };
  let imports = 0;
  const dependencies = {
    expo: { isRunningInExpoGo: () => expoGo },
    'react-native': { Platform: { OS: platform } },
    'expo-image': { Image: { getCachePathAsync: cachedPath } },
    'expo-modules-core': { requireOptionalNativeModule: name => { imports++; assert.equal(name, 'MavrixfyArtwork'); return bridge; } },
  };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/services/artwork/nativeArtwork.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { module, exports: module.exports, require: name => dependencies[name], URL });
  return { ...module.exports, imports: () => imports };
}

test('Expo Go, unsupported platforms and old clients remain usable without the new native module', async () => {
  for (const options of [{ expoGo: true }, { platform: 'android' }, { platform: 'web' }, {}]) {
    const f = service(options);
    assert.equal(f.nativeArtworkAvailable, false);
    assert.equal(await f.renderNativeArtwork('https://example.test/image.jpg', 844, 390, 3), null);
    if (options.expoGo || options.platform) assert.equal(f.imports(), 0);
  }
});

test('concurrent native artwork requests share the same work and preserve the requested viewport and blur', async () => {
  let calls = 0, release;
  const f = service({ bridge: { renderArtwork: (...args) => {
    calls++; assert.deepEqual(args, ['https://example.test/cover.jpg', 844, 390, 3, 14]);
    return new Promise(resolve => { release = resolve; });
  } } });
  const first = f.renderNativeArtwork('https://example.test/cover.jpg', 844, 390, 3);
  const second = f.renderNativeArtwork('https://example.test/cover.jpg', 844, 390, 3);
  assert.equal(first, second);
  await new Promise(resolve => setImmediate(resolve)); assert.equal(calls, 1);
  release('file:///cache/artwork.png');
  assert.equal(await first, 'file:///cache/artwork.png');
});

test('failed requests clear in-flight state so a later attempt can recover', async () => {
  let calls = 0;
  const f = service({ bridge: { renderArtwork: async () => { if (++calls === 1) throw Error('Unavailable'); return 'file:///cache/recovered.png'; } } });
  assert.equal(await f.renderNativeArtwork('cover', 844, 390, 2), null);
  assert.equal(await f.renderNativeArtwork('cover', 844, 390, 2), 'file:///cache/recovered.png');
  assert.equal(calls, 2);
});

test('invalid geometry and nonlocal render results cannot become a native artwork surface', async () => {
  let calls = 0;
  const f = service({ bridge: { renderArtwork: async () => { calls++; return 'https://example.test/not-a-render'; } } });
  for (const values of [[NaN, 390], [844, 0], [Infinity, 390]]) assert.equal(await f.renderNativeArtwork('cover', ...values, 2), null);
  assert.equal(calls, 0);
  assert.equal(await f.renderNativeArtwork('cover', 844, 390, 2), null);
});

test('cached artwork renders from its local file and recovers if the OS evicts that file', async () => {
  const sources = [];
  const f = service({ cachedPath: async () => '/cache/cover image.jpg', bridge: { renderArtwork: async uri => {
    sources.push(uri);
    if (uri.startsWith('file://')) throw Error('Evicted');
    return 'file:///cache/composite.png';
  } } });
  assert.equal(await f.renderNativeArtwork('https://example.test/cover', 844, 390, 2), 'file:///cache/composite.png');
  assert.deepEqual(sources, ['file:///cache/cover%20image.jpg', 'https://example.test/cover']);
});

test('a missing image-cache API does not stop native artwork rendering', async () => {
  const f = service({ cachedPath: async () => { throw Error('Unavailable'); }, bridge: { renderArtwork: async uri => {
    assert.equal(uri, 'https://example.test/cover'); return 'file:///cache/composite.png';
  } } });
  assert.equal(await f.renderNativeArtwork('https://example.test/cover', 844, 390, 2), 'file:///cache/composite.png');
});

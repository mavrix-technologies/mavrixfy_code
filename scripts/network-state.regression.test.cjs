const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function fixture() {
  const state = [];
  const effects = [];
  const requests = [];
  const connectivity = [];
  let listener;
  let removed = false;
  const module = { exports: {} };
  const imports = {
    '@tanstack/react-query': { onlineManager: { setOnline: value => connectivity.push(value) } },
    react: {
      createContext: () => ({ Provider: 'Provider' }),
      useState: initial => { const index = state.length; state.push(initial); return [initial, value => { state[index] = value; }]; },
      useRef: current => ({ current }), useCallback: fn => fn, useMemo: fn => fn(), useEffect: fn => effects.push(fn),
    },
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }) },
    'react-native': { Platform: { OS: 'android' } },
    'expo-network': {
      getNetworkStateAsync: () => new Promise((resolve, reject) => requests.push({ resolve, reject })),
      addNetworkStateListener: fn => { listener = fn; return { remove: () => { removed = true; } }; },
    },
  };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/contexts/NetworkContext.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module, exports: module.exports, require: name => imports[name] });
  const provider = module.exports.NetworkProvider({ children: null });
  const cleanup = effects[0]();
  return { state, requests, connectivity, check: provider.props.value.recheck, cleanup, push: value => listener(value), removed: () => removed };
}

test('TanStack gets the latest connectivity only, including recovery, until cleanup', async () => {
  const f = fixture();
  f.push({ isConnected: false });
  f.requests[0].resolve({ isConnected: true, isInternetReachable: true });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.connectivity, [false]);
  f.push({ isConnected: true, isInternetReachable: true });
  f.cleanup();
  f.push({ isConnected: false });
  assert.deepEqual(f.connectivity, [false, true]);
});

test('a newer offline notification cannot be overwritten by the startup network check', async () => {
  const f = fixture();
  f.push({ isConnected: false, isInternetReachable: false });
  f.requests[0].resolve({ isConnected: true, isInternetReachable: true });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.state, [false, false]);
  f.cleanup();
});

test('network rechecks use the newest result even when an older request fails later', async () => {
  const f = fixture();
  const latest = f.check();
  f.requests[1].resolve({ isConnected: false, isInternetReachable: false });
  await latest;
  f.requests[0].reject(Error('Old request failed'));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.state, [false, false]);
  f.cleanup();
});

test('unmounting removes the listener and ignores pending network checks', async () => {
  const f = fixture();
  f.cleanup();
  assert.equal(f.removed(), true);
  f.requests[0].resolve({ isConnected: false, isInternetReachable: false });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.state, [true, true]);
});

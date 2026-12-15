const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function fixture({ raw = null, unavailable = false, removeUnavailable = false } = {}) {
  let now = 1_000_000;
  const values = new Map();
  const storage = {
    getItem: async key => { if (unavailable) throw Error('Unavailable'); return values.get(key) ?? raw; },
    setItem: async (key, value) => { if (unavailable) throw Error('Full'); values.set(key, value); },
    removeItem: async key => { if (unavailable || removeUnavailable) throw Error('Unavailable'); values.delete(key); },
  };
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/lib/rateLimiter.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText, {
    module, exports: module.exports,
    require: name => { assert.equal(name, '@react-native-async-storage/async-storage'); return storage; },
    Date: class extends Date { static now() { return now; } },
  });
  return { ...module.exports, values, advance: ms => { now += ms; } };
}

test('simultaneous authentication attempts consume distinct slots and block the excess', async () => {
  const f = fixture();
  const results = await Promise.all(Array.from({ length: 8 }, () => f.checkRateLimit('auth:register', 'user')));
  assert.equal(results.filter(result => result.allowed).length, 3);
  assert.deepEqual(results.slice(0, 3).map(result => result.attemptsRemaining), [2, 1, 0]);
  assert.ok(results.slice(3).every(result => result.retryAfter === 3600));
  assert.equal((await f.checkRateLimit('auth:register', 'another')).allowed, true);
});

test('corrupt and invalid stored limiter data cannot crash authentication', async () => {
  for (const raw of ['broken json', 'null', '[]', '{"attempts":42}', '{"attempts":[null,"1",-10,999999999999],"blockedUntil":"bad"}']) {
    const f = fixture({ raw });
    assert.equal((await f.checkRateLimit('auth:register', 'user')).attemptsRemaining, 2);
  }
});

test('rate limiting still works for the session when persistent reads and writes fail', async () => {
  const f = fixture({ unavailable: true });
  for (let index = 0; index < 3; index++) assert.equal((await f.checkRateLimit('auth:register', 'user')).allowed, true);
  assert.equal((await f.checkRateLimit('auth:register', 'user')).allowed, false);
  await f.clearRateLimit('auth:register', 'user');
  assert.equal((await f.checkRateLimit('auth:register', 'user')).allowed, true);
});

test('clearing waits for pending writes and a failed cleanup does not resurrect an old block', async () => {
  const f = fixture();
  const attempts = Array.from({ length: 4 }, () => f.checkRateLimit('auth:register', 'user'));
  const clear = f.clearRateLimit('auth:register', 'user');
  await Promise.all([...attempts, clear]);
  assert.equal((await f.checkRateLimit('auth:register', 'user')).attemptsRemaining, 2);
  const offline = fixture({ removeUnavailable: true, raw: '{"attempts":[],"blockedUntil":9999999}' });
  await offline.clearRateLimit('auth:register', 'user');
  assert.equal((await offline.checkRateLimit('auth:register', 'user')).allowed, true);
});

test('an expired block starts a fresh attempt window', async () => {
  const f = fixture();
  for (let index = 0; index < 4; index++) await f.checkRateLimit('auth:register', 'user');
  f.advance(3_600_000);
  const result = await f.checkRateLimit('auth:register', 'user');
  assert.equal(result.allowed, true);
  assert.equal(result.attemptsRemaining, 2);
});

// Uses only a local demo emulator. Set FIRESTORE_EMULATOR_HOST=127.0.0.1:8937 to run.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, deleteApp } = require('firebase/app');
const { getFirestore, connectFirestoreEmulator, setDoc, serverTimestamp, getDocFromServer, doc, setLogLevel } = require('firebase/firestore');
const host = process.env.FIRESTORE_EMULATOR_HOST;
test('owner saves profile, other accounts cannot read or write, invalid values are rejected', { skip: !host }, async t => {
  assert.match(host, /^127\.0\.0\.1:\d+$/);
  setLogLevel('silent');
  const uid = 'taste' + Date.now();
  function refFor(account) {
    const app = initializeApp({ projectId: 'demo-mavrixfy' }, account);
    t.after(() => deleteApp(app));
    const db = getFirestore(app);
    connectFirestoreEmulator(db, '127.0.0.1', Number(host.split(':')[1]), { mockUserToken: { sub: account } });
    return doc(db, 'users', uid);
  }
  const owner = refFor(uid);
  const other = refFor(uid + 'other');
  const value = { version: 1, enabled: true, languages: ['Hindi'], artists: ['Arijit Singh'], genres: ['Indie'],
    songs: ['Ilahi'], moods: ['Calm'], moments: ['Driving'], times: ['Morning'], eras: ['90s'],
    discovery: ['New artists'], avoid: ['Remixes'], updatedAt: serverTimestamp() };
  const save = (ref, changes) => setDoc(ref, { mavTaste: { ...value, ...changes } }, { mergeFields: ['mavTaste'] });
  await setDoc(owner, { uid, preferredLanguages: ['Tamil'] });
  await save(owner);
  const saved = (await getDocFromServer(owner)).data();
  assert.deepEqual(saved.preferredLanguages, ['Tamil']);
  assert.deepEqual(saved.mavTaste.artists, ['Arijit Singh']);
  assert.ok(saved.mavTaste.updatedAt.toMillis() > 0);
  const denied = { code: 'permission-denied' };
  await assert.rejects(getDocFromServer(other), denied);
  await assert.rejects(save(other), denied);
  for (const bad of [{ artists: [3] }, { songs: ['x'.repeat(71)] }, { genres: Array(7).fill('Pop') },
    { unknown: 'oops' }, { updatedAt: null }, { enabled: 'no' }]) await assert.rejects(save(owner, bad), denied);
  await save(owner, { enabled: false, artists: [] });
  assert.equal((await getDocFromServer(owner)).data().mavTaste.enabled, false);
  await setDoc(owner, { preferredLanguages: ['Hindi'] }, { merge: true });
});

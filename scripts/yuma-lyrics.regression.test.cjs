const test = require('node:test');
const assert = require('node:assert/strict');
const esbuild = require('esbuild');
const vm = require('node:vm');

function load(file) {
  const module = { exports: {} };
  const code = esbuild.buildSync({ entryPoints: [file], bundle: true, platform: 'node', format: 'cjs', write: false }).outputFiles[0].text;
  vm.runInNewContext(code, { module, exports: module.exports });
  return module.exports;
}
const math = load('src/components/yumaLyrics/engine/yumaLyricsMath.ts');
const { toYumaDocument } = load('src/components/yumaLyrics/lyricsDocument.ts');
const { advanceLyricsClock } = load('src/components/yumaLyrics/engine/lyricsClock.ts');

test('a delayed frame advances by real media elapsed time instead of accumulating lag', () => {
  assert.equal(advanceLyricsClock(1000, 1000, 100, 280, true), 1180);
  assert.equal(advanceLyricsClock(1180, 1000, 280, 420, true), 1320);
  assert.equal(advanceLyricsClock(1320, 1000, 420, 450, false), 1320);
});

test('missing native samples cannot advance lyrics indefinitely beyond playback', () => {
  assert.equal(advanceLyricsClock(1500, 1000, 500, 5000, true), 1750);
  assert.equal(advanceLyricsClock(1750, 1000, 5000, 5100, true), 1750);
  assert.equal(advanceLyricsClock(1750, 1800, 5100, 5150, true), 1800);
});

test('a word sweeps continuously between its real start and end, then fades on line exit', () => {
  const look = time => math.computeWordLook(1, 2, false, false, time, true, null, time, 7);
  assert.equal(look(0.99).opacity, 0);
  assert.ok(look(1.6).start < look(2).start);
  assert.ok(look(2).start < look(2.6).start);
  const exiting = age => math.computeWordLook(1, 2, false, false, 3, false, age, 3, 7);
  assert.ok(exiting(0.1).opacity > exiting(0.3).opacity);
  assert.equal(exiting(0.5).opacity, 0);
});

test('document mapping retains overlapping vocals and syllable groups without synthetic word sync', () => {
  const doc = toYumaDocument({ synced: true, provider: 'apple', lines: [
    { time: 1, duration: 4, text: 'Another', words: [
      { text: 'Ano', start: 1, end: 2 }, { text: 'ther', start: 2, end: 5, joinedWithPrev: true },
    ] },
    { time: 3, duration: 4, text: 'Response', align: 'right' },
  ] });
  assert.equal(doc.lines[0].endSec, 5);
  assert.equal(doc.lines[0].wordGroups.length, 1);
  assert.equal(doc.lines[0].wordGroups[0].segments.length, 2);
  assert.equal(doc.lines[1].timingMode, 'line');
  const timeline = math.insertInstrumentalBreaks(doc.lines);
  const active = math.evaluateScrollTrigger(timeline, 3500, [], undefined, true);
  assert.deepEqual(Array.from(active.activeIndices), [0, 1]);
});

test('instrumental dots start at the actual vocal end and never interrupt a held word', () => {
  const doc = toYumaDocument({ synced: true, provider: 'apple', lines: [
    { time: 0, duration: 8, text: 'Held', words: [{ text: 'Held', start: 0, end: 8 }] },
    { time: 14, text: 'Next' },
  ] });
  const timeline = math.insertInstrumentalBreaks(doc.lines);
  assert.equal(timeline[1].isInstrumental, true);
  assert.equal(timeline[1].timeMs, 8000);
  assert.equal(timeline[1].endTimeMs, 14000);
});

test('plain lyrics remain untimed', () => {
  assert.equal(toYumaDocument({ synced: false, provider: 'lrclib', lines: [{ time: 0, text: 'Plain' }] }).timingMode, 'none');
});

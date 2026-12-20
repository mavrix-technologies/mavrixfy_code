const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, dependencies) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText, { module, exports: module.exports, require: name => {
    assert.ok(name in dependencies, 'Unexpected dependency: ' + name); return dependencies[name];
  } });
  return module.exports;
}
function find(node, predicate) {
  if (Array.isArray(node)) return node.map(child => find(child, predicate)).find(Boolean);
  if (!node || typeof node !== 'object') return undefined;
  return predicate(node) ? node : find(node.props?.children, predicate);
}
const label = (tree, name) => find(tree, node => node.props?.accessibilityLabel === name);
const tagged = (tree, name) => find(tree, node => node.type === name || node.props?.testID === name);
const metrics = load('src/features/player/components/standByMetrics.ts', {}).getStandByMetrics;
const scene = load('src/features/player/components/standByMetrics.ts', {}).getStandByArtworkScene;

function fixture({ nativeArtwork = false, renderArtwork = async () => null } = {}) {
  let owner;
  let active = true;
  let snapshot = { positionMillis: 90_250, duration: 180_500 };
  let subscriptions = 0;
  const backs = new Set();
  const menus = [];
  const dimensions = { width: 844, height: 390, fontScale: 1 };
  const insets = { left: 44, right: 44, top: 0, bottom: 21 };
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const react = {
    memo: fn => fn,
    useState(initial) {
      const root = owner, index = root.index++;
      root.slots[index] ||= { value: typeof initial === 'function' ? initial() : initial };
      const slot = root.slots[index];
      return [slot.value, update => { const next = typeof update === 'function' ? update(slot.value) : update;
        if (!Object.is(next, slot.value)) { slot.value = next; root.dirty = true; } }];
    },
    useRef(value) { const index = owner.index++; return owner.slots[index] ||= { current: value }; },
    useMemo(fn, deps) { const index = owner.index++; if (!same(owner.slots[index]?.deps, deps)) owner.slots[index] = { value: fn(), deps }; return owner.slots[index].value; },
    useCallback(fn, deps) { return react.useMemo(() => fn, deps); },
    useEffect(fn, deps) {
      const root = owner, index = root.index++, previous = root.slots[index];
      if (!same(previous?.deps, deps)) root.pending.push(() => { previous?.cleanup?.(); root.slots[index] = { deps, cleanup: fn() }; });
    },
    useSyncExternalStore(subscribe, get) { react.useEffect(() => subscribe(() => {}), [subscribe]); return get(); },
  };
  const jsx = (type, props) => type?.name === 'IconButton' ? type(props) : ({ type, props: props || {} });
  const calls = [];
  let resolveLyrics;
  const lyricsRequest = new Promise(resolve => { resolveLyrics = resolve; });
  const dependencies = {
    react, 'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
    'react-native': { View: 'View', Text: 'Text', Pressable: 'Pressable', ScrollView: 'ScrollView', FlatList: 'FlatList', ActivityIndicator: 'Spinner',
      Platform: { OS: 'ios' }, PixelRatio: { get: () => 2 }, StyleSheet: { create: s => s, absoluteFillObject: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } },
      useWindowDimensions: () => dimensions,
      BackHandler: { addEventListener: (_name, fn) => { backs.add(fn); return { remove: () => backs.delete(fn) }; } },
      ActionSheetIOS: { showActionSheetWithOptions: (options, choose) => menus.push({ options, choose }) }, Alert: { alert() {} },
    },
    'react-native-safe-area-context': { useSafeAreaInsets: () => insets },
    '@expo/vector-icons/Ionicons': { __esModule: true, default: 'Icon' },
    'expo-image': { Image: 'Image' }, 'expo-linear-gradient': { LinearGradient: 'Gradient' },
    'react-native-svg': { __esModule: true, default: 'Svg', Defs: 'Defs', Image: 'ArtworkImage', LinearGradient: 'Fade', Mask: 'Mask', Rect: 'Rect', Stop: 'Stop' },
    '@/components/PlayerSlider': { PlayerSlider: 'Slider' },
    '@/lib/musicData': { formatDuration: seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0') },
    '@/lib/appActivity': { useAppIsActive: () => active },
    '@/utils/stringUtils': { unescapeHtml: value => value },
    '@/services/audio/playbackProgressStore': { getPlaybackProgressSnapshot: () => snapshot,
      subscribePlaybackProgress: () => { subscriptions++; return () => { subscriptions--; }; } },
    '@/services/lyricsService': { getSongLyrics: () => lyricsRequest },
    '@/components/yumaLyrics/YumaKaraokeView': { YumaKaraokeView: 'Karaoke' },
    '@/services/artwork/nativeArtwork': { nativeArtworkAvailable: nativeArtwork, renderNativeArtwork: renderArtwork },
    './StandByArtwork': { StandByArtwork: 'Artwork' }, './StandByContent': { StandByContent: 'Content' },
    './standByMetrics': { getStandByMetrics: metrics, getStandByArtworkScene: scene }, './AudioOutputPicker': { AudioOutputPicker: 'Output' },
    './PlaybackInfo': { PlaybackInfo: 'Format' }, './QueueSleepTimer': { __esModule: true, default: 'Timer' },
  };
  dependencies['@/components/yumaLyrics/useSongLyrics'] = load('src/components/yumaLyrics/useSongLyrics.ts', dependencies);
  dependencies['@/components/yumaLyrics/lyricsDocument'] = load('src/components/yumaLyrics/lyricsDocument.ts', dependencies);
  const { StandByOverlay } = load('src/features/player/components/StandByOverlay.tsx', dependencies);
  const { StandByArtwork } = load('src/features/player/components/StandByArtwork.tsx', dependencies);
  const { StandByContent } = load('src/features/player/components/StandByContent.tsx', dependencies);
  const props = { visible: true, song: { id: 'song', title: 'Song', artist: 'Artist', coverUrl: 'https://example.test/cover.jpg', duration: 180.5 },
    liked: false, queue: [], queueIndex: 0, isPlaying: true, transportActive: true, isShuffled: false, repeatMode: 'off', volume: 1,
    standByStyle: 'classic', controlsDimmed: false,
    ...Object.fromEntries(['onTogglePlay', 'onSkipNext', 'onSkipPrev', 'onToggleShuffle', 'onToggleRepeat', 'onSelectStyle', 'onToggleLike', 'onPlayQueueSong', 'onExitStandBy', 'onTouchActivity', 'onSeek', 'onChangeVolume']
      .map(name => [name, value => calls.push([name, value])])) };
  function mount(component, initial) {
    const root = { index: 0, slots: [], pending: [], dirty: false, props: initial };
    return { render(next = root.props) { root.props = next; let tree, pass = 0;
      do { if (++pass > 20) throw Error('Render loop'); owner = root; root.index = 0; root.dirty = false; tree = component(next); root.pending.splice(0).forEach(fn => fn()); } while (root.dirty);
      return tree;
    }, unmount() { root.slots.forEach(slot => slot?.cleanup?.()); } };
  }
  return { props, calls, menus, backs, dimensions, insets, StandByOverlay, StandByArtwork, StandByContent, mount, resolveLyrics,
    subscriptions: () => subscriptions, setActive: value => { active = value; }, setSnapshot: value => { snapshot = value; } };
}

test('native canvas fills the window while controls respect the notch and keep useful width', () => {
  for (const [width, height] of [[568, 320], [844, 390], [932, 430], [1366, 1024]]) {
    const m = metrics(width, height, { left: 44, right: 44 });
    assert.ok(m.width >= 248);
    assert.ok(m.left >= 60);
    assert.equal(m.left + m.width + m.right, width);
    assert.equal(m.height, height);
  }
});

test('compatibility geometry stays bounded and preserves natural artwork proportions', () => {
  for (const ratio of [1, 16 / 9, 4]) {
    const layout = scene(844, 390, ratio);
    assert.equal(layout.imageWidth, 390 * ratio);
    assert.equal(layout.extensionWidth, Math.max(0, 844 - layout.imageWidth));
    assert.ok(layout.extensionWidth <= 844);
  }
});

test('artwork keeps its native proportions without zoom, frames or outer safe-area padding', () => {
  const f = fixture();
  const art = f.mount(f.StandByArtwork, { uri: 'cover', width: 844, height: 390, night: false });
  let tree = art.render();
  let image = tagged(tree, 'Image');
  assert.equal(image.props.style.width, 390); assert.equal(image.props.style.height, 390);
  assert.equal(image.props.style.top, 0); assert.equal(image.props.contentFit, 'contain');
  assert.equal(tree.props.style.top, 0); assert.equal(tree.props.style.bottom, 0);
  assert.equal(tree.props.style.paddingTop, undefined); assert.equal(image.props.transform, undefined);
  tagged(tree, 'Image').props.onLoad({ source: { width: 1920, height: 1080 } });
  tree = art.render(); image = tagged(tree, 'Image');
  assert.equal(image.props.style.height, 390); assert.equal(image.props.style.width / image.props.style.height, 1920 / 1080);
  assert.equal(image.props.source, tagged(tree, 'ArtworkImage').props.href);
  assert.equal(tagged(tree, 'Image').props.style.transform, undefined);
  assert.equal(tagged(tree, 'standby-clamp-fallback').props.viewBox, '1919 0 1 1080', 'fallback samples exactly the final source column');
  const outgoingLoad = image.props.onLoad;
  tree = art.render({ uri: 'another-cover', width: 844, height: 390, night: false });
  assert.equal(tagged(tree, 'Image').props.style.width, 390, 'old aspect ratios cannot distort the next song');
  outgoingLoad({ source: { width: 1920, height: 1080 } });
  assert.equal(tagged(art.render(), 'Image').props.style.width, 390, 'late image events cannot overwrite current dimensions');
});

test('native results ignore outgoing requests and preserve the fallback until the current image loads', async () => {
  const pending = [];
  const f = fixture({ nativeArtwork: true, renderArtwork: (...args) => new Promise(resolve => pending.push({ args, resolve })) });
  const art = f.mount(f.StandByArtwork, { uri: 'first', width: 844, height: 390, night: false });
  art.render(); art.render({ uri: 'second', width: 844, height: 390, night: false });
  assert.equal(pending[0].args[4], 14);
  pending[0].resolve('file:///old.png'); await Promise.resolve();
  assert.equal(tagged(art.render(), 'standby-native-composite'), undefined);
  pending[1].resolve('file:///new.png'); await Promise.resolve();
  let tree = art.render();
  const native = tagged(tree, 'standby-native-composite');
  assert.equal(native.props.source.uri, 'file:///new.png');
  assert.ok(tagged(tree, 'standby-clamp-fallback'));
  native.props.onLoad(); tree = art.render();
  assert.equal(tagged(tree, 'standby-clamp-fallback'), undefined);
  art.render({ uri: 'third', width: 844, height: 390, night: false });
  pending[2].resolve('file:///third.png'); await Promise.resolve();
  native.props.onError();
  tree = art.render();
  assert.equal(tagged(tree, 'standby-native-composite').props.source.uri, 'file:///third.png', 'late errors must not remove a newer native result');
  tagged(tree, 'standby-native-composite').props.onError();
  assert.ok(tagged(art.render(), 'standby-clamp-fallback'));
  art.unmount();
});

test('buffering preserves the transport button while the lyrics clock stays paused', () => {
  const f = fixture();
  const overlay = f.mount(f.StandByOverlay, { ...f.props, isPlaying: false, transportActive: true });
  let tree = overlay.render();
  assert.ok(label(tree, 'Pause'), 'loading the next song does not flash the Play icon');
  assert.equal(label(tree, 'Play'), undefined);
  label(tree, 'Pause').props.onPress();
  assert.ok(f.calls.some(([name]) => name === 'onTogglePlay'), 'Pause remains available during buffering');
  tree = overlay.render({ ...f.props, isPlaying: true, transportActive: false });
  assert.ok(label(tree, 'Play'), 'a user pause updates immediately, before native output stops');
  tree = overlay.render({ ...f.props, isPlaying: false, transportActive: true });
  label(tree, 'Show lyrics').props.onPress();
  assert.equal(tagged(overlay.render(), 'Content').props.isPlaying, false, 'transport intent cannot advance buffered lyrics');
  overlay.unmount();
});

test('minimal controls keep playback, liking, volume and native audio routing functional', () => {
  const f = fixture(); const overlay = f.mount(f.StandByOverlay, f.props); const tree = overlay.render();
  assert.equal(tagged(tree, 'Artwork').props.height, 390);
  assert.equal(tagged(tree, 'standby-right-pane').props.style[0].top, 0);
  for (const name of ['Previous track', 'Pause', 'Next track', 'Save to liked songs']) label(tree, name).props.onPress();
  assert.deepEqual(f.calls.filter(([name]) => name !== 'onTouchActivity').map(([name]) => name), ['onSkipPrev', 'onTogglePlay', 'onSkipNext', 'onToggleLike']);
  assert.ok(tagged(tree, 'Output').props.compact);
  label(tree, 'Volume').props.onValueChange(2);
  assert.equal(f.calls.at(-1)[1], 1);
  assert.equal(tagged(tree, 'standby-overlay').props.style.paddingBottom, undefined);
  overlay.unmount(); assert.equal(f.backs.size, 0);
});

test('lyrics occupy the whole right pane and Back returns to playback before closing', () => {
  const f = fixture(); const overlay = f.mount(f.StandByOverlay, f.props);
  label(overlay.render(), 'Show lyrics').props.onPress();
  let tree = overlay.render();
  assert.equal(tagged(tree, 'Content').props.view, 'lyrics');
  assert.ok(label(tree, 'Back to playback controls'));
  assert.equal(tagged(tree, 'standby-playback-controls'), undefined);
  assert.ok(label(tree, 'Player options'));
  [...f.backs][0](); tree = overlay.render();
  assert.ok(tagged(tree, 'standby-playback-controls'));
  label(tree, 'Close StandBy').props.onPress(); assert.equal(f.calls.at(-1)[0], 'onExitStandBy');
  overlay.unmount();
});

test('native options expose shuffle, repeat, timer, appearance and exit without filling the screen with buttons', () => {
  const f = fixture(); const overlay = f.mount(f.StandByOverlay, f.props);
  label(overlay.render(), 'Player options').props.onPress();
  const menu = f.menus[0];
  assert.equal(menu.options.cancelButtonIndex, 0);
  menu.choose(2); menu.choose(3); menu.choose(4);
  assert.equal(tagged(overlay.render(), 'Content').props.view, 'timer');
  menu.choose(5); menu.choose(6);
  assert.deepEqual(f.calls.filter(([name]) => name !== 'onTouchActivity').map(([name]) => name), ['onToggleShuffle', 'onToggleRepeat', 'onSelectStyle', 'onExitStandBy']);
  overlay.unmount();
});

test('progress preserves fractional duration, clamps seeks and unsubscribes in background', () => {
  const f = fixture(); const root = f.mount(f.StandByOverlay, f.props);
  const node = find(root.render(), value => value.type?.name === 'StandByTimeline');
  const timeline = f.mount(node.type, node.props);
  let tree = timeline.render();
  assert.equal(tagged(tree, 'Slider').props.maximumValue, 180.5);
  tagged(tree, 'Slider').props.onSlidingComplete(90.25);
  assert.equal(f.calls.at(-1)[1], 0.5);
  assert.equal(f.subscriptions(), 1);
  f.setActive(false); timeline.render(); assert.equal(f.subscriptions(), 0);
  f.setSnapshot({ positionMillis: NaN, duration: 0 });
  tree = timeline.render({ ...node.props, songDuration: 0 });
  assert.equal(tagged(tree, 'Slider').props.disabled, true);
  const count = f.calls.length; tagged(tree, 'Slider').props.onSlidingComplete(30); assert.equal(f.calls.length, count);
  timeline.unmount(); root.unmount();
});

test('lyrics use the shared word renderer and keep its timing and seeking contract', async () => {
  const f = fixture();
  const wrapper = f.mount(f.StandByContent, { ...f.props, view: 'lyrics', onBack() {} });
  const child = wrapper.render(); const panel = f.mount(child.type, child.props);
  assert.ok(tagged(panel.render(), 'Spinner'));
  f.resolveLyrics({ synced: true, provider: 'apple', lines: [{ time: 10, text: 'Two words', words: [
    { text: 'Two', start: 10, end: 12 }, { text: 'words', start: 12, end: 15 },
  ] }] }); await Promise.resolve();
  const surface = tagged(panel.render(), 'Karaoke');
  assert.equal(surface.props.document.lines[0].wordGroups[1].segments[0].startSec, 12);
  assert.equal(surface.props.currentPositionSeconds, 90.25);
  surface.props.onSeek(90.25); assert.equal(f.calls.at(-1)[1], 0.5);
  assert.equal(f.subscriptions(), 1); panel.unmount(); assert.equal(f.subscriptions(), 0);
});

test('queue only contains upcoming occurrences and plays the exact selected song', () => {
  const f = fixture(); const queue = Array.from({ length: 100 }, (_, i) => ({ id: 's' + i, title: 'Track ' + i, artist: 'Artist' }));
  const props = { ...f.props, view: 'queue', queue, queueIndex: 2, onBack() {} };
  const wrapper = f.mount(f.StandByContent, props); const child = wrapper.render(); const panel = f.mount(child.type, child.props);
  const list = tagged(panel.render(), 'FlatList');
  assert.equal(list.props.data[0], queue[3]); assert.equal(list.props.windowSize, 5);
  list.props.renderItem({ item: queue[4] }).props.onPress();
  assert.equal(f.calls.at(-1)[1], queue[4]); panel.unmount();
});

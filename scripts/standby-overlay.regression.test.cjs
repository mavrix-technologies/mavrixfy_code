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
    useEffectEvent(fn) {
      const slot = owner.slots[owner.index++] ||= { current: fn };
      slot.current = fn;
      return (...args) => slot.current(...args);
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
    '@/components/MusicArtwork': { MusicArtwork: 'MusicArtwork' },
    '@/services/youtube/YouTubeArtwork': { youTubeDisplayArtworkUrl: (uri, px) => `${uri}?px=${px}` },
    '@/lib/musicData': { formatDuration: seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0') },
    '@/lib/appActivity': { useAppIsActive: () => active },
    '@/lib/colorExtractor': { useArtworkPalette: () => ({ background: '#1A2B3C', accent: '#26E19A', secondaryAccent: '#148A62', muted: '#102018', text: '#FFFFFF', secondaryText: '#CCCCCC', isDark: true, primary: '#26E19A' }) },
    '@/lib/colorMath': { blendHexColors: (a, b) => b || a, colorWithAlpha: (hex, alpha) => `${hex}@${alpha}` },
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

test('artwork uses a floating rounded card with song-matched ambient gradient (not edge-clamped)', () => {
  const f = fixture();
  const art = f.mount(f.StandByArtwork, { uri: 'cover', width: 844, height: 390, night: false, cardSize: 300, cardLeft: 80, cardTop: 45 });
  const tree = art.render();
  assert.equal(tagged(tree, 'standby-clamp-fallback'), undefined, 'no Apple Music edge-clamp stretch');
  const card = tagged(tree, 'standby-artwork-card');
  assert.equal(card.props.style[1].width, 300);
  assert.equal(card.props.style[1].height, 300);
  assert.equal(card.props.style[1].left, 80);
  assert.equal(card.props.style[1].top, 45);
  assert.equal(card.props.style[1].opacity, 1);
  const wash = tagged(tree, 'standby-ambient-wash');
  assert.equal(wash.props.blurRadius, 75);
  const nightTree = art.render({ uri: 'cover', width: 844, height: 390, night: true, cardSize: 300, cardLeft: 80, cardTop: 45 });
  assert.ok(tagged(nightTree, 'standby-artwork-card').props.style[1].opacity < 1, 'night mode softly dims the card');
  assert.ok(tagged(nightTree, 'standby-ambient-wash').props.style[1].opacity < wash.props.style[1].opacity, 'night mode dims ambient wash');
  const heroArt = tagged(tree, 'MusicArtwork');
  assert.equal(heroArt.props.uri, 'cover');
  assert.equal(heroArt.props.size, 300);
  assert.equal(wash.props.source.uri, 'cover?px=320');
  const brand = tagged(tree, 'standby-brand-label');
  assert.ok(brand, 'MAVRIXFY MUSIC caption renders under artwork');
  assert.equal(brand.props.style[1].top, 355);
  assert.equal(brand.props.style[1].width, 300);
});

test('standby metrics compute a balanced square artwork card inside the left column', () => {
  for (const [width, height] of [[568, 320], [844, 390], [932, 430], [1366, 1024]]) {
    const m = metrics(width, height, { left: 44, right: 44 });
    assert.ok(m.cardSize >= 120 && m.cardSize <= 420);
    assert.ok(m.cardLeft >= 44);
    assert.ok(m.cardLeft + m.cardSize <= m.left);
    assert.ok(m.cardTop >= 0 && m.cardTop + m.cardSize <= height);
  }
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

test('lyrics, queue, and timer show an in-pane Back button and return to controls before closing', () => {
  const f = fixture(); const overlay = f.mount(f.StandByOverlay, f.props);
  for (const [openLabel, expectedView] of [['Show lyrics', 'lyrics'], ['Show playback queue', 'queue'], ['Sleep timer', 'timer']]) {
    label(overlay.render(), openLabel).props.onPress();
    let tree = overlay.render();
    assert.equal(tagged(tree, 'Content').props.view, expectedView);
    assert.ok(tagged(tree, 'standby-subview-back'), expectedView + ' shows explicit Back button');
    assert.equal(tagged(tree, 'standby-playback-controls'), undefined);
    tagged(tree, 'standby-subview-back').props.onPress();
    tree = overlay.render();
    assert.ok(tagged(tree, 'standby-playback-controls'), expectedView + ' returns to controls');
  }
  label(overlay.render(), 'Show lyrics').props.onPress();
  assert.equal(tagged(overlay.render(), 'Content').props.view, 'lyrics');
  [...f.backs][0]();
  assert.ok(tagged(overlay.render(), 'standby-playback-controls'));
  label(overlay.render(), 'Close StandBy').props.onPress();
  assert.equal(f.calls.at(-1)[0], 'onExitStandBy');
  overlay.unmount();
});

test('inline options expose shuffle, repeat, timer, appearance, lyrics, queue and audio output directly without popups', () => {
  const f = fixture(); const overlay = f.mount(f.StandByOverlay, f.props);
  let tree = overlay.render();
  assert.equal(label(tree, 'Player options'), undefined, 'no ellipsis popup button');
  label(tree, 'Turn shuffle on').props.onPress();
  label(tree, 'Repeat off').props.onPress();
  label(tree, 'Sleep timer').props.onPress();
  assert.equal(tagged(overlay.render(), 'Content').props.view, 'timer');
  tagged(overlay.render(), 'standby-subview-back').props.onPress();
  label(overlay.render(), 'Dim appearance').props.onPress();
  label(overlay.render(), 'Close StandBy').props.onPress();
  assert.equal(f.menus.length, 0, 'never opens ActionSheetIOS popup');
  assert.deepEqual(f.calls.filter(([name]) => name !== 'onTouchActivity').map(([name]) => name), ['onToggleShuffle', 'onToggleRepeat', 'onSelectStyle', 'onExitStandBy']);
  const topActions = tagged(tree, 'standby-top-actions');
  assert.ok(topActions, 'top-right action bar contains appearance toggle and close button');
  assert.equal(topActions.props.style[1].top, 14);
  assert.equal(topActions.props.style[1].right, 56);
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
  const rowEl = list.props.renderItem({ item: queue[4] });
  const row = f.mount(rowEl.type, rowEl.props);
  row.render().props.onPress();
  assert.equal(f.calls.at(-1)[1], queue[4]); row.unmount(); panel.unmount();
});

const withAppearanceMocks = require("./appearance-test-mocks.cjs");
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const test = require('node:test');
const { fixture: audioFixture, tracks } = require('./helpers/audio-player-fixture.cjs');

function load(file, dependencies = {}, globals = {}, extraSource = '') {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8') + extraSource, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
  }).outputText, { module, exports: module.exports, require: withAppearanceMocks(function resolveTestDependency(name) {
    if (name === "@/constants/colors") return require("../src/constants/colors.ts");
    if (name === "@/lib/colorMath") return require("../src/lib/colorMath.ts"); if (name.startsWith("@expo/vector-icons/")) return { __esModule: true, default: resolveTestDependency("@expo/vector-icons")[name.split("/").pop()] };

    if (!(name in dependencies)) throw Error(`Unmocked dependency ${name}`);
    return dependencies[name];

}), ...globals });
  return module.exports;
}

test('decorative consumers share one lifecycle listener and release it on unmount', () => {
  let nativeListener; let subscriptions = 0; let removals = 0; let notifications = 0;
  const AppState = { currentState: 'active', addEventListener: (_, listener) => {
    subscriptions++; nativeListener = listener; return { remove: () => removals++ };
  } };
  const activity = load('src/lib/appActivity.ts', { react: {}, 'react-native': { AppState } });
  const unsubscribe = Array.from({ length: 20 }, () => activity.subscribeAppActivity(() => notifications++));
  assert.equal(subscriptions, 1);
  AppState.currentState = 'background'; nativeListener('background');
  assert.equal(activity.getAppIsActive(), false);
  assert.equal(notifications, 20);
  assert.equal(activity.getAppIsBackgrounded(), true);
  nativeListener('inactive'); assert.equal(notifications, 40);
  assert.equal(activity.getAppIsBackgrounded(), false, 'inactive system overlays are not a backgrounded app');
  assert.equal(activity.getAppIsActive(), false);
  AppState.currentState = 'active'; nativeListener('active');
  assert.equal(activity.getAppIsActive(), true);
  unsubscribe.forEach(fn => fn()); assert.equal(removals, 1);
  AppState.currentState = 'background';
  const stop = activity.subscribeAppActivity(() => {});
  assert.equal(activity.getAppIsActive(), false);
  stop(); assert.equal(removals, 2);
});

test('shared player sheet closes once and retains its presentation through background and StandBy', () => {
  let foreground = true, focused = true, standbyEnabled = false, viewport = null, canGoBack = true;
  let preventRemoval, removalBlocked;
  const closedSheets = [], played = [], focusEffects = [], closed = [], backHandlers = [], orientations = [];
  const refs = [];
  const states = [], effectDeps = [];
  const sharedValues = [];
  let sharedIndex = 0;
  let refIndex = 0, stateIndex = 0, effectIndex = 0, dirty = false;
  const ui = { current: 'mini', expandPlayer: () => { ui.current = 'expanded'; }, collapsePlayer: () => { ui.current = 'mini'; }, beginCollapse: () => { ui.current = 'collapsing'; } };
  const react = {
    memo: fn => fn, useEffect: (fn, deps) => {
      const slot = effectIndex++;
      if (effectDeps[slot] && deps?.every((value, index) => Object.is(value, effectDeps[slot][index]))) return;
      effectDeps[slot] = deps;
      fn();
    }, useCallback: fn => fn, useMemo: fn => fn(), useRef: value => refs[refIndex++] ??= { current: value }, useState: initial => {
      const slot = stateIndex++;
      if (!(slot in states)) states[slot] = typeof initial === 'function' ? initial() : initial;
      if (slot === 2) viewport = states[slot];
      return [states[slot], update => {
        const next = typeof update === 'function' ? update(states[slot]) : update;
        if (!Object.is(next, states[slot])) { states[slot] = next; dirty = true; }
        if (slot === 2) viewport = next;
      }];
    },
    createElement: (type, props, ...children) => ({ type, props, children }),
  };
  react.useLayoutEffect = react.useEffect;
  const dependencies = {
    react,
    '@/lib/appActivity': { useAppIsActive: () => foreground, useAppIsBackgrounded: () => !foreground },
    '@/constants/platform': { IS_IOS: true },
    '@/lib/playerUIState': { playerUIStateStore: ui, readMiniPlayerOrigin: () => null },
    'expo-router': { usePreventRemove: (blocked, callback) => { removalBlocked = blocked; preventRemoval = callback; },
      useLocalSearchParams: () => ({}), router: { replace: path => closed.push(path) }, useIsFocused: () => focused, useFocusEffect: fn => focusEffects.push(fn), useNavigation: () => navigation },
    '../components/PlayerContainerTransition': { PlayerContainerTransition: 'Transition' },
    '../hooks/usePlayerArtworkMeasurement': { usePlayerArtworkMeasurement: () => ({ contentRef: {}, transitionArtworkRef: {}, artwork: null, measureArtwork() {} }) },
    '@/lib/queueRef': { globalQueueSheetRef: { current: { collapse: () => closedSheets.push('queue') } } },
    '@/lib/addSongsSheetRef': { globalAddSongsSheetRef: { current: { collapse: () => closedSheets.push('add-songs') } } },
    'expo-status-bar': { StatusBar: 'StatusBar' },
    'expo-keep-awake': { useKeepAwake() {} },
    '@/services/audio/PlaybackEngine': {
      usePlaybackNowPlaying: () => ({ currentSong: { id: 'song' }, queue: [], queueIndex: 0 }),
      usePlaybackPlayState: () => ({ isPlaying: false }),
      usePlaybackTransportActive: () => true,
    },
    '@/contexts/PlayerContextDefs': { usePlayerActions: () => ({
      isLiked: () => false, playSong: (song, queue) => played.push({ song, queue }),
    }) },
    '@/lib/colorExtractor': { useArtworkPalette: () => ({ accent: '#fff', background: '#000' }), getArtworkAmbientGradientStops: () => ['rgba(25,80,130,0.42)', '#000'] },
    'react-native': { View: 'View', useWindowDimensions: () => ({ width: 390, height: 844 }), BackHandler: { addEventListener: (_name, handler) => { backHandlers.push(handler); return { remove() {} }; } } },
    '@gorhom/bottom-sheet': { __esModule: true, default: 'BottomSheet',
      useGestureEventsHandlersDefault: () => ({ handleOnEnd: () => { nativeGestureEnds++; } }) },
    'react-native-safe-area-context': { SafeAreaProvider: 'SafeAreaProvider', useSafeAreaInsets: () => ({ top: 47, bottom: 34 }) },
    'react-native-gesture-handler': { GestureHandlerRootView: 'GestureHandlerRootView' },
    'react-native-reanimated': { useSharedValue: initial => sharedValues[sharedIndex++] ??= {
      value: initial,
      get() { return this.value; },
      modify(update) { this.value = update(this.value); },
    } },
    '../styles/playerScreenStyles': { styles: { container: { flex: 1 } } },
    '../components/StandByOverlay': { StandByOverlay: 'StandByOverlay' },
    '../hooks/useStandByMode': { useStandByMode: () => ({
      isStandByActive: standbyEnabled && focused && foreground,
      enterStandBy: () => { standbyEnabled = true; },
      exitStandBy: () => { standbyEnabled = false; },
    }) },
  };
  const navigation = { canGoBack: () => canGoBack, goBack: () => closed.push('route-back'),
    setOptions: options => orientations.push(options.orientation) };
  let nativeGestureEnds = 0;
  for (const name of ['@/components/FullscreenKaraokeModal', '@/services/audio/playbackProgressStore',
    'react-native-worklets', '../components/PlayerAmbientBackdrop', '../components/PlayerTrackCarousel',
    '../components/PlayerBottomDetailsSection', '../components/PlayerControlsSection',
    '../components/PlayerEmptyState', '../components/PlayerStickyHeader', '../hooks/useLegacyPlayerViewState']) dependencies[name] = {};
  dependencies['react-native-worklets'] = { scheduleOnRN: fn => fn() };
  const { PlayerScreen } = load('src/features/player/screens/PlayerScreen.tsx', dependencies);
  const render = () => { let tree; do { dirty = false; refIndex = 0; stateIndex = 0; effectIndex = 0; sharedIndex = 0; tree = PlayerScreen(); } while (dirty); return tree; };
  const content = node => node?.type?.name === 'LegacyPlayerScreenView' ? node : node?.children?.map(content).find(Boolean);
  const find = (node, type) => node?.type === type ? node : node?.children?.map(child => find(child, type)).find(Boolean);
  const freshRoute = () => { refs.length = 0; states.length = 0; effectDeps.length = 0; return render(); };
  const completeClose = () => { find(render(), 'Transition').props.onCloseComplete(); render(); };
  const initial = render();
  assert.equal(orientations.at(-1), 'portrait', 'the presented native controller starts in portrait');
  const initialSheet = find(initial, 'BottomSheet');
  const layoutState = initialSheet.props.containerLayoutState;
  assert.equal(layoutState.get().height, 844, 'supported layout API seeds the first frame before native measurement');
  assert.deepEqual(Object.keys(layoutState.get().offset).sort(), ['bottom', 'left', 'right', 'top']);
  // Run the installed library's actual dev validator: the type declarations
  // still accept containerHeight, but the runtime deliberately rejects it.
  const { usePropsValidator } = load('node_modules/@gorhom/bottom-sheet/src/hooks/usePropsValidator.ts', {
    react,
    invariant: require('invariant'),
    '../components/bottomSheet/constants': { INITIAL_SNAP_POINT: -999 },
  });
  assert.throws(() => usePropsValidator({ ...initialSheet.props, containerHeight: 844 }), /containerHeight.*deprecated/);
  assert.doesNotThrow(() => usePropsValidator(initialSheet.props));
  // The hosting container updates this same shared value after measurement.
  layoutState.modify(state => ({ ...state, height: 740, offset: { top: 47, bottom: 0, left: 0, right: 0 } }));
  assert.equal(content(initial).props.viewport.height, 844, 'player content exists on the first render, before sheet animation starts');
  assert.equal(typeof find(initial, 'View').props.onLayout, 'function', 'outer route owns viewport measurement');
  assert.equal(find(initial, 'BottomSheet').children[0].props.style.height, 844, 'sheet content is bounded by the route, not its scrollable children');
  find(initial, 'View').props.onLayout({ nativeEvent: { layout: { width: 390, height: 740 } } });
  const first = render();
  assert.equal(content(first).props.viewport.width, 390);
  assert.equal(content(first).props.viewport.height, 740, 'layout uses the outer route height, independent of sheet animation and scroll content');
  assert.equal(find(first, 'BottomSheet').children[0].props.style.height, 740);
  const saved = viewport;
  find(first, 'View').props.onLayout({ nativeEvent: { layout: { width: 390, height: 740 } } });
  assert.equal(viewport, saved, 'unchanged layout does not trigger a state update');
  find(first, 'View').props.onLayout({ nativeEvent: { layout: { width: 0, height: 0 } } });
  assert.equal(viewport, saved, 'temporary empty layouts cannot collapse player content');
  find(first, 'View').props.onLayout({ nativeEvent: { layout: { width: 844, height: 390 } } });
  const rotated = render();
  assert.equal(content(rotated).props.viewport.height, 390, 'rotation uses the new visible viewport');
  assert.equal(find(rotated, 'BottomSheet').children[0].props.style.width, 844);
  find(rotated, 'View').props.onLayout({ nativeEvent: { layout: { width: 390, height: 740 } } });
  const leave = focusEffects.at(-1)();
  assert.equal(ui.current, 'expanded');
  const sheet = find(first, 'BottomSheet');
  assert.equal(content(first).props.interactionReady, true, 'controls stay usable during opening');
  assert.equal(sheet.props.snapPoints[0], '100%');
  assert.equal(sheet.props.backgroundStyle.backgroundColor, require('../src/constants/colors.ts').default.surface, 'translucent artwork colours must sit over an opaque sheet base');
  assert.equal(sheet.props.handleComponent, null, 'no grabber or separate safe-area handle height');
  assert.equal(sheet.props.onClose, undefined, 'the inner sheet cannot dismiss the route during layout');
  assert.equal(sheet.props.animateOnMount, false, 'opening must not wait for an additional sheet spring');
  assert.equal(sheet.props.containerHeight, undefined, 'deprecated layout props must not reach the native runtime');
  assert.equal(sheet.props.containerOffset, undefined);
  assert.equal(sheet.props.containerLayoutState, layoutState, 'layout changes retain the shared container state');
  assert.equal(sheet.props.containerLayoutState.get().height, 740);
  assert.equal(sheet.props.containerLayoutState.get().offset.top, 47, 'measured offsets are preserved across renders');
  assert.doesNotThrow(() => usePropsValidator(sheet.props));
  content(first).props.onClose();
  assert.deepEqual(closed, [], 'header requests reverse motion before removing its native route');
  render();
  assert.equal(ui.current, 'collapsing');
  completeClose();
  assert.deepEqual(closed, ['route-back']);
  content(first).props.onClose();
  assert.deepEqual(closed, ['route-back'], 'late gesture completion does not pop another route');
  freshRoute(); // A fresh player route has its own dismissal guard.
  const back = backHandlers.at(-1);
  assert.equal(back(), true);
  assert.equal(closed.length, 1, 'Android Back also waits for the morph');
  completeClose();
  assert.deepEqual(closed, ['route-back', 'route-back']);
  back();
  assert.equal(closed.length, 2, 'repeated Back cannot pop the underlying screen');
  const draggedSheet = find(freshRoute(), 'BottomSheet');
  const gesture = draggedSheet.props.gestureEventsHandlersHook();
  gesture.handleOnEnd(1, { translationY: 5, velocityY: 0 });
  assert.equal(nativeGestureEnds, 1);
  gesture.handleOnEnd(1, { translationY: 90, velocityY: 600 });
  assert.equal(nativeGestureEnds, 1, 'dismissal starts a single motion with no BottomSheet snap');
  gesture.handleOnEnd(1, { translationY: 95, velocityY: 600 });
  completeClose();
  assert.equal(closed.length, 3, 'drag completion still dismisses exactly once');
  canGoBack = false;
  content(freshRoute()).props.onClose();
  completeClose();
  assert.equal(closed.at(-1), '/(tabs)', 'a direct player link returns to tabs');
  canGoBack = true;
  freshRoute();
  let repeatedRemoval = 0;
  preventRemoval({ repeat: () => { assert.equal(removalBlocked, false); repeatedRemoval++; } });
  preventRemoval({ repeat: () => assert.fail('a second removal cannot replace the pending action') });
  assert.equal(repeatedRemoval, 0, 'SDK 58 removal waits for the reverse morph');
  completeClose();
  assert.equal(repeatedRemoval, 1, 'resume the exact blocked action through the Router repeat callback');
  freshRoute();
  ui.expandPlayer();
  content(first).props.onEnterStandBy();
  const standby = render();
  assert.equal(orientations.at(-1), 'landscape', 'tap updates the presented native controller, not only the root Expo lock');
  assert.ok(content(standby), "player stays mounted beneath StandBy");
  assert.equal(content(standby).props.interactionReady, false);
  assert.ok(find(standby, 'BottomSheet'), 'StandBy keeps the sheet mounted');
  assert.equal(find(standby, 'BottomSheet').props.enableContentPanningGesture, undefined, 'gesture host type stays stable underneath StandBy');
  assert.deepEqual(closedSheets, ['queue', 'add-songs']);
  find(standby, 'View').props.onLayout({ nativeEvent: { layout: { width: 844, height: 390 } } });
  const landscapeStandby = render();
  assert.equal(content(landscapeStandby).props.viewport.width, 390, 'hidden player does not resize its carousel during StandBy');
  assert.equal(find(landscapeStandby, 'StandByOverlay').props.rootViewport.width, 844);
  assert.equal(find(landscapeStandby, 'StatusBar').props.hidden, true, 'StandBy hides the system status bar for full-bleed landscape');
  find(landscapeStandby, 'View').props.onLayout({ nativeEvent: { layout: { width: 390, height: 740 } } });
  const overlay = find(standby, 'StandByOverlay');
  assert.equal(overlay.props.transportActive, true, 'Pause follows intent during a track change');
  assert.equal(overlay.props.isPlaying, false, 'the lyrics clock still follows native output');
  const song = { id: 'next' }; overlay.props.onPlayQueueSong(song);
  assert.equal(played[0].song, song);
  overlay.props.onExitStandBy();
  assert.ok(content(render()), 'StandBy Back restores the same route');
  assert.equal(orientations.at(-1), 'portrait', 'exit restores the native controller orientation');
  assert.equal(find(render(), 'BottomSheet').props.enableContentPanningGesture, undefined);
  assert.equal(ui.current, 'expanded');
  foreground = false;
  assert.equal(content(render()), undefined);
  assert.ok(find(render(), 'BottomSheet'), 'backgrounding does not remount the sheet');
  foreground = true; assert.ok(content(render()));
  leave(); assert.equal(ui.current, 'mini');
});

test('opening keeps content geometry stable and header mode resists scroll jitter', () => {
  let stateUpdates = 0;
  const react = {
    memo: fn => fn, useCallback: fn => fn, useMemo: fn => fn(), useRef: value => ({ current: value }),
    useEffect() {},
    useState: initial => [initial, () => stateUpdates++],
    createElement: (type, props, ...children) => ({ type, props, children }),
  };
  const dependencies = {
    react, 'react-native': { View: 'View' },
    '@gorhom/bottom-sheet': { BottomSheetScrollView: 'Scroll' },
    'react-native-reanimated': {
      __esModule: true, default: { View: 'Animated.View' },
      withTiming: value => value,
      useAnimatedStyle: fn => fn(),
      useSharedValue: value => ({ value, get() { return this.value; }, set(next) { this.value = next; } }),
    },
    '../styles/playerScreenStyles': { styles: {} },
    '../hooks/useLegacyPlayerViewState': { useLegacyPlayerViewState: () => {
      return { screenSong: { id: 'song' }, playbackState: { isPlaying: true }, artworkPalette: { accent: '#fff' },
        screenWidth: 390, screenHeight: 844, interactionReady: true, shouldRenderBackgroundVideo: true };
    } },
    '../components/PlayerBottomDetailsSection': { PlayerBottomDetailsSection: 'Details' },
    '../components/PlayerControlsSection': { PlayerControlsSection: 'Controls' },
    '@/services/audio/playbackProgressStore': { getPlaybackProgressSnapshot: () => ({ positionMillis: 0 }) },
  };
  for (const name of ['@/components/FullscreenKaraokeModal', '@/lib/appActivity', '@/lib/playerUIState',
    'expo-router', '@/services/audio/PlaybackEngine', '@/contexts/PlayerContextDefs', '@/lib/colorExtractor',
    '@/lib/queueRef', '@/lib/addSongsSheetRef', 'react-native-safe-area-context', 'react-native-gesture-handler',
    'expo-status-bar', 'expo-keep-awake', '../components/PlayerAmbientBackdrop', '../components/PlayerTrackCarousel',
    '../components/PlayerEmptyState', '../components/PlayerStickyHeader', '../hooks/useStandByMode',
    '../components/StandByOverlay', 'expo-router/react-navigation', 'react-native-worklets',
    '../components/PlayerContainerTransition', '../hooks/usePlayerArtworkMeasurement']) dependencies[name] = {};
  dependencies['../components/PlayerAmbientBackdrop'] = { PlayerAmbientBackdrop: 'Backdrop' };
  const { LegacyPlayerScreenView } = load('src/features/player/screens/PlayerScreen.tsx', dependencies, {}, '\nexport { LegacyPlayerScreenView };');
  const find = (node, type) => node?.type === type ? node : node?.children?.map(child => find(child, type)).find(Boolean);
  const props = { interactionReady: true, viewport: { width: 390, height: 844 }, scrollY: { set() {} }, artworkObscured: { set() {} } };
  const moving = LegacyPlayerScreenView({ ...props, interactionReady: false });
  assert.ok(find(moving, 'Controls'), 'primary controls render during the opening zoom');
  assert.equal(find(moving, 'Details'), undefined);
  assert.equal(find(moving, 'Backdrop').props.shouldRender, false, 'a cached video decoder stays off the zoom path');
  const opening = LegacyPlayerScreenView(props);
  assert.ok(find(opening, 'Controls'));
  assert.ok(find(opening, 'Details'), 'lyrics and discovery container exist from the initial render');
  const entrance = find(opening, 'Animated.View').props.style;
  assert.equal(entrance.transform[0].translateY, 44);
  assert.equal(entrance.opacity, undefined);
  const opened = LegacyPlayerScreenView(props);
  assert.ok(find(opened, 'Details'));
  const scroll = find(opening, 'Scroll').props.onScroll;
  for (const y of [0, 49, 51, 49, 51, 70, 79]) scroll({ nativeEvent: { contentOffset: { y } } });
  assert.equal(stateUpdates, 0, 'small scroll jitter does not flip the header');
  for (const y of [80, 90, 79, 70, 51, 49, 41]) scroll({ nativeEvent: { contentOffset: { y } } });
  assert.equal(stateUpdates, 1, 'sticky header stays active until scrolling back past the exit threshold');
  for (const y of [40, 39, 0]) scroll({ nativeEvent: { contentOffset: { y } } });
  assert.equal(stateUpdates, 2, 'scroll frames do not repeatedly schedule player rerenders');
});

test('inline lyrics start in a visible loading state without a mount fade', () => {
  const react = {
    memo: fn => fn, useMemo: fn => fn(), useEffect() {},
    useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
    createElement: (type, props, ...children) => ({ type, props, children }),
  };
  const { useSongLyrics } = load('src/components/yumaLyrics/useSongLyrics.ts', {
    react, '@/services/lyricsService': {},
  });
  const { KaraokeLyricsView } = load('src/components/KaraokeLyricsView.tsx', {
    react,
    'react-native': { View: 'View', Pressable: 'Pressable', Text: 'Text', ActivityIndicator: 'Loading' },
    '@expo/vector-icons': { Ionicons: 'Ionicons', MaterialIcons: 'MaterialIcons' },
    './karaokeLyricsUtils': { getSpotifyLyricsBg: () => '#101010' },
    './styles/karaokeLyricsStyles': { styles: {} },
    './FullscreenKaraokeModal': {},
    './yumaLyrics/YumaKaraokeView': {},
    './yumaLyrics/lyricsDocument': {},
    './yumaLyrics/useSongLyrics': { useSongLyrics },
  }, { React: react });
  const tree = KaraokeLyricsView({ song: { id: 'track', title: 'Track' }, currentPositionSeconds: 0 });
  assert.equal(tree.props.style[1].backgroundColor, '#101010');
  assert.equal(tree.type, 'View', 'card has no animated mount opacity');
  const body = tree.children[1];
  assert.equal(body.type, 'View', 'loading content uses a plain view with no opacity layer');
  assert.equal(body.children[0].type, 'Loading');
});

test('slider starts at the current position and playback updates never override a live drag', () => {
  const shared = [], effects = [], cleanups = [], uiTasks = [], animations = [], handlers = {};
  let repeats = 0, cancellations = 0;
  let sharedIndex = 0;
  const react = {
    memo: fn => fn, useCallback: fn => fn, useMemo: fn => fn(), useRef: value => ({ current: value }),
    useEffect: fn => effects.push(fn),
    createElement: (type, props, ...children) => ({ type, props, children }),
  };
  const pan = {};
  for (const name of ['enabled', 'minDistance', 'onTouchesDown', 'onBegin', 'onUpdate', 'onEnd', 'onTouchesUp', 'onFinalize']) {
    pan[name] = value => { handlers[name] = value; return pan; };
  }
  const { PlayerSlider } = load('src/components/PlayerSlider.tsx', {
    react,
    'react-native': { View: 'View', StyleSheet: { create: value => value } },
    'react-native-gesture-handler': { GestureDetector: 'GestureDetector', Gesture: { Pan: () => pan } },
    'react-native-reanimated': {
      __esModule: true, default: { View: 'AnimatedView' }, Easing: { linear: 'linear' },
      useSharedValue: value => shared[sharedIndex++] ??= { value }, useAnimatedStyle: fn => fn(),
      withTiming: (value, config) => { animations.push({ value, config }); return value; },
      withRepeat: value => { repeats++; return value; }, cancelAnimation() { cancellations++; },
    },
    'react-native-worklets': { scheduleOnUI: (fn, ...args) => uiTasks.push(() => fn(...args)), scheduleOnRN() {} },
    '@/lib/sliderUtils': load('src/lib/sliderUtils.ts'),
  });
  const render = (value, extra = {}) => { sharedIndex = 0; return PlayerSlider({ value, minimumValue: 0, maximumValue: 1, ...extra }); };
  const flush = () => { effects.splice(0).forEach(fn => { const cleanup = fn(); if (cleanup) cleanups.push(cleanup); }); uiTasks.splice(0).forEach(fn => fn()); };
  render(0.63);
  assert.equal(shared[1].value, 0.63, 'opening must not flash an empty bar');
  flush();
  render(0.631234); flush();
  assert.equal(shared[1].value, 0.631234, 'native progress retains full precision');
  assert.equal(animations.at(-1).config.duration, 500);
  assert.equal(animations.at(-1).config.easing, 'linear');
  shared[0].value = 100;
  handlers.onTouchesDown({ allTouches: [{ x: 80 }] });
  animations.length = 0;
  render(0.64); flush();
  assert.equal(animations.some(animation => animation.value === 0.64), false, 'UI-thread drag ownership works even before JS receives sliding-start');
  assert.equal(shared[1].value, 0.8);
  handlers.onUpdate({ x: 85 });
  assert.equal(shared[1].value, 0.85, 'scrubbing follows the finger immediately');
  render(0.64, { bufferedValue: 0.91, isBuffering: true }); flush();
  assert.equal(shared[2].value, 0.91, 'loaded audio has its own layer without changing played position');
  assert.equal(shared[1].value, 0.85);
  assert.equal(repeats, 1);
  cleanups.forEach(fn => fn());
  assert.ok(cancellations > 0, 'loading animations release their loop on unmount');
  render(0.64, { bufferedValue: 0.91, isBuffering: false }); flush();
  assert.equal(shared[3].value, 1, 'normal playback restores a steady bar');
  assert.equal(repeats, 1, 'ready playback never starts a loading loop');
});

test('playing equalizer bars stop their repeat loops when the app backgrounds', () => {
  let foreground = true; let repeats = 0; let cancelled = 0; const cleanup = [];
  const react = {
    memo: fn => fn,
    useEffect: fn => { const stop = fn(); if (stop) cleanup.push(stop); },
    createElement: (type, props, ...children) => typeof type === 'function' ? type(props) : { type, props, children },
  };
  const animation = {
    View: 'AnimatedView', useSharedValue: value => ({ value }), useAnimatedStyle: fn => fn(),
    cancelAnimation: () => cancelled++, withRepeat: () => { repeats++; return 1; },
    withSequence: () => 1, withTiming: value => value,
    Easing: { out: fn => fn, inOut: fn => fn, quad: () => {}, sin: () => {} },
  };
  const { default: Bars } = load('src/components/EqualizerBars.tsx', {
    react, 'react-native': { StyleSheet: { create: styles => styles } },
    'react-native-reanimated': animation, '@/constants/colors': { primary: 'accent' },
    '@/lib/appActivity': { useAppIsActive: () => foreground },
  });
  Bars({ isPlaying: true }); assert.equal(repeats, 3);
  cleanup.splice(0).forEach(fn => fn()); foreground = false;
  Bars({ isPlaying: true }); assert.equal(repeats, 3); assert.ok(cancelled >= 6);
});

test('player header opens StandBy from the button immediately left of song options', () => {
  const react = { memo: fn => fn, useMemo: fn => fn(), createElement: (type, props, ...children) => ({ type, props, children }) };
  const { PlayerStickyHeader } = load('src/features/player/components/PlayerStickyHeader.tsx', {
    react,
    'react-native-reanimated': { __esModule: true, default: { View: 'AnimatedView' }, Extrapolation: { CLAMP: 0 }, interpolate: () => 1, useAnimatedStyle: fn => fn() },
    'react-native': { View: 'View', Pressable: 'Pressable', Text: 'Text', StyleSheet: { create: styles => styles, absoluteFillObject: {}, hairlineWidth: 1 } },
    '@/lib/colorExtractor': { getSolidHeaderColor: () => '#000' },
    '@/services/audio/playbackProgressStore': { usePlaybackProgressStore: () => ({ positionMillis: 0, duration: 0 }) },
    '@expo/vector-icons': { Ionicons: 'Icon' },
    '@/utils/stringUtils': { unescapeHtml: value => value },
    'react-native-gesture-handler': { Pressable: 'Pressable' },
  });
  for (const isScrolled of [false, true]) {
    let opened = 0;
    const tree = PlayerStickyHeader({ topInset: 0, topBarHeight: 54, scrollY: { value: 0 }, isScrolled, isPlaying: false, onEnterStandBy: () => opened++ });
    const nodes = [];
    const visit = node => { if (node && typeof node === 'object') { nodes.push(node); node.children?.forEach(visit); } };
    visit(tree);
    const entry = nodes.find(node => node.props?.accessibilityLabel === 'Open StandBy');
    const options = nodes.find(node => node.props?.accessibilityLabel === 'Open song options');
    assert.ok(nodes.indexOf(entry) < nodes.indexOf(options));
    entry.props.onPress();
    assert.equal(opened, 1);
  }
});

test('background progress keeps audio state current without notifying UI subscribers', () => {
  let foreground = true; let cleanup = () => {}; let notifications = 0;
  const store = load('src/services/audio/playbackProgressStore.ts', {
    '@/lib/appActivity': { useAppIsActive: () => foreground },
    react: { useSyncExternalStore: (subscribe, get) => {
      cleanup(); cleanup = subscribe(() => notifications++); return get();
    } },
  });
  store.usePlaybackProgressStore();
  store.updatePlaybackProgress({ positionMillis: 1000 }); assert.equal(notifications, 1);
  foreground = false; store.usePlaybackProgressStore();
  store.updatePlaybackProgress({ positionMillis: 2000 }); assert.equal(notifications, 1);
  assert.equal(store.getPlaybackProgressSnapshot().positionMillis, 2000);
  foreground = true; assert.equal(store.usePlaybackProgressStore().positionMillis, 2000);
  store.updatePlaybackProgress({ positionMillis: 3000 }); assert.equal(notifications, 2); cleanup();
});

test('a 10,000-song queue retains all rows with bounded native virtualization settings and exact scroll offsets', () => {
  const queue = Array.from({ length: 10000 }, (_, index) => ({ id: String(index) }));
  const react = {
    memo: fn => fn, useEffect() {}, useLayoutEffect() {}, useCallback: fn => fn, useMemo: fn => fn(),
    useRef: value => ({ current: value }), useState: value => [value, () => {}],
    createElement: (type, props, ...children) => ({ type, props, children }),
  };
  const rowHeight = 60;
  const deps = {
    react, 'react-native': { Platform: { OS: 'ios' }, View: 'View', Text: 'Text' },
    '@expo/vector-icons': {}, '@gorhom/bottom-sheet': { BottomSheetView: 'BottomSheetView' },
    'expo-haptics': {}, 'expo-image': {}, 'react-native-draggable-flatlist': { __esModule: true, default: 'DraggableFlatList' },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
    '@/contexts/PlayerContext': { usePlayerActions: () => ({}) },
    '@/services/audio/PlaybackEngine': {
      usePlaybackQueueState: () => ({ queue, currentSong: null, queueIndex: 0 }),
    },
    './styles/queueBottomSheetStyles': { QUEUE_ROW_HEIGHT: rowHeight, s: {} },
  };
  for (const name of ['@/components/AdMobBanner', '@/constants/colors', '@/lib/haptics', '@/lib/playerUIState',
    '@/services/audio/queueDrag', '@/features/player/components/QueueSleepTimer',
    '@/features/player/components/PlayerControlComponents']) deps[name] = {};
  // Expose the real content component only inside this VM fixture.
  const { QueueContent } = load('src/components/QueueBottomSheet.tsx', deps, {}, '\nexport { QueueContent };');
  const content = QueueContent({ interactionReady: false, onClose() {}, onReady() {} });
  const findList = node => node?.type === 'DraggableFlatList' ? node : node?.children?.map(findList).find(Boolean);
  const list = findList(content);
  assert.ok(list);
  assert.equal(list.props.data.length, queue.length);
  assert.ok(list.props.initialNumToRender <= 12);
  assert.ok(list.props.maxToRenderPerBatch <= 10);
  assert.ok(list.props.windowSize <= 7);
  for (const index of [0, 1, 50, 5000, 9999]) {
    const item = list.props.data[index];
    assert.equal(item.song, queue[index]);
    assert.equal(list.props.keyExtractor(item), item.key);
    const layout = list.props.getItemLayout(list.props.data, index);
    assert.equal(layout.index, index);
    assert.equal(layout.length, rowHeight);
    assert.equal(layout.offset, index * rowHeight);
  }
});

test('small-screen controls meet 48 dp and fit 320 dp portrait layouts', () => {
  const { PLAYER_SLIDER_TOUCH_HEIGHT } = load('src/lib/sliderUtils.ts');
  assert.ok(PLAYER_SLIDER_TOUCH_HEIGHT >= 48);
  const { usePlayerLayoutMetrics } = load('src/features/player/hooks/usePlayerLayoutMetrics.ts', {
    '@/constants/platform': { IS_WEB: false }, react: { useMemo: fn => fn() },
  });
  for (const [width, height] of [[320, 568], [320, 800], [360, 640], [360, 800], [390, 844], [411, 915]]) {
    const metrics = usePlayerLayoutMetrics(width, height, { top: 24, bottom: 16 });
    assert.ok(metrics.controlButtonSize >= 48);
    assert.ok(metrics.prevNextButtonSize >= 48);
    assert.ok(metrics.songDetailActionSize >= 48);
    const controlsWidth = metrics.controlButtonSize * 2 + metrics.prevNextButtonSize * 2
      + metrics.playButtonSize + metrics.controlsRowGap * 4 + (metrics.isShortScreen ? 32 : 40);
    assert.ok(controlsWidth <= width, `${width}x${height}: controls need ${controlsWidth} dp`);
  }
});

test('paused, stopped, ended, and reset playback suspend native audio processing', async () => {
  const f = audioFixture();
  await f.StandardAudioPlayer.setQueue(tracks, 0);
  await f.StandardAudioPlayer.play();
  assert.equal(f.contextCalls.at(-1), 'resume');
  await f.StandardAudioPlayer.pause(); assert.equal(f.contextCalls.at(-1), 'suspend');
  await f.StandardAudioPlayer.play(); assert.equal(f.contextCalls.at(-1), 'resume');
  await f.StandardAudioPlayer.stop(); assert.equal(f.contextCalls.at(-1), 'suspend');
  await f.StandardAudioPlayer.play();
  await f.StandardAudioPlayer.finishQueue(); assert.equal(f.contextCalls.at(-1), 'suspend');
  await f.StandardAudioPlayer.reset(); assert.equal(f.contextCalls.at(-1), 'suspend');
});

test('late native suspension cannot silence a newer Play request', async () => {
  const f = audioFixture(); const player = f.StandardAudioPlayer;
  await player.setQueue(tracks, 0); await player.play();
  const props = f.StandardAudioRenderer().props;
  const context = props.context; let driver = 'running'; let finishSuspend;
  context.suspend = () => new Promise(resolve => { finishSuspend = () => { driver = 'suspended'; resolve(); }; });
  context.resume = async () => { driver = 'running'; };
  const pause = player.pause();
  await player.play(); props.onPlaying();
  finishSuspend(); await pause;
  assert.equal(driver, 'running');
  assert.equal((await player.getPlaybackState()).state, f.State.Playing);
});

test('late native resume after Pause is suspended again', async () => {
  const f = audioFixture(); const player = f.StandardAudioPlayer;
  await player.setQueue(tracks, 0);
  const context = f.StandardAudioRenderer().props.context;
  let driver = 'suspended'; let finishResume;
  context.resume = () => new Promise(resolve => { finishResume = () => { driver = 'running'; resolve(); }; });
  context.suspend = async () => { driver = 'suspended'; };
  const play = player.play(); await player.pause();
  finishResume(); await play;
  assert.equal(driver, 'suspended');
  assert.equal((await player.getPlaybackState()).state, f.State.Paused);
});

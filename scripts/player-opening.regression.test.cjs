const withAppearanceMocks = require("./appearance-test-mocks.cjs");
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, dependencies, globals = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, {
    module, exports: module.exports, ...globals, require: withAppearanceMocks(name => {
      if (!(name in dependencies)) throw Error(name);
      return dependencies[name];
    })
  });
  return module.exports;
}
function navigationFixture() {
  const actions = [];
  return { ...load('src/lib/playerUIState.ts', { react: {}, 'expo-router': { router: { navigate: action => actions.push(action) } } }), actions };
}
test('opening uses the existing 55px mini row and 44px artwork without changing visibility before route focus', () => {
  const f = navigationFixture();
  const bounds = { x: 0, y: 700, width: 390, height: 55 };
  f.expandPlayerFromMiniPlayerBounds(bounds, 'track', '#161616', 10);
  const origin = f.readMiniPlayerOrigin(f.actions[0].params.miniOrigin, 'track');
  assert.equal(origin.sheet.height, 55);
  assert.equal(origin.artwork.x, 10);
  assert.equal(origin.artwork.y, 5.5);
  assert.equal(origin.artwork.width, 44);
  assert.equal(f.playerUIStateStore.current, 'hidden');
  f.playerUIStateStore.expandPlayer();
  f.expandPlayerFromMiniPlayerBounds(bounds, 'track', '#161616', 10);
  f.playerUIStateStore.beginCollapse();
  f.expandPlayerFromMiniPlayerBounds(bounds, 'track', '#161616', 10);
  assert.equal(f.actions.length, 1, 'an active route cannot be opened again by a repeated tap');
  assert.equal(f.playerUIStateStore.current, 'collapsing');
  f.playerUIStateStore.collapsePlayer();
  assert.equal(f.playerUIStateStore.current, 'mini');
});
test('deep links, invalid measurements, unrelated tracks and stale bounds fall back safely', () => {
  const f = navigationFixture();
  f.expandPlayer(); f.expandPlayerFromMiniPlayerBounds(null, 'track', '#161616', 10);
  f.expandPlayerFromMiniPlayerBounds({ x: 0, y: 0, width: 0, height: 0 }, 'track', '#161616', 10);
  assert.deepEqual(f.actions, ['/player', '/player', '/player']);
  for (const input of [undefined, 'bad-json', '{}', 'null']) assert.equal(f.readMiniPlayerOrigin(input, 'track'), null);
  f.expandPlayerFromMiniPlayerBounds({ x: 0, y: 700, width: 390, height: 55 }, 'track', '#161616', 10);
  const source = JSON.parse(f.actions.at(-1).params.miniOrigin);
  assert.equal(f.readMiniPlayerOrigin(JSON.stringify(source), 'different-track'), null);
  assert.equal(f.readMiniPlayerOrigin(JSON.stringify({ ...source, capturedAt: Date.now() - 120000 }), 'track'), null);
});
const metrics = load('src/features/player/hooks/usePlayerLayoutMetrics.ts', {
  react: { useMemo: fn => fn() }, '@/constants/platform': { IS_WEB: false },
});
function frame({ reducedMotion = false, artworkUri = 'cached-mini-cover', dockMotion, deferPaint = false } = {}) {
  const effects = [], callbacks = [], configs = [], artworkAnimations = [], timers = new Map();
  const paintFrames = [];
  const states = [], refs = [], shared = [], deps = [], cleanups = [];
  let nextTimer = 0, stateIndex = 0, refIndex = 0, sharedIndex = 0, effectIndex = 0;
  let dirty = false;
  let renderCount = 0;
  const jsx = (type, props) => ({ type, props });
  const mutable = initial => ({
    value: initial,
    get() { return this.value; },
    set(value) {
      if (value?.register) value.register(this);
      else this.value = value;
    },
  });
  const { progress, dockHidden } = dockMotion ?? { progress: mutable(0), dockHidden: mutable(0) };
  const artworkVisibility = mutable(1), scrollY = mutable(0);
  const artworkObscured = mutable(false);
  const component = load('src/features/player/components/PlayerContainerTransition.tsx', {
    react: {
      useState: initial => {
        const slot = stateIndex++;
        if (!(slot in states)) states[slot] = initial;
        return [states[slot], value => {
          const next = typeof value === 'function' ? value(states[slot]) : value;
          if (!Object.is(states[slot], next)) { states[slot] = next; dirty = true; }
        }];
      },
      useMemo: fn => fn(),
      useCallback: fn => fn,
      useRef: initial => refs[refIndex++] ??= { current: initial },
      useEffect: (fn, next) => {
        const slot = effectIndex++;
        if (deps[slot] && next.every((value, i) => Object.is(value, deps[slot][i]))) return;
        deps[slot] = next;
        effects.push(() => { cleanups[slot]?.(); cleanups[slot] = fn(); });
      },
    },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', StyleSheet: { absoluteFillObject: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }, create: value => value } },
    'expo-image': { Image: 'Image' },
    'react-native-reanimated': {
      __esModule: true, default: { View: 'Animated.View' },
      Easing: { bezier: (...points) => points },
      Extrapolation: { CLAMP: 'clamp' },
      interpolate: (value, [lo, hi], [from, to]) => from + (to - from) * Math.min(1, Math.max(0, (value - lo) / (hi - lo))),
      useAnimatedStyle: fn => ({ evaluate: fn }), useReducedMotion: () => reducedMotion,
      useSharedValue: initial => shared[sharedIndex++] ??= mutable(initial), cancelAnimation: () => {},
      withTiming: (target, config, callback) => ({
        register: sharedValue => {
          const finish = finished => {
            if (finished) sharedValue.set(target);
            callback?.(finished);
          };
          if (sharedValue === progress) { configs.push(config); callbacks.push(finish); }
          else artworkAnimations.push({ config, finish });
        },
      }),
    },
    'react-native-worklets': { scheduleOnRN: fn => fn(), scheduleOnUI: fn => fn() },
    '../hooks/usePlayerLayoutMetrics': metrics,
    '../lib/playerMotion': {
      PLAYER_MORPH_MS: 480,
      playerMorphProgress: progress, playerDockArtworkHidden: dockHidden,
    },
  }, {
    setTimeout: (fn, delay) => { timers.set(++nextTimer, { fn, delay }); return nextTimer; },
    clearTimeout: id => timers.delete(id),
    requestAnimationFrame: fn => { if (deferPaint) paintFrames.push(fn); else fn(); },
  });
  let opened = 0, closed = 0;
  let props = {
    origin: {
      sheet: { x: 13, y: 700, width: 365, height: 55 },
      artwork: { x: 10, y: 5.5, width: 44, height: 44 },
      backgroundColor: '#161616', artworkUri,
    },
    viewport: { width: 390, height: 854 }, routeOffset: { x: 3, y: 24 },
    artwork: { x: 41, y: 150, width: 308, height: 308 },
    closing: false, opened: false,
    destinationArtworkReady: false, matchingTrack: true, artworkVisibility, artworkObscured, scrollY,
    onOpenComplete: () => opened++, onCloseComplete: () => closed++, children: 'Original player content',
  };
  const flatten = node => Object.assign({}, ...node.props.style.filter(Boolean).map(style => style.evaluate ? style.evaluate() : style));
  const render = (updates = {}) => {
    props = { ...props, ...updates };
    let tree;
    do {
      dirty = false;
      stateIndex = refIndex = sharedIndex = effectIndex = 0;
      renderCount++;
      tree = component.PlayerContainerTransition(props);
      effects.splice(0).forEach(fn => fn());
    } while (dirty);
    const [sheet, artwork] = tree.props.children;
    const viewport = sheet.props.children;
    const content = viewport.props.children;
    return { sheet: flatten(sheet), viewport: flatten(viewport), content, art: artwork && flatten(artwork), image: artwork?.props.children };
  };
  return {
    render, callbacks, configs, artworkAnimations, timers, progress, dockHidden, artworkVisibility, artworkObscured, scrollY,
    setFlightProgress: value => shared[2].set(value),
    paint: () => paintFrames.splice(0).forEach(fn => fn()),
    opened: () => opened, closed: () => closed,
    renders: () => renderCount,
    play: () => { render().image.props.onLoad(); return render(); },
    cleanup: () => cleanups.forEach(fn => fn?.()),
    fireTimer: delay => {
      const entry = [...timers].find(([, timer]) => timer.delay === delay);
      assert(entry, `expected a ${delay}ms timer`);
      timers.delete(entry[0]); entry[1].fn();
    },
  };
}

test('zoom uses fixed layout, exact dock coordinates and one image source throughout the flight', () => {
  const f = frame();
  const initial = f.render({ routeOffset: null });
  initial.image.props.onLoad();
  assert.equal(f.render().art.opacity, 0);
  assert.equal(f.callbacks.length, 0, 'wait for the route coordinate space');
  const start = f.render({ routeOffset: { x: 3, y: 24 } });
  assert.deepEqual({ ...Object.assign({}, ...start.art.transform) }, {
    translateX: 20, translateY: 681.5, scale: 44 / 308,
  });
  assert.equal(Object.assign({}, ...start.sheet.transform).translateY, 676);
  assert.equal(Object.assign({}, ...start.viewport.transform).translateY, -854);
  assert.equal(f.dockHidden.get(), 1);
  assert.equal(f.artworkVisibility.get(), 0);
  for (const progress of [0, 0.27, 0.51, 0.8, 1]) {
    f.progress.set(progress);
    f.setFlightProgress(progress);
    const current = f.render();
    assert.equal(current.sheet.width, undefined);
    assert.equal(current.sheet.height, undefined);
    assert.equal(current.sheet.opacity, undefined);
    assert.equal(current.viewport.opacity, undefined);
    assert.equal(current.art.width, 308);
    assert.equal(current.image.props.source.uri, 'cached-mini-cover');
    assert.equal(current.art.opacity, 1);
    const controls = current.content.props.style[1].evaluate();
    const sheetY = Object.assign({}, ...current.sheet.transform).translateY;
    const viewportY = Object.assign({}, ...current.viewport.transform).translateY;
    const controlsY = sheetY + viewportY + Object.assign({}, ...controls.transform).translateY;
    const cover = Object.assign({}, ...current.art.transform);
    assert.equal(controls.opacity, undefined);
    assert.ok(Math.abs(854 + viewportY - 854 * progress) < 0.001, 'the visible panel expands without relayout');
    assert.ok(cover.translateY + current.art.height * cover.scale < controlsY + 480);
  }
  assert.equal(Object.assign({}, ...f.render().viewport.transform).translateY + 854, 854);
  assert.equal(f.configs.length, 1);
  assert.equal(f.configs[0].duration, 480);
  assert.deepEqual(Array.from(f.configs[0].easing), [0.25, 0.1, 0.25, 1]);
});

test('flight waits for measured bounds and hands off in place when the carousel paints', () => {
  const f = frame();
  f.render({ artwork: null }).image.props.onLoad();
  assert.equal(f.render().art.opacity, 0);
  assert.equal(f.callbacks.length, 1, 'measuring artwork never blocks the container');
  assert.equal(f.render().content.props.children, 'Original player content');
  assert.equal(f.artworkVisibility.get(), 0);
  const measured = { x: 40.75, y: 146.5, width: 308.5, height: 308.5 };
  f.progress.set(0.12);
  const early = f.render({ artwork: measured });
  assert.equal(Object.assign({}, ...early.art.transform).translateY, 681.5, 'the cover starts at the dock when it joins');
  f.callbacks[0](true);
  f.artworkAnimations[0].finish(true);
  const landed = f.render({ opened: true });
  assert.equal(landed.content.props.children, 'Original player content');
  assert.equal(landed.art.opacity, 1);
  assert.equal(f.artworkVisibility.get(), 0);
  const transform = Object.assign({}, ...landed.art.transform);
  assert.equal(transform.translateX, 40.75);
  assert.equal(transform.translateY, 146.5);
  assert.equal(transform.scale, 308.5 / 308);
  const lateLayout = f.render({ artwork: { ...measured, y: 180 } });
  assert.equal(Object.assign({}, ...lateLayout.art.transform).translateY, 146.5);
  assert.equal(f.render({ destinationArtworkReady: true }).art.opacity, 0);
  assert.equal(f.artworkVisibility.get(), 1);
  assert.equal(f.opened(), 1);
  assert.equal(f.configs.length, 1, 'late artwork never restarts the zoom');
});

test('artwork handoff lets the carousel paint and keeps the overlay if closing starts between frames', () => {
  for (const closeDuringHandoff of [false, true]) {
    const f = frame({ deferPaint: true });
    f.play();
    f.callbacks[0](true);
    f.artworkAnimations[0].finish(true);
    assert.equal(f.render({ opened: true, destinationArtworkReady: true }).art.opacity, 1);
    assert.equal(f.artworkVisibility.get(), 1);
    f.paint();
    assert.equal(f.render().art.opacity, 1);
    if (closeDuringHandoff) f.render({ closing: true });
    f.paint();
    assert.equal(f.render().art.opacity, closeDuringHandoff ? 1 : 0);
  }
});

test('a late-decoded image still zooms after the sheet lands and stays clear of the controls', () => {
  const f = frame();
  f.render();
  f.progress.set(0.5);
  assert.equal(f.render().art.opacity, 0);
  assert.equal(f.dockHidden.get(), 0);
  assert.equal(f.artworkVisibility.get(), 0);
  f.callbacks[0](true);
  f.render({ opened: true, destinationArtworkReady: true });
  assert.equal(f.play().art.opacity, 1);
  assert.equal(f.artworkAnimations[0].config.duration, 160);
  const source = Object.assign({}, ...f.render().art.transform);
  assert.equal(source.scale, 44 / 308);
  assert.ok(source.translateY + 44 <= 458);
  f.artworkAnimations[0].finish(true);
  assert.equal(f.render().art.opacity, 0);
  assert.equal(f.artworkVisibility.get(), 1);
  assert.equal(f.opened(), 1);
});

test('an unavailable cover releases the live artwork and never starts a belated zoom', () => {
  const f = frame();
  f.render();
  f.callbacks[0](true);
  f.render({ opened: true });
  f.fireTimer(1200);
  assert.equal(f.render().art.opacity, 0);
  assert.equal(f.artworkVisibility.get(), 1);
  f.play();
  assert.equal(f.artworkAnimations.length, 0);
});

test('reverse zoom restores the real dock and only flies visible artwork', () => {
  for (const [offset, video] of [[0, false], [80, false], [0, true]]) {
    const f = frame();
    f.play();
    f.callbacks[0](true);
    f.artworkAnimations[0].finish(true);
    f.render({ opened: true, destinationArtworkReady: true });
    f.scrollY.set(offset);
    f.artworkObscured.set(video);
    const closing = f.render({ closing: true });
    assert.equal(closing.art.opacity, offset === 0 && !video ? 1 : 0);
    assert.equal(f.configs[1].duration, f.configs[0].duration);
    assert.deepEqual(f.configs[1].easing, f.configs[0].easing);
    f.progress.set(0.25);
    assert.equal(Object.assign({}, ...f.render().viewport.transform).translateY, -640.5,
      'the reverse uses the same geometry as opening');
    f.callbacks[1](true);
    assert.equal(f.closed(), 1);
    assert.equal(f.dockHidden.get(), 0);
    assert.equal(f.render().art.opacity, 0);
  }
});

test('closing during an image handoff keeps the visible cover through the reverse zoom', () => {
  const f = frame();
  f.play();
  f.callbacks[0](true);
  f.render({ opened: true });
  const closing = f.render({ closing: true });
  assert.equal(closing.art.opacity, 1);
  assert.equal(f.artworkVisibility.get(), 0);
  f.progress.set(0.5);
  assert.equal(f.render().art.opacity, 1);
  f.callbacks[1](true);
  assert.equal(f.dockHidden.get(), 0);
});

test('a late dock measurement and image decode still enable a measured reverse zoom', () => {
  const f = frame();
  f.render({ routeOffset: null, artwork: null });
  const beforeGrace = f.renders();
  f.fireTimer(34);
  f.render();
  assert.equal(f.renders() - beforeGrace, 1, 'grace expiry commits the opening dock without an intermediate render');
  f.callbacks[0](true);
  f.play();
  const bounds = { x: 41, y: 150, width: 308, height: 308 };
  f.render({ opened: true, artwork: bounds, routeOffset: { x: 3, y: 24 } });
  f.artworkAnimations[0].finish(true);
  f.render({ destinationArtworkReady: true });
  const closing = f.render({ closing: true });
  assert.equal(closing.art.opacity, 1);
  assert.equal(Object.assign({}, ...closing.art.transform).translateY, bounds.y);
  f.progress.set(0.5);
  f.setFlightProgress(0.5);
  const halfway = Object.assign({}, ...f.render().art.transform);
  assert.equal(halfway.translateY, (681.5 + bounds.y) / 2);
  assert.equal(f.closed(), 0);
  f.callbacks[1](true);
  assert.equal(f.closed(), 1);
});

test('rapid open, reverse, and reopen share a clean dock across repeated cycles', () => {
  const { progress, dockHidden } = frame();
  for (const interruption of [0.08, 0.45, 0.95]) {
    const f = frame({ dockMotion: { progress, dockHidden } });
    const start = f.play();
    assert.equal(start.art.opacity, 1);
    assert.equal(progress.get(), 0);
    progress.set(interruption);
    f.render({ closing: true });
    assert.equal(progress.get(), interruption);
    f.callbacks[0](false);
    assert.equal(f.opened(), 0);
    f.callbacks[1](true);
    assert.equal(f.closed(), 1);
    assert.equal(progress.get(), 0);
    assert.equal(dockHidden.get(), 0);
    f.cleanup();
    assert.equal(f.timers.size, 0);
  }
});

test('an interrupted open cannot complete after closing and watchdogs release the dock', () => {
  const f = frame();
  f.play();
  f.progress.set(0.5);
  f.render({ closing: true });
  f.callbacks[0](false);
  f.callbacks[0](true);
  assert.equal(f.opened(), 0);
  f.fireTimer(1280);
  assert.equal(f.closed(), 0, 'a missed callback cannot jump to the dock');
  assert.equal(f.configs.length, 3, 'the remaining motion is retried');
  f.callbacks.at(-1)(true);
  assert.equal(f.closed(), 1);
  assert.equal(f.dockHidden.get(), 0);
  f.callbacks[1](true);
  assert.equal(f.closed(), 1);
  f.cleanup();
  assert.equal(f.timers.size, 0);
});

test('a missed callback after the dock is reached finishes without replaying the transition', () => {
  const f = frame();
  f.play();
  f.callbacks[0](true);
  f.render({ opened: true, destinationArtworkReady: true });
  f.render({ closing: true });
  f.progress.set(0);
  f.fireTimer(1280);
  assert.equal(f.closed(), 1);
  assert.equal(f.dockHidden.get(), 0);
  assert.equal(f.configs.length, 2);
});

test('reduced motion and deep links skip artwork preparation and preserve the slide path', () => {
  for (const [options, props, duration] of [
    [{ reducedMotion: true }, {}, 0],
    [{}, { origin: null }, 480],
  ]) {
    const f = frame(options);
    const opened = f.render({ ...props, opened: true });
    assert.equal(opened.image, undefined);
    assert.equal(opened.sheet.opacity, undefined);
    assert.equal(Object.assign({}, ...opened.sheet.transform).translateY, 854);
    assert.equal(f.configs[0].duration, duration);
    f.callbacks[0](true);
    assert.equal(f.opened(), 1);
    f.cleanup();
    assert.equal(f.timers.size, 0);
  }
});

test('artwork coordinates use the visible scrolled card, independent of queue index and sheet translation', () => {
  const { getRelativeArtworkRect } = load('src/features/player/hooks/usePlayerArtworkMeasurement.ts', {
    react: {}, 'react-native': {}, 'react-native-reanimated': {}, 'react-native-worklets': {}, './usePlayerLayoutMetrics': metrics,
    '@/constants/platform': { IS_WEB: false },
  });
  for (const offsetY of [0, 600]) {
    for (const queueIndex of [0, 1, 8, 24]) {
      const container = { pageX: 10, pageY: 24 + offsetY, width: 390, height: 844 };
      // Local x is in FlatList content coordinates, before its scroll offset.
      const card = { x: 41 + queueIndex * 324, y: 0, pageX: 51, pageY: 204 + offsetY, width: 308, height: 308 };
      const rect = getRelativeArtworkRect(card, container, 308, 2);
      assert.deepEqual(JSON.parse(JSON.stringify(rect)), { x: 41, y: 180, width: 308, height: 308 });
    }
  }
  const container = { pageX: 0, pageY: 24, width: 390, height: 844 };
  const card = { pageX: 41, pageY: 204, width: 308, height: 308 };
  assert.equal(getRelativeArtworkRect({ ...card, pageX: 365 }, container, 308, 2), null, 'wait for initialScrollIndex');
  assert.equal(getRelativeArtworkRect({ ...card, width: 231, height: 231 }, container, 308, 2), null, 'ignore carousel scaling during alignment');
  assert.equal(getRelativeArtworkRect({ ...card, pageY: NaN }, container, 308, 2), null);
  assert.equal(getRelativeArtworkRect({ ...card, pageY: 650 }, container, 308, 2), null, 'reject a card clipped by the viewport');
  assert.equal(getRelativeArtworkRect({ ...card, pageY: 12 }, container, 308, 2), null, 'reject a card above the viewport');
});
function measurementFixture(web) {
  const refs = [], effects = [], frames = new Map(), commits = [], containerCallbacks = [], artCallbacks = [];
  let nextFrame = 0, value = null;
  const hook = load('src/features/player/hooks/usePlayerArtworkMeasurement.ts', {
    react: {
      useCallback: fn => fn, useRef: initial => ({ current: initial }),
      useState: initial => [initial, update => { value = typeof update === 'function' ? update(value) : update; }],
      useEffect: fn => effects.push(fn)
    },
    'react-native': { PixelRatio: { get: () => 2 } },
    'react-native-reanimated': {
      useAnimatedRef: () => { const ref = { current: null }; refs.push(ref); return ref; },
      measure: ref => ref.current.bounds
    },
    'react-native-worklets': { scheduleOnUI: fn => fn(), scheduleOnRN: (fn, ...args) => commits.push(() => fn(...args)) },
    './usePlayerLayoutMetrics': metrics, '@/constants/platform': { IS_WEB: web },
  }, { requestAnimationFrame: fn => { frames.set(++nextFrame, fn); return nextFrame; }, cancelAnimationFrame: id => frames.delete(id) });
  const result = hook.usePlayerArtworkMeasurement({ width: 390, height: 854 });
  const size = metrics.getPlayerArtworkSize(390, 854);
  refs[0].current = { bounds: { pageX: 0, pageY: 24, width: 390, height: 854 }, measureInWindow: fn => containerCallbacks.push(fn) };
  refs[1].current = { bounds: { pageX: (390 - size) / 2, pageY: 124, width: size, height: size }, measureInWindow: fn => artCallbacks.push(fn) };
  const cleanups = effects.map(fn => fn());
  const flushFrames = () => { const pending = [...frames.values()]; frames.clear(); pending.forEach(fn => fn()); };
  const respondWeb = (y) => {
    containerCallbacks.shift()(0, 24, 390, 854);
    artCallbacks.shift()((390 - size) / 2, 24 + y, size, size);
  };
  return {
    ...result, refs, frames, flushFrames, commits, respondWeb, value: () => value?.rect ?? null,
    cleanup: () => cleanups.forEach(fn => fn?.())
  };
}

test('measurement requests coalesce and reject stale results from the UI runtime', () => {
  const f = measurementFixture(false);
  f.measureArtwork(); f.measureArtwork();
  assert.equal(f.frames.size, 1);
  f.flushFrames();
  assert.equal(f.commits.length, 1);
  f.measureArtwork(); f.flushFrames();
  f.commits.shift()();
  assert.equal(f.value(), null, 'older UI result cannot override a newer request');
  f.commits.shift()();
  assert.equal(f.value().y, 100);
  const previous = f.value();
  f.measureArtwork(); f.flushFrames(); f.commits.shift()();
  assert.equal(f.value(), previous, 'identical pixel-aligned bounds do not cause another render');
  f.measureArtwork(); f.flushFrames(); f.cleanup(); f.commits.shift()();
  assert.equal(f.value(), previous, 'unmounted hook ignores queued results');
});

test('delayed browser measurements cannot overwrite a more recent layout or survive unmount', () => {
  const f = measurementFixture(true);
  f.flushFrames();
  f.measureArtwork(); f.flushFrames();
  f.respondWeb(120);
  assert.equal(f.value(), null);
  f.respondWeb(100);
  assert.equal(f.value().y, 100);
  const previous = f.value();
  f.measureArtwork(); f.flushFrames(); f.cleanup(); f.respondWeb(140);
  assert.equal(f.value(), previous);
  assert.equal(f.frames.size, 0);
});

test('a mounting or off-center card is retried until its real bounds are available', () => {
  const f = measurementFixture(false);
  const target = f.refs[1].current;
  f.refs[1].current = null;
  f.flushFrames();
  assert.equal(f.frames.size, 1, 'retry after the native card attaches');
  f.refs[1].current = target;
  const centeredX = target.bounds.pageX;
  target.bounds.pageX += 2;
  f.flushFrames(); f.commits.shift()();
  assert.equal(f.value(), null, 'a near-center intermediate position is not a final target');
  assert.equal(f.frames.size, 1);
  target.bounds.pageX = centeredX;
  f.flushFrames(); f.commits.shift()();
  assert.equal(f.value().y, 100);
  assert.equal(f.frames.size, 0);
});

test('measurement retry is bounded and stops when superseded or unmounted', () => {
  const f = measurementFixture(false);
  f.refs[1].current = null;
  for (let i = 0; i < 12; i++) f.flushFrames();
  assert.equal(f.frames.size, 0);
  f.measureArtwork(); f.flushFrames();
  assert.equal(f.frames.size, 1);
  f.cleanup();
  assert.equal(f.frames.size, 0);
});

test('artwork measurement attaches outside the animated scale/parallax layer', () => {
  const jsx = (type, props) => ({ type, props });
  const interpolated = { interpolate: () => interpolated };
  const { PlayerTrackCarousel } = load('src/features/player/components/PlayerTrackCarousel.tsx', {
    react: { memo: fn => fn, useCallback: fn => fn, useEffect() { }, useState: fn => [fn()] },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View' },
    'react-native-gesture-handler': { FlatList: 'List', Pressable: 'Pressable' },
    'react-native-reanimated': { __esModule: true, default: { View: 'ReanimatedView' }, useAnimatedStyle: fn => fn() },
    '@/lib/nativeAnimated': { Value: function () { }, createAnimatedComponent: value => value, add: () => interpolated, multiply: () => interpolated },
    '@expo/vector-icons/Ionicons': { __esModule: true, default: 'Icon' },
    '@/constants/colors': { __esModule: true, default: {} },
    '../styles/playerScreenStyles': { styles: {} },
    './PlayerArtworkViews': { StableArtworkImage: 'Image' },
  });
  const ref = { current: null }, onLayout = () => { };
  const item = { song: { id: 'track', coverUrl: 'cover' }, artworkKey: 'track' };
  const tree = PlayerTrackCarousel({
    artworkQueue: [item], artworkSize: 308, activeQueueIndex: 0,
    scrollX: interpolated, pageSnapInterval: 324, transitionArtworkRef: ref, onArtworkLayout: onLayout
  });
  const card = tree.props.children.props.renderItem({ item, index: 0 });
  assert.equal(card.type, 'Pressable');
  assert.equal(card.props.ref, ref);
  assert.equal(card.props.onLayout, onLayout);
  assert.equal(card.props.style[1].width, 308);
  assert.equal(card.props.children.props.children.props.artworkRef, undefined,
    'measurement does not inherit the carousel scale or translateX');
});

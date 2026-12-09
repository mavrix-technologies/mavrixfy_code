const withAppearanceMocks = require("./appearance-test-mocks.cjs");
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const react = { memo: fn => fn, useState: value => [typeof value === 'function' ? value() : value, () => {}],
  createElement: (type, props, ...children) => ({ type, props: { ...props, children } }) };
const native = { View: 'View', Text: 'Text', Pressable: 'Pressable', ScrollView: 'ScrollView',
  StyleSheet: { create: value => value, absoluteFillObject: {} }, Platform: { OS: 'ios', Version: '18' } };
function load(file, deps) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React, esModuleInterop: true,
  } }).outputText, { React: react, module, exports: module.exports, require: withAppearanceMocks(function resolveTestDependency(name) {
    if (name === "@/constants/colors") return require("../src/constants/colors.ts");
    if (name === "@/lib/colorMath") return require("../src/lib/colorMath.ts"); if (name.startsWith("@expo/vector-icons/")) return { __esModule: true, default: resolveTestDependency("@expo/vector-icons")[name.split("/").pop()] };

    if (!(name in deps)) throw Error(`Missing dependency ${name}`); return deps[name];

}) });
  return module.exports;
}
function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  return tree && typeof tree === 'object' ? [tree, ...nodes(tree.props?.children)] : [];
}
const infoControl = tree => nodes(tree).find(node => node.type === 'Pressable');

test('playback status distinguishes buffering, reconnecting and verification failures', () => {
  const { playbackStatusLabel: label } = load('src/services/audio/playbackStatusLabel.ts', {});
  assert.equal(label({}), null);
  assert.equal(label({ isLoading: true }), 'Loading…');
  assert.equal(label({ isBuffering: true }), 'Buffering…');
  assert.equal(label({ isBuffering: true, isReconnecting: true }), 'Reconnecting…');
  assert.match(label({ error: 'LOGIN_REQUIRED', isReconnecting: true }), /Verification required/);
  assert.match(label({ error: 'Network failure' }), /tap Play to retry/);
});

test('admin quality UI reports source bitrate without inventing an unknown bitrate', () => {
  let status = null;
  const quality = { requested: 'high', actualBitrate: 128, qualityLabel: '128kbps', codec: 'aac' };
  const { PlaybackInfo } = load('src/features/player/components/PlaybackInfo.tsx', {
    './AudioDiagnosticsPanel': { AudioDiagnosticsPanel: 'AudioDiagnosticsPanel' },
    react, 'react-native': native, '@/contexts/PlayerContextDefs': { usePlayerActions: () => ({ playbackQuality: quality }) },
    '@/contexts/AuthContext': { useAuth: () => ({ user: { isAdmin: true } }) },
    '@/lib/providerFilter': { getSongProvider: () => 'youtube' },
    '@/services/audio/PlaybackEngine': { usePlaybackEngineSelector: () => status },
    '@/services/audio/playbackStatusLabel': load('src/services/audio/playbackStatusLabel.ts', {}),
  });
  const text = () => nodes(PlaybackInfo({})).filter(node => node.type === 'Text').map(node => node.props.children[0]);
  assert.deepEqual(text(), ['YouTube Music · High requested · AAC · 128 kbps']);
  status = 'Loading…'; assert.deepEqual(text(), ['YouTube Music · Loading…']);
  assert.match(infoControl(PlaybackInfo({})).props.accessibilityLabel, /High requested · bitrate unavailable/);
  status = null; quality.actualBitrate = 0; quality.codec = undefined;
  assert.deepEqual(text(), ['YouTube Music · High requested · bitrate unavailable']);
  quality.qualityLabel = 'Offline'; quality.actualBitrate = 192;
  assert.deepEqual(text(), ['YouTube Music · Offline · 192 kbps']);
  quality.codec = 'opus'; status = 'Buffering…';
  assert.match(infoControl(PlaybackInfo({})).props.accessibilityLabel, /Offline · OPUS · 192 kbps/);
});

test('public playback keeps source details out of the default label and opens diagnostics on request', () => {
  let user = null;
  let detailsOpen = false;
  const engine = { currentSong: { source: 'youtube' }, isLoading: false, isBuffering: false, isReconnecting: false, error: null };
  const { PlaybackInfo } = load('src/features/player/components/PlaybackInfo.tsx', {
    './AudioDiagnosticsPanel': { AudioDiagnosticsPanel: 'AudioDiagnosticsPanel' },
    react: { ...react, useState: () => [detailsOpen, value => { detailsOpen = value; }] }, 'react-native': native,
    '@/contexts/AuthContext': { useAuth: () => ({ user }) },
    '@/contexts/PlayerContextDefs': { usePlayerActions: () => ({ playbackQuality: {
      requested: 'high', actualBitrate: 320, codec: 'aac', qualityLabel: '320kbps',
    } }) },
    '@/lib/providerFilter': { getSongProvider: song => song.source },
    '@/services/audio/PlaybackEngine': { usePlaybackEngineSelector: selector => selector(engine) },
    '@/services/audio/playbackStatusLabel': load('src/services/audio/playbackStatusLabel.ts', {}),
  });
  for (const account of [null, { isAdmin: false }, { isAdmin: 'true' }]) {
    user = account;
    for (const source of ['youtube', 'spotify', 'jiosaavn']) {
      engine.currentSong.source = source;
      const idle = PlaybackInfo({});
      assert.equal(infoControl(idle).props.accessibilityLabel, 'Mavrixfy Music. Open audio details');
      assert.doesNotMatch(JSON.stringify(idle), /YouTube|Spotify|JioSaavn|requested|kbps|AAC/i);
      engine.isLoading = true;
      const loading = PlaybackInfo({});
      assert.equal(infoControl(loading).props.accessibilityLabel, 'Loading…. Open audio details');
      assert.doesNotMatch(JSON.stringify(loading), /YouTube|Spotify|JioSaavn|requested|kbps|AAC/i);
      engine.isLoading = false;
    }
  }
  user = { isAdmin: true };
  assert.match(infoControl(PlaybackInfo({})).props.accessibilityLabel, /High requested · AAC · 320 kbps/);
  user = null;
  assert.equal(infoControl(PlaybackInfo({})).props.accessibilityLabel, 'Mavrixfy Music. Open audio details');
  assert.equal(nodes(PlaybackInfo({})).some(node => node.type === 'AudioDiagnosticsPanel'), false);
  infoControl(PlaybackInfo({})).props.onPress();
  const panel = nodes(PlaybackInfo({})).find(node => node.type === 'AudioDiagnosticsPanel');
  assert.ok(panel, 'guests can intentionally inspect their active audio');
  panel.props.onClose();
  assert.equal(nodes(PlaybackInfo({})).some(node => node.type === 'AudioDiagnosticsPanel'), false);
});

test('iOS Expo output picker remains available without the custom playback module', () => {
  for (const expoGo of [true, false]) {
    let nativeLookups = 0, touched = 0;
    const { AudioOutputPicker } = load('src/features/player/components/AudioOutputPicker.tsx', {
      react, 'react-native': native, expo: { isRunningInExpoGo: () => expoGo },
      'expo-video': { VideoAirPlayButton: 'ExpoAirPlay' },
      'expo-modules-core': { requireOptionalNativeModule: () => { nativeLookups++; return null; } },
      '@expo/vector-icons': {}, '@/utils/globalToast': {},
    });
    const tree = AudioOutputPicker({ label: true, onTouchActivity: () => touched++ });
    const button = nodes(tree).find(node => node.type === 'ExpoAirPlay');
    assert.ok(button); assert.equal(button.props.prioritizeVideoDevices, false);
    button.props.onBeginPresentingRoutes(); assert.equal(touched, 1);
    assert.equal(nativeLookups, 0);
  }
});

test('Android uses the system output switcher on API 34 and Bluetooth settings on older versions', async () => {
  for (const version of [34, 30]) {
    const calls = [];
    const { AudioOutputPicker } = load('src/features/player/components/AudioOutputPicker.tsx', {
      react, 'expo-video': { VideoAirPlayButton: 'ExpoAirPlay' }, 'react-native': { ...native, Platform: { OS: 'android', Version: version },
        Linking: { sendIntent: async action => calls.push(action) } },
      expo: { isRunningInExpoGo: () => false },
      'expo-modules-core': { requireOptionalNativeModule: () => ({ showAudioOutputPicker: async () => { calls.push('system'); return true; } }) },
      '@expo/vector-icons': { MaterialCommunityIcons: 'Icon' }, '@/utils/globalToast': { showGlobalToast: () => {} },
    });
    const button = nodes(AudioOutputPicker({})).find(node => node.type === 'Pressable');
    assert.match(button.props.accessibilityLabel, version === 34 ? /audio output/ : /Bluetooth/);
    button.props.onPress(); await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(calls, [version === 34 ? 'system' : 'android.settings.BLUETOOTH_SETTINGS']);
  }
});

test('embedded StandBy timer uses the shared timer and returns after setting or cancelling it', () => {
  const calls = [];
  const Picker = 'Picker';
  const { default: Timer } = load('src/features/player/components/QueueSleepTimer.tsx', {
    react, 'react-native': native, '@expo/vector-icons': { Ionicons: 'Icon' },
    '@react-native-picker/picker': { Picker }, 'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
    '@/constants/colors': { primary: '#0f0' }, '@/contexts/PlayerContext': { usePlayerActions: () => ({
      sleepTimer: { label: '30 min', endsAt: null, mode: 'end-of-stack' },
      setSleepTimer: value => calls.push(value), clearSleepTimer: () => calls.push('clear'),
    }) },
    '@/services/audio/sleepTimerDuration': { MAX_SLEEP_TIMER_MINUTES: 1439, isValidSleepTimerDuration: () => true,
      formatSleepTimerDuration: value => `${value} min` },
  });
  const tree = Timer({ embedded: true, onBack: () => calls.push('back') });
  assert.equal(nodes(tree).some(node => node.props.accessibilityLabel === 'Back to queue'), false);
  nodes(tree).find(node => node.type === 'Pressable' && nodes(node).some(child => child.props.children?.[0] === 'End of queue')).props.onPress();
  nodes(tree).find(node => node.props.accessibilityLabel === 'Turn off sleep timer').props.onPress();
  assert.deepEqual(calls, ['end-of-stack', 'back', 'clear', 'back']);
});

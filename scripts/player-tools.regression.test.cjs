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
function load(file, deps, globals = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React, esModuleInterop: true,
  } }).outputText, { React: react, module, exports: module.exports, ...globals, require: withAppearanceMocks(function resolveTestDependency(name) {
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

function playbackInfoFixture({ quality, engine, sample, isAdmin = true, isDev = false }) {
  const enabledCalls = [];
  const { PlaybackInfo } = load('src/features/player/components/PlaybackInfo.tsx', {
    '../hooks/useActiveAudioRendition': {
      useActiveAudioRendition: (enabled) => {
        enabledCalls.push(enabled);
        return sample.current;
      },
    },
    react, 'react-native': native,
    '@/contexts/AuthContext': { useAuth: () => ({ user: isAdmin ? { isAdmin: true } : { isAdmin: false } }) },
    '@/contexts/PlayerContextDefs': { usePlayerActions: () => ({ playbackQuality: quality }) },
    '@/services/audio/PlaybackEngine': { usePlaybackEngineSelector: selector => selector(engine) },
    '@/services/audio/playbackStatusLabel': load('src/services/audio/playbackStatusLabel.ts', {}),
    '@/services/audio/audioDiagnostics': require('../src/services/audio/audioDiagnostics.ts'),
  }, { __DEV__: isDev });
  return {
    PlaybackInfo,
    enabledCalls,
    label: () => nodes(PlaybackInfo({})).find(node => node.type === 'Text')?.props?.children?.[0] ?? null,
  };
}

test('Player hides playback format text from public users while keeping status labels and dev/admin visibility', () => {
  const url = 'https://aac.saavncdn.com/audio.m4a?signature=private';
  const engine = { currentSong: { id: 'track', source: 'youtube', audioUrl: url } };
  const quality = { trackId: 'track', renditionUrl: url, requested: 'high', actualBitrate: 320, codec: 'aac' };
  const sample = { current: { trackId: 'track', url, diagnostics: { codec: 'audio/mp4a-latm', bitrate: 301500 } } };

  const publicView = playbackInfoFixture({ quality, engine, sample, isAdmin: false, isDev: false });
  assert.equal(publicView.label(), null);
  assert.equal(publicView.enabledCalls.at(-1), false);
  engine.isBuffering = true;
  assert.equal(publicView.label(), 'Buffering…');
  delete engine.isBuffering;

  const devView = playbackInfoFixture({ quality, engine, sample, isAdmin: false, isDev: true });
  assert.equal(devView.label(), 'JioSaavn · AAC · 302 kbps');
  assert.equal(devView.enabledCalls.at(-1), true);

  const adminView = playbackInfoFixture({ quality, engine, sample, isAdmin: true, isDev: false });
  assert.equal(adminView.label(), 'JioSaavn · AAC · 302 kbps');
  assert.equal(adminView.enabledCalls.at(-1), true);
});

test('Player shows the actual JioSaavn rendition in one clean line even when catalog listing came from YouTube', () => {
  const url = 'https://aac.saavncdn.com/audio.m4a?signature=private';
  const engine = { currentSong: { id: 'track', source: 'youtube', audioUrl: url } };
  const quality = { trackId: 'track', renditionUrl: url, requested: 'high', actualBitrate: 320, codec: 'aac' };
  const sample = { current: { trackId: 'track', url, diagnostics: { codec: 'audio/mp4a-latm', bitrate: 301500 } } };
  const { PlaybackInfo, label } = playbackInfoFixture({ quality, engine, sample });
  assert.equal(label(), 'JioSaavn · AAC · 302 kbps');
  assert.equal(infoControl(PlaybackInfo({})), undefined);
  engine.isBuffering = true;
  assert.equal(label(), 'Buffering…');
});

test('Player never carries 320 kbps to a different rendition of the same song', () => {
  const oldUrl = 'https://aac.saavncdn.com/old.m4a';
  const newUrl = 'https://rr1.googlevideo.com/new.webm';
  const engine = { currentSong: { id: 'track', source: 'youtube', audioUrl: oldUrl } };
  const quality = { trackId: 'track', renditionUrl: oldUrl, requested: 'high', actualBitrate: 320, codec: 'aac' };
  const sample = { current: { trackId: 'track', url: newUrl, diagnostics: { codec: 'audio/opus', bitrate: -1 } } };
  const { label } = playbackInfoFixture({ quality, engine, sample });
  assert.equal(label(), 'YouTube · OPUS');
  sample.current.diagnostics.bitrate = 130595;
  assert.equal(label(), 'YouTube · OPUS · 131 kbps');
  engine.currentSong = { id: 'new-track', source: 'youtube', audioUrl: newUrl };
  assert.equal(label(), null);
});

test('Player can use source-reported bitrate before decoder stats exist, including offline audio', () => {
  const url = 'file:///private/download.m4a';
  const quality = { trackId: 'track', renditionUrl: url, requested: 'high', actualBitrate: 192, codec: 'aac', qualityLabel: 'Offline' };
  const engine = { currentSong: { id: 'track', source: 'youtube', audioUrl: url } };
  const { label } = playbackInfoFixture({ quality, engine, sample: { current: null } });
  assert.equal(label(), 'Offline download · AAC · ≈192 kbps');
  quality.actualBitrate = 0;
  assert.equal(label(), 'Offline download · AAC');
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

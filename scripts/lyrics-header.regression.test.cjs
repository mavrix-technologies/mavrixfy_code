const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function fixture() {
  const gestures = [];
  const values = [];
  const react = { memo: fn => fn, useMemo: fn => fn(), useCallback: fn => fn,
    createElement: (type, props, ...children) => ({ type, props: { ...props, children } }) };
  const dependencies = {
    react, 'react-native': { View: 'View', Text: 'Text', Pressable: 'Pressable' },
    '@/lib/haptics': { triggerImpact() {} }, '@/constants/platform': { IS_WEB: true },
    '@expo/vector-icons/Ionicons': { __esModule: true, default: 'Icon' },
    'expo-haptics': { ImpactFeedbackStyle: { Light: 'light' } }, 'expo-image': { Image: 'Image' },
    '../styles/karaokeLyricsStyles': { styles: {} },
    'react-native-reanimated': { __esModule: true, default: { View: 'AnimatedView' },
      runOnJS: fn => fn, useAnimatedStyle: fn => fn(), withSpring: value => value,
      useSharedValue: value => { const shared = { value }; values.push(shared); return shared; } },
    'react-native-worklets': { scheduleOnRN: (fn, ...args) => fn(...args) },
    'react-native-gesture-handler': { GestureDetector: 'GestureDetector', Gesture: {
      Pan() {
        const pan = { handlers: {} };
        for (const name of ['enabled', 'activeOffsetX', 'failOffsetY', 'onUpdate', 'onEnd', 'onFinalize']) {
          pan[name] = value => { pan.handlers[name] = value; return pan; };
        }
        gestures.push(pan); return pan;
      }, Race: (...items) => items,
    } },
  };
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync('src/components/yumaLyrics/LyricsTrackHeader.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
  }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, React: react,
    require: name => { if (!(name in dependencies)) throw Error(name); return dependencies[name]; } });
  const skipped = [];
  const tree = module.exports.LyricsTrackHeader({ song: { title: 'A full song title', artist: 'Artist' },
    dismissGesture: {}, onSkip: direction => skipped.push(direction), onClose() {} });
  return { pan: gestures[0].handlers, skipped, values, tree };
}

test('lyrics header swipes move through the existing queue in the correct direction', () => {
  const { pan, skipped, values } = fixture();
  pan.onUpdate({ translationX: -60 });
  assert.equal(values[0].value, -30);
  pan.onEnd({ translationX: -60, translationY: 0, velocityX: 0 });
  pan.onFinalize();
  assert.equal(values[0].value, 0);
  pan.onEnd({ translationX: 60, translationY: 0, velocityX: 0 });
  assert.deepEqual(skipped, ['next', 'prev']);
});

test('short drags, vertical dismissals and reversed flicks do not skip a track', () => {
  const { pan, skipped } = fixture();
  pan.onEnd({ translationX: -10, translationY: 0, velocityX: -900 });
  pan.onEnd({ translationX: 70, translationY: 140, velocityX: 0 });
  pan.onEnd({ translationX: 20, translationY: 0, velocityX: -900 });
  assert.deepEqual(skipped, []);
  pan.onEnd({ translationX: -20, translationY: 0, velocityX: -900 });
  assert.deepEqual(skipped, ['next']);
});

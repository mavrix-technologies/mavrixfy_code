const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const withAppearanceMocks = require("./appearance-test-mocks.cjs");

function createHarness() {
  const jsx = (type, props) => ({ type, props });
  const shared = [];
  const refs = [];
  const effects = [];
  let sIdx = 0;
  let rIdx = 0;
  let eIdx = 0;
  const react = {
    memo: (fn) => fn,
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
    useRef: (initial) => (refs[rIdx++] ??= { current: initial }),
    useEffect: (fn, deps) => {
      const slot = eIdx++;
      if (!effects[slot] || deps.some((d, i) => !Object.is(d, effects[slot].deps[i]))) {
        effects[slot] = { deps, run: fn };
      }
    },
  };
  let routeState;
  const deps = {
    react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { StyleSheet: { create: (v) => v, absoluteFillObject: { fill: true }, hairlineWidth: 0.5 }, Text: "Text", View: "View" },
    "react-native-reanimated": {
      __esModule: true,
      default: { View: "AnimatedView" },
      useAnimatedStyle: (fn) => fn(),
      useSharedValue: (initial) => (shared[sIdx++] ??= {
        value: initial,
        get() { return this.value; },
        set(next) { this.value = next; },
      }),
      withTiming: (value) => value,
    },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 44, bottom: 0 }) },
    "expo-haptics": { ImpactFeedbackStyle: { Light: "light" } },
    "expo-router": { useRouter: () => ({ push() {} }) },
    "@/components/AppTopHeader": {
      APP_TOP_HEADER_HEIGHT: 48,
      AppTopHeaderIconButton: "IconBtn",
      AppTopHeaderProfileButton: "ProfileBtn",
    },
    "@/constants/platform": { IS_WEB: false },
    "@/lib/haptics": { triggerImpact: async () => {} },
    "./sharedTabHeaderContext": { useSharedTabHeaderState: () => routeState },
  };
  const mod = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync("src/features/navigation/SharedTabHeader.tsx", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(code, { module: mod, exports: mod.exports, require: withAppearanceMocks((name) => deps[name]) });

  return {
    shared,
    render(props, state) {
      routeState = state;
      sIdx = 0;
      rIdx = 0;
      eIdx = 0;
      const tree = mod.exports.SharedTabHeader(props);
      effects.forEach((entry) => {
        if (entry.run) {
          const fn = entry.run;
          entry.run = null;
          fn();
        }
      });
      return tree;
    },
  };
}

test("SharedTabHeader keeps initial mount crisp, preserves shared downloads slot, and hides from accessibility", () => {
  const h = createHarness();
  const initial = h.render({ activeTab: "index" }, undefined);
  assert.equal(initial.props.accessibilityElementsHidden, false);
  assert.equal(initial.props.importantForAccessibility, "auto");
  assert.equal(h.shared[2].value, 1, "title stays at full opacity on initial mount");
  assert.equal(h.shared[3].value, 1, "right slot stays at full opacity on initial mount");

  // Switching Home -> Search shares the downloads slot kind (no fade blip).
  h.shared[2].value = 1;
  h.shared[3].value = 1;
  const search = h.render({ activeTab: "search" }, { elevated: true });
  assert.equal(h.shared[2].value, 1, "title timing settles to 1");
  assert.equal(h.shared[3].value, 1, "downloads slot stays crisp");
  const elevatedLayer = search.props.children[1];
  assert.equal(elevatedLayer.props.children.props.style[0].height, 0.5, "Search elevated header shows hairline");

  // Hidden search mode blocks screen-reader focus on invisible top chrome.
  const hidden = h.render({ activeTab: "search" }, { hidden: true });
  assert.equal(hidden.props.pointerEvents, "none");
  assert.equal(hidden.props.accessibilityElementsHidden, true);
  assert.equal(hidden.props.importantForAccessibility, "no-hide-descendants");

  // Home elevated header suppresses the hairline seam above category pills.
  const homeElevated = h.render({ activeTab: "index" }, { elevated: true, showHairline: false });
  assert.equal(homeElevated.props.children[1].props.children, null);
});

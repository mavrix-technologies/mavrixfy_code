const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const test = require('node:test');
const vm = require('node:vm');

test('react-native-svg CSS middleware matches grouped shapes with the installed selector adapter', () => {
  // Run the published middleware and its real dependencies. Skip loading the
  // native renderer, which is unavailable in Node and unused by inlineStyles.
  const file = require.resolve('react-native-svg/lib/commonjs/css/css.js');
  const load = createRequire(file);
  const api = {};
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    exports: api,
    console,
    require(name) {
      if (name === 'react-native-svg') {
        return { camelCase: value => value.replace(/-([a-z])/g, (_, c) => c.toUpperCase()) };
      }
      return load(name);
    },
  }, { filename: file });

  function element(tag, props, children = []) {
    const node = { tag, props, children };
    for (const child of children) if (typeof child === 'object') child.parent = node;
    return node;
  }
  const first = element('path', { class: 'bar', id: 'a' });
  const second = element('path', { class: 'bar', id: 'b' });
  const circle = element('circle', {});
  const styles = element('style', {}, [
    '.bar { fill: red } g > path[id="a"] { stroke-width: 3 } #b { fill: blue } path + circle { opacity: 0.4 }',
  ]);
  api.inlineStyles(element('svg', {}, [styles, element('g', {}, [first, second, circle])]));
  assert.equal(first.props.style.fill, 'red');
  assert.equal(first.props.style.strokeWidth, '3');
  assert.equal(second.props.style.fill, 'blue');
  assert.equal(circle.props.style.opacity, '0.4');
});

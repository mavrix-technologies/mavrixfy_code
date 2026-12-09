const assert = require("node:assert/strict");
const test = require("node:test");
const { getAppColors, normalizeAppearancePreference, resolveColorScheme } =
  require("../src/constants/colors.ts");

test("appearance defaults to light and only System follows the device", () => {
  for (const value of [null, undefined, "unknown", "light"]) {
    assert.equal(normalizeAppearancePreference(value), "light");
  }
  assert.equal(normalizeAppearancePreference("dark"), "dark");
  assert.equal(normalizeAppearancePreference("system"), "system");
  assert.equal(resolveColorScheme("system", "dark"), "dark");
  assert.equal(resolveColorScheme("system", "light"), "light");
  assert.equal(resolveColorScheme("system", null), "light");
  assert.equal(resolveColorScheme("light", "dark"), "light");
  assert.equal(resolveColorScheme("dark", "light"), "dark");
});

test("Dark and System in a dark environment use the original shared palette", () => {
  const dark = getAppColors("dark");
  assert.strictEqual(getAppColors(resolveColorScheme("system", "dark")), dark);
  assert.equal(dark.background, "#121212");
  assert.equal(dark.surface, "#181818");
  assert.equal(dark.surfaceLight, "#242424");
  assert.equal(dark.text, "#FFFFFF");
  assert.equal(dark.primary, "#26E19A");
  assert.equal(getAppColors("light").background, "#FAFBFA");
});

const colors = require("../src/constants/colors.ts").default;

const appearance = {
  preference: "light",
  scheme: "light",
  colors,
  ready: true,
  setPreference: async () => {},
};

function withAppearanceMocks(resolve) {
  return name => {
    if (name === "@/contexts/AppearanceContext") {
      return {
        AppAppearanceProvider: "AppAppearanceProvider",
        createThemedStyles: factory => {
          const styles = factory(colors);
          return () => styles;
        },
        useAppAppearance: () => appearance,
        useAppAppearanceState: () => appearance,
        useAppColors: () => colors,
      };
    }
    const dependency = resolve(name);
    if (!name.toLowerCase().includes("styles") || !dependency) return dependency;
    const hooks = {};
    for (const [key, value] of Object.entries(dependency)) {
      if (key === "s" || key.toLowerCase().endsWith("styles")) {
        hooks["use" + key[0].toUpperCase() + key.slice(1)] = () => value;
      }
    }
    return { ...hooks, ...dependency };
  };
}

module.exports = withAppearanceMocks;

import Colors, {
  getAppColors,
  normalizeAppearancePreference,
  resolveColorScheme,
  type AppColors,
  type AppColorScheme,
  type AppearancePreference,
} from "@/constants/colors";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Appearance, Platform, useColorScheme } from "react-native";

const APPEARANCE_KEY = "@mavrixfy_appearance";
const AppAppearanceContext = createContext({
  preference: "light" as AppearancePreference,
  scheme: "light" as AppColorScheme,
  colors: Colors,
  ready: true,
  setPreference: async (_preference: AppearancePreference) => {},
});

export const AppAppearanceProvider = AppAppearanceContext.Provider;

export function useAppAppearanceState() {
  const systemScheme = useColorScheme();
  const [preference, updatePreference] = useState<AppearancePreference>("light");
  const [ready, setReady] = useState(false);
  const writes = useRef<Promise<void> | null>(null);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(APPEARANCE_KEY).then(
      value => { if (active) updatePreference(normalizeAppearancePreference(value)); },
      () => {},
    ).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (ready && Platform.OS !== "web") {
      Appearance.setColorScheme(preference === "system" ? "unspecified" : preference);
    }
  }, [preference, ready]);

  const setPreference = useCallback((value: AppearancePreference) => {
    const write = (writes.current ?? Promise.resolve()).catch(() => {}).then(async () => {
      await AsyncStorage.setItem(APPEARANCE_KEY, value);
      updatePreference(value);
    });
    writes.current = write;
    return write;
  }, []);

  const scheme = resolveColorScheme(preference, systemScheme);
  return useMemo(() => ({
    preference, scheme, colors: getAppColors(scheme), ready, setPreference,
  }), [preference, scheme, ready, setPreference]);
}

export function useAppAppearance() {
  return useContext(AppAppearanceContext);
}

export function useAppColors() {
  return useAppAppearance().colors;
}

export function createThemedStyles<T>(factory: (colors: AppColors) => T) {
  const light = factory(getAppColors("light"));
  const dark = factory(getAppColors("dark"));
  return function useThemedStyles() {
    return useAppAppearance().scheme === "dark" ? dark : light;
  };
}

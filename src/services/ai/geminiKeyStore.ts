import { requireOptionalNativeModule } from "expo";

export async function openGeminiKeyStore(userId?: string) {
  if (!requireOptionalNativeModule("ExpoSecureStore")) return null;
  const secureStore = await import("expo-secure-store");
  if (!(await secureStore.isAvailableAsync())) return null;

  const owner = userId
    ? Array.from(userId, character => character.codePointAt(0)!.toString(16)).join("-")
    : "guest";
  const storageKey = `mavrixfy.gemini.${owner}`;
  const options = { keychainAccessible: secureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
  return {
    read: () => secureStore.getItemAsync(storageKey, options),
    save: (key: string) => secureStore.setItemAsync(storageKey, key, options),
    remove: () => secureStore.deleteItemAsync(storageKey, options),
  };
}

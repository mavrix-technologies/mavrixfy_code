/**
 * OfflineBanner — a slim top bar shown when the device is offline with safe area support.
 */

import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { useNetwork } from "@/contexts/NetworkContext";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable,StyleSheet,Text,View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function OfflineBanner() {
  const Colors = useAppColors();
  const styles = useStyles();
  const { isOnline, recheck, isChecking } = useNetwork();
  const insets = useSafeAreaInsets();

  if (isOnline) return null;

  return (
    <View style={[styles.banner, { paddingTop: Math.max(insets.top, 8) + 4 }]}>
      <Ionicons name="cloud-offline-outline" size={15} color={Colors.primary} />
      <Text style={styles.text}>Offline mode · Cached content</Text>
      <Pressable
        onPress={recheck}
        disabled={isChecking}
        hitSlop={8}
        style={({ pressed }) => [styles.retry, pressed && styles.retryPressed]}
      >
        <Text style={styles.retryText}>{isChecking ? "Checking…" : "Retry"}</Text>
      </Pressable>
    </View>
  );
}

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.darkMode ? "rgba(22, 27, 34, 0.95)" : Colors.surface,
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
    zIndex: 99,
  },
  text: {
    flex: 1,
    color: Colors.darkMode ? "rgba(255, 255, 255, 0.75)" : Colors.subtext,
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  retry: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.10)" : Colors.surfaceLight,
    borderWidth: 1,
    borderColor: Colors.darkMode ? "rgba(255, 255, 255, 0.16)" : Colors.cardBorderStrong,
  },
  retryPressed: {
    opacity: 0.8,
  },
  retryText: {
    color: Colors.primary,
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
}));

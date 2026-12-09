import { createThemedStyles } from "@/contexts/AppearanceContext";
import { StyleSheet,View } from "react-native";
import { SimpleRow } from "./SettingsUIComponents";
import { router } from "expo-router";

export interface ProfileLibrarySectionProps {
  onDownloadedSongs: () => void;
  onImportSongs: () => void;
  onClearCache: () => void;
}

export function ProfileLibrarySection({
  onDownloadedSongs,
  onImportSongs,
  onClearCache,
}: ProfileLibrarySectionProps) {
  const styles = useStyles();
  return (
    <>
      <View style={styles.sectionGroup}>
        <SimpleRow icon="time-outline" title="Listening History" onPress={() => router.push("/listening-history" as any)} />
        <SimpleRow
          icon="arrow-down-circle-outline"
          title="Downloaded Songs"
          onPress={onDownloadedSongs}
        />
        <SimpleRow
          icon="cloud-upload-outline"
          title="Import Local Audio"
          onPress={onImportSongs}
        />
        <SimpleRow
          icon="trash-bin-outline"
          title="Clear Cache & History"
          onPress={onClearCache}
          isLast
        />
      </View>
    </>
  );
}

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  sectionGroup: {
    borderRadius: 16,
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.04)" : Colors.surfaceLight,
    overflow: "hidden",
  },
}));

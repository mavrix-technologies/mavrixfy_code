import { useAppColors } from "@/contexts/AppearanceContext";
import { runAfterIdle } from "@/utils/idleTask";
import { safeGoBack } from "@/utils/navigation";
import { useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";

export default function PlaylistAnchorScreen() {
  const Colors = useAppColors();
  useFocusEffect(
    useCallback(() => {
      const cancelIdle = runAfterIdle(() => {
        safeGoBack();
      });
      return () => cancelIdle();
    }, [])
  );

  return <View style={{ flex: 1, backgroundColor: Colors.background }} />;
}

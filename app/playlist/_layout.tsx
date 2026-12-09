import { useAppColors } from "@/contexts/AppearanceContext";
import { ScreenWithNavigation } from "@/features/navigation/ScreenWithNavigation";
import { Stack } from "expo-router";

export default function PlaylistLayout() {
  const Colors = useAppColors();
  return (
    <ScreenWithNavigation>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.background },
        }}
      />
    </ScreenWithNavigation>
  );
}

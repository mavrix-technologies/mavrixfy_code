import { useAppColors } from "@/contexts/AppearanceContext";
import { useAuth } from "@/contexts/AuthContext";
import {
AppNavBar,
AuthRouteFallback,
} from "@/features/navigation/layoutView";
import { SharedTabHeader } from "@/features/navigation/SharedTabHeader";
import { SharedTabHeaderProvider } from "@/features/navigation/sharedTabHeaderContext";
import { useActiveNavTab } from "@/features/navigation/useActiveNavTab";
import { Redirect,Tabs,usePathname } from "expo-router";
import { useMemo } from "react";
import { Easing,View,useWindowDimensions } from "react-native";

export { AppNavBar } from "@/features/navigation/layoutView";

export default function TabLayout() {
  const Colors = useAppColors();
  const pathname = usePathname();
  const activeTab = useActiveNavTab();
  const { width: windowWidth } = useWindowDimensions();
  const { loading, isAuthenticated, isGuest } = useAuth();

  const shouldHideTabBar = pathname === "/import-songs-file" || pathname?.startsWith("/import-songs-file");

  // Content slides horizontally on both Android and iOS while SharedTabHeader and AppNavBar stay fixed.
  const tabScreenOptions = useMemo(() => {
    const slideOffset = Math.max(240, windowWidth || 390);
    return {
      headerShown: false,
      lazy: true,
      animation: "shift" as const,
      transitionSpec: {
        animation: "timing" as const,
        config: {
          duration: 210,
          easing: Easing.out(Easing.cubic),
        },
      },
      sceneStyleInterpolator: ({ current }: { current: { progress: any } }) => ({
        sceneStyle: {
          transform: [
            {
              translateX: current.progress.interpolate({
                inputRange: [-1, 0, 1],
                outputRange: [-slideOffset, 0, slideOffset],
                extrapolate: "clamp",
              }),
            },
          ],
        },
      }),
      sceneStyle: { backgroundColor: Colors.background },
    };
  }, [Colors, windowWidth]);

  if (loading) {
    return <AuthRouteFallback />;
  }

  if (!isAuthenticated && !isGuest) {
    return <Redirect href="/login" />;
  }

  return (
    <SharedTabHeaderProvider>
      <View style={{ flex: 1, backgroundColor: Colors.background }}>
        <Tabs
          screenOptions={tabScreenOptions}
          tabBar={() => null}
        >
          <Tabs.Screen name="index" options={{ title: "Home" }} />
          <Tabs.Screen name="search" options={{ title: "Search" }} />
          <Tabs.Screen name="library" options={{ title: "Library" }} />
          <Tabs.Screen name="liked-songs" options={{ title: "Liked" }} />
          <Tabs.Screen name="import-songs" options={{ title: "Import" }} />
          <Tabs.Screen name="create" options={{ href: null }} />
        </Tabs>
        <SharedTabHeader activeTab={activeTab} hidden={shouldHideTabBar} />
        <AppNavBar activeTab={activeTab} hidden={shouldHideTabBar} />
      </View>
    </SharedTabHeaderProvider>
  );
}

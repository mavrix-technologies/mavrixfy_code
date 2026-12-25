import { logScreenView } from "@/lib/analytics";
import { usePathname, useSegments } from "expo-router";
import { useEffect, useRef } from "react";

/**
 * Hook to automatically track screen views
 * Usage: Add `useScreenTracking("ScreenName")` to any screen component
 */
export function useScreenTracking(screenName?: string) {
  const pathname = usePathname();
  const segments = useSegments();
  const routeSegments = segments.filter((segment) => !segment.startsWith("("));
  const name = screenName || (pathname ? "/" + routeSegments.join("/") : "");
  const lastScreen = useRef<{ pathname: string; name: string } | null>(null);

  useEffect(() => {
    if (!name || (lastScreen.current?.pathname === pathname && lastScreen.current.name === name)) return;

    lastScreen.current = { pathname, name };
    logScreenView(name);
  }, [name, pathname]);
}

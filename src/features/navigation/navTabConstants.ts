import type Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";

export type VisibleRoute = "index" | "search" | "library" | "liked-songs" | "import-songs";
export type NativeNavIconName = ComponentProps<typeof Ionicons>["name"];

export type NavItem = {
  route: VisibleRoute;
  label: string;
  icon: NativeNavIconName;
  iconActive: NativeNavIconName;
};

export const NAV_ITEMS: NavItem[] = [
  { route: "index", label: "Home", icon: "home-outline", iconActive: "home" },
  { route: "search", label: "Search", icon: "search-outline", iconActive: "search" },
  { route: "library", label: "Library", icon: "library-outline", iconActive: "library" },
  { route: "liked-songs", label: "Liked", icon: "heart-outline", iconActive: "heart" },
  { route: "import-songs", label: "Import", icon: "cloud-upload-outline", iconActive: "cloud-upload" },
];

export function getTabHref(route: VisibleRoute) {
  return route === "index" ? "/" : `/${route}`;
}

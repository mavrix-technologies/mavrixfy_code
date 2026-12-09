import { type PropsWithChildren } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import type { VisibleRoute } from "./navTabConstants";

export interface MainTabSwipeSurfaceProps extends PropsWithChildren {
  route: VisibleRoute;
  disabled?: boolean;
  headerSwipeMaxY?: number;
  style?: StyleProp<ViewStyle>;
}

/** Pass-through container so scrollables and tab controls never contend with a full-screen pan recognizer. */
export function MainTabSwipeSurface({
  style,
  children,
}: MainTabSwipeSurfaceProps) {
  return <View style={[styles.root, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});

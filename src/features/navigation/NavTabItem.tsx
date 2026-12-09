import { IS_WEB } from "@/constants/platform";
import { triggerImpact } from "@/lib/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { useStyles } from "./layoutStyles";

import {
  type NavItem,
  type VisibleRoute,
  NAV_ITEMS,
} from "./navTabConstants";
export type { NavItem, VisibleRoute };

const ROUTE_ICON_MAP = new Map<VisibleRoute, NavItem>(
  NAV_ITEMS.map((entry) => [entry.route, entry])
);

export function TabIcon({
  route,
  isFocused,
  size,
  color,
}: {
  route: VisibleRoute;
  isFocused: boolean;
  size: number;
  color: string;
}) {
  const item = ROUTE_ICON_MAP.get(route);
  if (!item) return null;
  return (
    <Ionicons
      name={isFocused ? item.iconActive : item.icon}
      size={size}
      color={color}
    />
  );
}

export type NavTabItemProps = {
  item: (typeof NAV_ITEMS)[number];
  isFocused: boolean;
  isAndroid: boolean;
  isIOS: boolean;
  navIconSize: number;
  navLabelSize: number;
  navLabelLineHeight: number;
  activeNavColor: string;
  navInactiveColor: string;
  onPress: (route: VisibleRoute, isFocused: boolean) => void;
  onLongPress: () => void;
};

export function NavTabItem({
  item,
  isFocused,
  isAndroid: _isAndroid,
  isIOS,
  onPress,
  onLongPress,
  navIconSize,
  navLabelSize,
  navLabelLineHeight,
  activeNavColor,
  navInactiveColor,
}: NavTabItemProps) {
  const styles = useStyles();
  const handlePress = React.useCallback(() => {
    if (!IS_WEB) {
      void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    }
    onPress(item.route, isFocused);
  }, [isFocused, item.route, onPress]);

  const itemColor = isFocused ? activeNavColor : navInactiveColor;

  return (
    <View style={styles.navItemAnimWrap}>
      <Pressable
        android_disableSound
        accessibilityRole="tab"
        accessibilityState={{ selected: isFocused }}
        onPress={handlePress}
        onLongPress={onLongPress}
        hitSlop={8}
        style={({ pressed }) => [
          styles.navItem,
          isIOS && styles.navItemIOS,
          pressed && styles.navItemPressed,
        ]}
      >
        <View style={styles.navIconWrap}>
          <TabIcon
            route={item.route}
            isFocused={isFocused}
            size={navIconSize}
            color={itemColor}
          />
        </View>
        <Text
          allowFontScaling={false}
          maxFontSizeMultiplier={1}
          numberOfLines={1}
          style={[
            styles.navLabel,
            {
              fontSize: navLabelSize,
              lineHeight: navLabelLineHeight,
              marginTop: 3,
              color: itemColor,
              fontFamily: isFocused ? "Inter_700Bold" : "Inter_500Medium",
            },
          ]}
        >
          {item.label}
        </Text>
      </Pressable>
    </View>
  );
}

export const MemoizedNavTabItem = React.memo(NavTabItem, (prev, next) => {
  return (
    prev.isFocused === next.isFocused &&
    prev.item.route === next.item.route &&
    prev.navIconSize === next.navIconSize &&
    prev.navLabelSize === next.navLabelSize &&
    prev.navLabelLineHeight === next.navLabelLineHeight &&
    prev.activeNavColor === next.activeNavColor &&
    prev.navInactiveColor === next.navInactiveColor
  );
});

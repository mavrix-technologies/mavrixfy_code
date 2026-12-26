import {
  APP_TOP_HEADER_HEIGHT,
  AppTopHeaderIconButton,
  AppTopHeaderProfileButton,
} from "@/components/AppTopHeader";
import { IS_WEB } from "@/constants/platform";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { triggerImpact } from "@/lib/haptics";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { VisibleRoute } from "./navTabConstants";
import { useSharedTabHeaderState } from "./sharedTabHeaderContext";

type DefaultRouteHeaderMeta = {
  title: string;
  titleFontSize?: number;
  titleLetterSpacing?: number;
  showHairline: boolean;
  rightSlotKind: "downloads" | "custom" | "none";
  defaultDownloadsHref?: "/downloads" | "/downloaded-songs";
};

const DEFAULT_ROUTE_META: Record<VisibleRoute, DefaultRouteHeaderMeta> = {
  index: {
    title: "MAVRIXFY",
    titleFontSize: 16.5,
    titleLetterSpacing: 2.2,
    showHairline: false,
    rightSlotKind: "downloads",
    defaultDownloadsHref: "/downloads",
  },
  search: {
    title: "Search",
    showHairline: true,
    rightSlotKind: "downloads",
    defaultDownloadsHref: "/downloaded-songs",
  },
  library: {
    title: "Your Library",
    showHairline: true,
    rightSlotKind: "custom",
  },
  "liked-songs": {
    title: "Liked Songs",
    showHairline: true,
    rightSlotKind: "downloads",
    defaultDownloadsHref: "/downloaded-songs",
  },
  "import-songs": {
    title: "Import",
    showHairline: true,
    rightSlotKind: "none",
  },
};

const REFRESH_ACTION = [{ name: "refresh", label: "Refresh Home" }];

type SharedTabHeaderProps = {
  activeTab: VisibleRoute;
  hidden?: boolean;
};

/** Persistent top bar shared by Home, Search, Library, Liked, and Import so only tab content slides. */
export const SharedTabHeader = React.memo(function SharedTabHeader({
  activeTab,
  hidden = false,
}: SharedTabHeaderProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { push: routerPush } = useRouter();
  const routeConfig = useSharedTabHeaderState(activeTab);
  const meta = DEFAULT_ROUTE_META[activeTab];

  const topInset = IS_WEB ? 67 : Math.max(0, insets.top);
  const isHidden = hidden || Boolean(routeConfig?.hidden);
  const isElevated = Boolean(routeConfig?.elevated);
  const showHairline = routeConfig?.showHairline ?? meta.showHairline;
  const title = routeConfig?.title ?? meta.title;
  const titleColor = routeConfig?.titleColor ?? (Colors.darkMode ? "#F8FBF9" : Colors.text);
  const titleFontSize = routeConfig?.titleFontSize ?? meta.titleFontSize ?? 17;
  const titleLetterSpacing = routeConfig?.titleLetterSpacing ?? meta.titleLetterSpacing ?? 0;
  const iconColor = routeConfig?.iconColor ?? (Colors.darkMode ? "#F8FBF9" : Colors.text);
  const onTitleRefresh = routeConfig?.onTitleRefresh;
  const festivalBg = routeConfig?.backgroundColor;

  const elevationOpacity = useSharedValue(isElevated ? 1 : 0);
  const visibilityOpacity = useSharedValue(isHidden ? 0 : 1);
  const titleOpacity = useSharedValue(1);
  const rightOpacity = useSharedValue(1);
  const previousTabRef = useRef<VisibleRoute>(activeTab);

  useEffect(() => {
    elevationOpacity.set(withTiming(isElevated ? 1 : 0, {
      duration: isElevated ? 140 : 110,
    }));
  }, [elevationOpacity, isElevated]);

  useEffect(() => {
    visibilityOpacity.set(withTiming(isHidden ? 0 : 1, {
      duration: isHidden ? 120 : 150,
    }));
  }, [isHidden, visibilityOpacity]);

  useEffect(() => {
    const prevTab = previousTabRef.current;
    if (prevTab === activeTab) return;
    previousTabRef.current = activeTab;
    // Cross-fade title in place; keep shared Downloads actions steady without blinking.
    titleOpacity.set(0.35);
    titleOpacity.set(withTiming(1, { duration: 140 }));
    if (DEFAULT_ROUTE_META[prevTab].rightSlotKind !== DEFAULT_ROUTE_META[activeTab].rightSlotKind) {
      rightOpacity.set(0.45);
      rightOpacity.set(withTiming(1, { duration: 140 }));
    }
  }, [activeTab, rightOpacity, titleOpacity]);

  const visibilityStyle = useAnimatedStyle(() => ({
    opacity: visibilityOpacity.value,
  }));

  const elevationStyle = useAnimatedStyle(() => ({
    opacity: elevationOpacity.value,
  }));

  const titleFadeStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
  }));

  const rightFadeStyle = useAnimatedStyle(() => ({
    opacity: rightOpacity.value,
  }));

  const handleDefaultDownloadsPress = useCallback(() => {
    if (!meta.defaultDownloadsHref) return;
    void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    routerPush(meta.defaultDownloadsHref);
  }, [meta.defaultDownloadsHref, routerPush]);

  const rightNode =
    routeConfig?.right !== undefined
      ? routeConfig.right
      : meta.defaultDownloadsHref ? (
          <AppTopHeaderIconButton
            iconName="arrow-down-circle-outline"
            iconSize={22}
            iconColor={iconColor}
            accessibilityLabel="Open downloads"
            onPress={handleDefaultDownloadsPress}
            haptic={false}
          />
        ) : null;

  return (
    <Animated.View
      pointerEvents={isHidden ? "none" : "box-none"}
      accessibilityElementsHidden={isHidden}
      importantForAccessibility={isHidden ? "no-hide-descendants" : "auto"}
      style={[
        styles.header,
        { paddingTop: topInset },
        visibilityStyle,
      ]}
    >
      {festivalBg ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFillObject, { backgroundColor: festivalBg }]}
        />
      ) : null}

      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFillObject,
          styles.headerElevatedBg,
          elevationStyle,
        ]}
      >
        {showHairline ? (
          <View
            pointerEvents="none"
            style={[styles.hairline, { backgroundColor: Colors.cardBorderStrong }]}
          />
        ) : null}
      </Animated.View>

      <View style={styles.content} pointerEvents="box-none">
        <View style={styles.leftSlot}>
          <AppTopHeaderProfileButton />
        </View>

        <Animated.View
          pointerEvents={onTitleRefresh ? "box-none" : "none"}
          accessible
          accessibilityRole="header"
          accessibilityActions={onTitleRefresh ? REFRESH_ACTION : undefined}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === "refresh") onTitleRefresh?.();
          }}
          style={[styles.titleWrap, titleFadeStyle]}
        >
          <Text
            allowFontScaling={activeTab !== "index"}
            style={[
              styles.titleText,
              {
                color: titleColor,
                fontSize: titleFontSize,
                letterSpacing: titleLetterSpacing,
              },
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
        </Animated.View>

        <Animated.View style={[styles.rightSlot, rightFadeStyle]}>
          {rightNode}
        </Animated.View>
      </View>
    </Animated.View>
  );
});

const useStyles = createThemedStyles((Colors) => StyleSheet.create({
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
    zIndex: 40,
  },
  headerElevatedBg: {
    backgroundColor: Colors.background,
  },
  hairline: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
  content: {
    minHeight: APP_TOP_HEADER_HEIGHT,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  leftSlot: {
    width: 88,
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
  },
  rightSlot: {
    width: 88,
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
  },
  titleWrap: {
    position: "absolute",
    left: 100,
    right: 100,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  titleText: {
    maxWidth: "100%",
    fontFamily: "Inter_700Bold",
    lineHeight: 22,
  },
}));

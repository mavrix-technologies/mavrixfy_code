import type { AppColors } from "@/constants/colors";
import { createThemedStyles } from "@/contexts/AppearanceContext";
import { StyleSheet } from "react-native";

const getLikedSongsUI = (Colors: AppColors) => ({
  bg: Colors.background,
  text: Colors.text,
  subtext: Colors.darkMode ? "#8E99A8" : Colors.subtext,
  lowSurface: Colors.darkMode ? "#181c22" : Colors.surfaceLight,
  highSurface: Colors.darkMode ? "#22262E" : Colors.surface,
  outline: Colors.cardBorder,
  primaryA: Colors.primaryFill,
  primaryB: "#00b87b",
});

export const useUI = createThemedStyles(getLikedSongsUI);

export const useStyles = createThemedStyles(Colors => {
  const UI = getLikedSongsUI(Colors);
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: UI.bg,
    },
    ambientGlow: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: 320,
      zIndex: 0,
    },
    searchContainer: {
      paddingHorizontal: 8,
      paddingVertical: 12,
    },
    searchInputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      height: 42,
      backgroundColor: UI.lowSurface,
      gap: 8,
    },
    searchPlaceholderText: {
      color: UI.subtext,
      fontSize: 14,
      fontFamily: "Inter_500Medium",
    },
    list: {
      flex: 1,
    },
    listContent: {
      paddingHorizontal: 6,
      paddingBottom: 152,
    },
    listContentEmpty: {
      flexGrow: 1,
    },
    songListSpacer: {
      height: 10,
    },
    emptyWrap: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 30,
      paddingTop: 40,
      gap: 8,
    },
    emptyTitle: {
      color: UI.text,
      fontSize: 18,
      fontFamily: "Inter_700Bold",
      textAlign: "center",
    },
    emptySubtitle: {
      color: UI.subtext,
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
      lineHeight: 18,
    },
    searchOverlay: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 99,
    },
    searchModeHeader: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingBottom: 12,
      gap: 8,
    },
    searchModeCancelButton: {
      height: 48,
      paddingHorizontal: 12,
      justifyContent: "center",
      alignItems: "center",
    },
    searchModeCancelText: {
      color: Colors.primary,
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
    },
    searchModeListContent: {
      paddingHorizontal: 6,
      paddingTop: 12,
      paddingBottom: 100,
    },
    searchModeEmptyWrap: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 100,
      gap: 8,
    },
    searchModeEmptyTitle: {
      color: UI.text,
      fontSize: 16,
      fontFamily: "Inter_700Bold",
      textAlign: "center",
    },
    searchModeEmptySubtitle: {
      color: UI.subtext,
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
    },
    headerRightContainer: {
      width: 88,
      height: 40,
      position: "relative",
      alignItems: "center",
      justifyContent: "center",
    },
    downloadButtonWrapper: {
      position: "absolute",
      right: 0,
      top: 0,
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    stickyPlayButton: {
      position: "absolute",
      right: 2,
      top: 2,
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
    stickyPlayInner: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: UI.primaryA,
      alignItems: "center",
      justifyContent: "center",
      boxShadow: "0 2px 6px rgba(0, 0, 0, 0.4)",
    },
    stickyPlayButtonPressed: {
      backgroundColor: UI.primaryB,
      transform: [{ scale: 0.94 }],
      opacity: 0.9,
    },
    moodSection: {
      marginVertical: 10,
      marginHorizontal: -6,
    },
    moodScrollContent: {
      paddingHorizontal: 14,
      gap: 8,
      alignItems: "center",
    },
    moodChipWrap: {
      flexShrink: 0,
    },
    addSongsContainer: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 10,
      paddingHorizontal: 2,
      marginVertical: 4,
      gap: 14,
    },
    addSongsContainerPressed: {
      opacity: 0.7,
    },
    addSongsSquare: {
      width: 48,
      height: 48,
      borderRadius: 8,
      backgroundColor: UI.highSurface,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      alignItems: "center",
      justifyContent: "center",
    },
    addSongsText: {
      color: UI.text,
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
    },
  });
});

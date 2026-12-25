import type { AppColors } from "@/constants/colors";
import { createThemedStyles } from "@/contexts/AppearanceContext";
import { StyleSheet } from "react-native";

const getDownloadsUI = (Colors: AppColors) => ({
  bg: Colors.background,
  card: Colors.darkMode ? "#181c22" : Colors.surface,
  cardHover: Colors.darkMode ? "#20242b" : Colors.surfaceLight,
  border: Colors.cardBorder,
  text: Colors.text,
  subtext: Colors.darkMode ? "#8e99a8" : Colors.subtext,
  lowSurface: Colors.darkMode ? "#181c22" : Colors.surfaceLight,
  highSurface: Colors.darkMode ? "#22262E" : Colors.surface,
  primaryA: Colors.primaryFill,
  primaryB: "#00b87b",
  error: Colors.error,
});

export const useUI = createThemedStyles(getDownloadsUI);

export const useStyles = createThemedStyles(Colors => {
  const UI = getDownloadsUI(Colors);
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: UI.bg,
    },
    mainWrap: {
      flex: 1,
    },
    headerRightContainer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: 8,
    },
    stickyPlayButton: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: UI.primaryA,
      alignItems: "center",
      justifyContent: "center",
    },
    stickyPlayButtonPressed: {
      transform: [{ scale: 0.94 }],
      opacity: 0.9,
    },
    searchContainer: {
      marginHorizontal: 16,
      marginTop: 8,
      marginBottom: 16,
    },
    searchInputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      borderRadius: 19,
      paddingHorizontal: 14,
      height: 38,
    },
    searchPlaceholderText: {
      color: UI.subtext,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      marginLeft: 8,
    },
    heroWrap: {
      paddingHorizontal: 14,
    },
    songListSpacer: {
      height: 8,
    },
    list: {
      flex: 1,
    },
    listContent: {
      paddingBottom: 120,
    },
    listContentEmpty: {
      flexGrow: 1,
    },
    emptyWrap: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 60,
      paddingHorizontal: 32,
      gap: 12,
    },
    emptyTitle: {
      color: UI.text,
      fontSize: 20,
      fontFamily: "Inter_700Bold",
      textAlign: "center",
    },
    emptySubtitle: {
      color: UI.subtext,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
      lineHeight: 20,
    },
    browseBtn: {
      marginTop: 8,
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 24,
      backgroundColor: UI.primaryA,
    },
    browseBtnText: {
      color: Colors.darkMode ? "#042115" : Colors.onPrimaryFill,
      fontSize: 14,
      fontFamily: "Inter_700Bold",
    },
    searchModeContainer: {
      flex: 1,
      backgroundColor: UI.bg,
    },
    searchModeHeader: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingBottom: 12,
      gap: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: Colors.darkMode ? "rgba(255, 255, 255, 0.1)" : Colors.cardBorder,
    },
    searchModeFieldWrap: {
      flex: 1,
    },
    searchModeCancelButton: {
      paddingVertical: 6,
      paddingHorizontal: 4,
    },
    searchModeCancelText: {
      color: UI.subtext,
      fontSize: 15,
      fontFamily: "Inter_500Medium",
    },
    searchModeListContent: {
      paddingTop: 8,
      paddingBottom: 120,
    },
    searchModeEmptyWrap: {
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 80,
      paddingHorizontal: 32,
      gap: 12,
    },
    searchModeEmptyTitle: {
      color: UI.text,
      fontSize: 18,
      fontFamily: "Inter_700Bold",
      textAlign: "center",
    },
    searchModeEmptySubtitle: {
      color: UI.subtext,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
      lineHeight: 20,
    },
  });
});

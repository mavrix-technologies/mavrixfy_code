import { createThemedStyles } from "@/contexts/AppearanceContext";
import { StyleSheet } from "react-native";

export const QUEUE_ROW_HEIGHT = 60;

export const useS = createThemedStyles(Colors => StyleSheet.create({
  // Sheet
  sheetLayer: { zIndex: 999 },
  sheetBg: {
    backgroundColor: Colors.darkMode ? "#1A1A1A" : Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  sheetContent: {
    // BottomSheetView is absolutely positioned; flex alone does not bound it.
    height: "100%",
  },
  contentPage: { flex: 1, minHeight: 0 },
  hiddenPage: { opacity: 0 },

  // Handle area
  handleContainer: {
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: Colors.darkMode ? "#1A1A1A" : Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 8,
    backgroundColor: Colors.controlBorder,
  },
  queueHeader: {
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  handleTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  handleTitleLeft: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  headerControls: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
    gap: 8,
    marginLeft: 12,
  },
  headerButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    gap: 6,
    backgroundColor: Colors.darkMode ? "rgba(255,255,255,0.09)" : Colors.surfaceLight,
    borderWidth: 1,
    borderColor: Colors.darkMode ? "rgba(255,255,255,0.10)" : Colors.cardBorder,
  },
  headerButtonActive: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.darkMode ? "rgba(38,225,154,0.32)" : "rgba(6,103,71,0.24)",
  },
  headerButtonLabel: {
    color: Colors.text,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: "Inter_600SemiBold",
    flexShrink: 1,
    maxWidth: 96,
  },
  headerButtonLabelActive: {
    color: Colors.primary,
  },
  handleTitle: {
    color: Colors.text,
    fontSize: 21,
    fontFamily: "Inter_700Bold",
    lineHeight: 26,
  },
  handleSubtitle: {
    color: Colors.darkMode ? "#8A8A8A" : Colors.subtext,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },

  // Now playing section
  nowPlayingWrap: {
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 2,
  },
  nowLabel: {
    color: Colors.darkMode ? "#8A8A8A" : Colors.subtext,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 8,
  },
  nowPlayingRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 12,
    borderRadius: 16,
    backgroundColor: Colors.darkMode ? "#252525" : Colors.surfaceLight,
  },
  nowArtwork: {
    width: 52,
    height: 52,
    borderRadius: 8,
    backgroundColor: Colors.darkMode ? "#2A2A2A" : Colors.surface,
    flexShrink: 0,
  },
  nowTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  nowTitle: {
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 20,
  },
  nowArtist: {
    color: Colors.darkMode ? "#B0B0B0" : Colors.subtext,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 16,
    marginTop: 4,
  },
  playBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: Colors.darkMode ? "rgba(255,255,255,0.18)" : Colors.cardBorderStrong,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  // Section headers
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 18,
    paddingBottom: 7,
    paddingHorizontal: 18,
  },
  sectionTitle: {
    color: Colors.darkMode ? "#8A8A8A" : Colors.subtext,
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    textTransform: "uppercase",
    letterSpacing: 1.0,
  },
  reorderHint: {
    color: Colors.darkMode ? "#8A8A8A" : Colors.subtext,
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },

  // Queue row
  rowLayer: {
    backgroundColor: Colors.darkMode ? "#1A1A1A" : Colors.surface,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    height: QUEUE_ROW_HEIGHT,
    paddingHorizontal: 18,
    gap: 12,
  },
  rowContent: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  rowPressed: {
    opacity: 0.7,
  },
  artWrap: {
    position: "relative",
    width: 48,
    height: 48,
    flexShrink: 0,
  },
  artwork: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: Colors.darkMode ? "#2A2A2A" : Colors.surfaceLight,
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    color: Colors.text,
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    lineHeight: 18,
  },
  artist: {
    color: Colors.darkMode ? "#8A8A8A" : Colors.subtext,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 16,
    marginTop: 2,
  },
  dragHandle: {
    width: 40,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  // List
  list: {
    flex: 1,
    minHeight: 0,
  },
  listContent: {
    flexGrow: 1,
  },
  // Empty state
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 64,
    paddingHorizontal: 32,
    gap: 10,
  },
  emptyTitle: {
    color: Colors.text,
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  emptySubtitle: {
    color: Colors.darkMode ? "#8A8A8A" : Colors.subtext,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },

}));

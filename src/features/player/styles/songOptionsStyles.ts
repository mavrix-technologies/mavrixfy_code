import { createThemedStyles } from "@/contexts/AppearanceContext";
import { IS_ANDROID } from "@/constants/platform";
import { StyleSheet } from "react-native";


export const useStyles = createThemedStyles(Colors => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: IS_ANDROID ? "transparent" : Colors.darkMode ? "#1E1E1E" : Colors.surface,
    justifyContent: IS_ANDROID ? "flex-end" : "flex-start",
  },
  modalRoot: {
    flex: 1,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
  },
  sheet: {
    ...(IS_ANDROID
      ? {
          height: "75%",
          maxHeight: "85%",
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
        }
      : {
          flex: 1,
        }),
    overflow: "hidden",
    backgroundColor: Colors.darkMode ? "#1E1E1E" : Colors.surface,
  },

  // Grabber used by SheetWrap (sub-views)
  grabberRow: {
    alignItems: "center",
    paddingTop: 8,
    paddingBottom: 4,
  },
  // Container that fills remaining space after grabber in SheetWrap
  subViewContainer: {
    flex: 1,
    minHeight: 0,
  },

  // Grabber used inline in main header
  headerContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 12,
  },
  grabber: {
    alignSelf: "center",
    width: 44,
    height: 4,
    borderRadius: 8,
    marginBottom: 12,
    backgroundColor: Colors.controlBorder,
  },
  songHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  artwork: {
    width: 46,
    height: 46,
    borderRadius: 6,
    backgroundColor: Colors.darkMode ? "#2A2A2A" : Colors.surface,
  },
  artworkFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  songText: {
    flex: 1,
    minWidth: 0,
    marginLeft: 12,
  },
  songTitle: {
    color: Colors.text,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: "Inter_500Medium",
  },
  songSubtitle: {
    marginTop: 2,
    color: Colors.darkMode ? "#BDBDBD" : Colors.subtext,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: "Inter_400Regular",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.darkMode ? "rgba(255,255,255,0.12)" : Colors.surfaceLight,
  },
  menu: {
    flex: 1,
    minHeight: 0,
  },
  menuContent: {
    paddingTop: 8,
    paddingHorizontal: 18,
  },
  menuRow: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
  },
  rowPressed: {
    opacity: 0.62,
  },
  menuIcon: {
    width: 32,
    marginRight: 14,
  },
  menuText: {
    flex: 1,
    color: Colors.text,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: "Inter_400Regular",
  },

  // ── Sub-views ──────────────────────────────────────────────────────────────
  subView: {
    flex: 1,
    minHeight: 0,
  },
  subHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 4,
  },
  subHeaderTitle: {
    color: Colors.text,
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },

  // Add to playlist
  playlistListContent: {
    paddingTop: 6,
    paddingHorizontal: 16,
  },
  playlistFooter: {
    width: 1,
  },
  playlistList: {
    flex: 1,
    minHeight: 0,
  },
  playlistRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.darkMode ? "rgba(255,255,255,0.07)" : Colors.cardBorder,
  },
  playlistThumb: {
    width: 48,
    height: 48,
    borderRadius: 6,
    marginRight: 14,
    backgroundColor: Colors.darkMode ? "#2A2A2A" : Colors.surface,
  },
  playlistThumbFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  playlistInfo: {
    flex: 1,
    minWidth: 0,
  },
  playlistName: {
    color: Colors.text,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: "Inter_500Medium",
  },
  playlistCount: {
    color: Colors.darkMode ? "#888" : Colors.subtext,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  // Go to artists
  artistIcon: {
    width: 32,
    marginRight: 14,
    alignItems: "center",
  },

  // Song credits
  creditRow: {
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.cardBorder,
  },
  creditLabel: {
    color: Colors.darkMode ? "#888" : Colors.subtext,
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 3,
  },
  creditValue: {
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },

  // Mavrixfy Code
  codeBox: {
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 24,
  },
  codeTitle: {
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    textAlign: "center",
  },
  codeId: {
    color: Colors.primary,
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    textAlign: "center",
    letterSpacing: 0.4,
  },
  codeHint: {
    color: Colors.darkMode ? "#666" : Colors.subtext,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },

  // Centered / empty states
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 24,
  },
  emptyMsg: {
    color: Colors.text,
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    textAlign: "center",
  },
  emptyHint: {
    color: Colors.darkMode ? "#888" : Colors.subtext,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  closeButton: {
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: Colors.primaryFill,
  },
  closeButtonText: {
    color: Colors.black,
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
}));

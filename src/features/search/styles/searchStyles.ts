import { createThemedStyles } from "@/contexts/AppearanceContext";
import { StyleSheet } from "react-native";

export const useStyles = createThemedStyles(Colors => StyleSheet.create({
  // ── Layout ──────────────────────────────────────────────────────────────────
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  // ── Default Stack Native Liquid Glass Search ────────────────────────────────
  searchBarRow: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  searchGlassButton: {
    width: "100%",
    height: 48,
    borderRadius: 24,
  },
  searchGlassButtonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  liquidGlassBar: {
    width: "100%",
    height: 48,
    borderRadius: 24,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 12,
  },
  searchIcon: {
    marginRight: 2,
  },
  inactiveSearchText: {
    flex: 1,
    minWidth: 0,
    color: Colors.darkMode ? "rgba(255, 255, 255, 0.60)" : Colors.subtext,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    letterSpacing: -0.1,
  },
  idleSearchField: {
    height: 48,
    borderRadius: 24,
  },

  // ── Active Search Header ───────────────────────────────────────────────────
  activeSearchHeader: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: Colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "transparent",
  },
  activeSearchHeaderElevated: {
    borderBottomColor: Colors.cardBorder,
    backgroundColor: Colors.darkMode ? "rgba(11, 15, 20, 0.96)" : Colors.surface,
  },
  activeSearchBarRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    gap: 12,
  },
  activeSearchFieldWrap: {
    flex: 1,
    minWidth: 0,
  },
  searchCancelButton: {
    height: 40,
    paddingLeft: 4,
    paddingRight: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  searchCancelButtonPressed: {
    opacity: 0.65,
  },
  searchCancelText: {
    color: Colors.primary,
    fontSize: 16,
    fontFamily: "Inter_500Medium",
  },
  headerScopeBarWrap: {
    marginTop: 8,
    gap: 4,
    width: "100%",
  },

  // ── Scroll / shared ─────────────────────────────────────────────────────────
  scrollView: { flex: 1 },
  content: {},
  allViewScrollContent: {
    paddingTop: 8,
    paddingBottom: 146,
  },
  // ── Recent searches ─────────────────────────────────────────────────────────
  recentSection: {
    paddingBottom: 24,
  },
  recentTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 14,
  },
  recentRowPressed: { backgroundColor: Colors.darkMode ? "rgba(255,255,255,0.05)" : Colors.surfaceLight },
  recentThumb: {
    width: 56,
    height: 56,
    borderRadius: 4,
    backgroundColor: Colors.surface,
  },
  recentThumbRound: { borderRadius: 28 },
  recentThumbFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.surfaceLight,
  },
  recentInfo: { flex: 1, gap: 3 },
  recentLabel: {
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  recentSubtitle: {
    color: Colors.subtext,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  recentActionBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
  },
  recentEmpty: {
    minHeight: 170,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 24,
  },
  recentEmptyText: {
    color: Colors.subtext,
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },

  // ── Browse All ───────────────────────────────────────────────────────────────
  browseSection: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  browseTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    marginBottom: 14,
  },
  browseGridList: {
    gap: 8,
  },
  browseGridRow: {
    flexDirection: "row",
    gap: 8,
  },
  browseCard: {
    flex: 1,
    minWidth: 0,
    height: 100,
    borderRadius: 8,
    overflow: "hidden",
    padding: 12,
    justifyContent: "flex-end",
  },
  browseCardPressed: { opacity: 0.85 },
  browseCardTitle: {
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  browseCardImage: {
    position: "absolute",
    right: -4,
    bottom: -4,
    width: 64,
    height: 64,
    borderRadius: 6,
    transform: [{ rotate: "25deg" }],
  },

  // ── Results ──────────────────────────────────────────────────────────────────
  resultsWrap: { flex: 1 },
  filterRow: {
    paddingTop: 4,
    paddingBottom: 8,
  },
  filterRowContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  resultsContent: { paddingTop: 8 },

  // ── Top Result Card ────────────────────────────────────────────────────────
  topResultSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
    marginTop: 4,
  },
  topResultSectionTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    marginBottom: 10,
  },
  topResultCard: {
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.07)" : Colors.surfaceLight,
    borderRadius: 12,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    position: "relative",
    borderWidth: 1,
    borderColor: Colors.darkMode ? "rgba(255, 255, 255, 0.05)" : Colors.cardBorder,
  },
  topResultCardPressed: {
    opacity: 0.85,
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.12)" : Colors.surfaceLight,
  },
  topResultImage: {
    width: 64,
    height: 64,
    borderRadius: 8,
    backgroundColor: Colors.surface,
  },
  topResultImageRound: {
    borderRadius: 32,
  },
  topResultInfo: {
    flex: 1,
    marginLeft: 14,
    marginRight: 10,
  },
  topResultTitle: {
    color: Colors.text,
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    marginBottom: 6,
  },
  topResultMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  topResultBadge: {
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.14)" : Colors.surfaceLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  topResultBadgeText: {
    color: Colors.text,
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  topResultSubtitle: {
    color: Colors.subtext,
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    flex: 1,
  },
  topResultPlayButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#26e19a",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 4px 6px rgba(0, 0, 0, 0.3)",
  } as any,

  sectionBlock: {
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  sectionHeaderRow: {
    marginBottom: 10,
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  sectionActionText: {
    color: Colors.subtext,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },

  // ── Artist results ─────────────────────────────────────────────────────────
  artistListContentContainer: {
    paddingTop: 6,
    paddingBottom: 8,
  },
  artistSectionList: {
    marginHorizontal: -16,
  },
  artistResultRow: {
    minHeight: 74,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 13,
  },
  artistResultImage: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.surface,
  },
  artistResultImageFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.surfaceLight,
  },
  artistResultInfo: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  artistResultName: {
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  artistResultMeta: {
    color: Colors.subtext,
    fontSize: 12.5,
    fontFamily: "Inter_500Medium",
  },
  resultRowMenuBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginRight: -8,
  },
  retryButton: {
    marginTop: 6,
    minHeight: 48,
    minWidth: 140,
    paddingHorizontal: 22,
    borderRadius: 24,
    backgroundColor: Colors.darkMode ? "rgba(38, 225, 154, 0.16)" : Colors.primarySoft,
    borderWidth: 1,
    borderColor: "rgba(38, 225, 154, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  retryButtonPressed: {
    opacity: 0.75,
  },
  retryButtonText: {
    color: Colors.primary,
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },

  // ── Playlist grid ────────────────────────────────────────────────────────────
  playlistGridContentContainer: {
    paddingTop: 8,
    paddingHorizontal: 16,
  },
  playlistGridRow: {
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  playlistGridWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  playlistGridItemWrap: {
    width: "48.5%",
    marginBottom: 16,
  },
  playlistGridCard: {
    width: "100%",
    backgroundColor: "transparent",
  },
  playlistClassicCardPressed: { opacity: 0.8 },
  playlistGridImageWrap: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 4,
    overflow: "hidden",
    backgroundColor: Colors.surface,
  },
  playlistGridImage: { width: "100%", height: "100%" },
  brandCoverBadge: {
    position: "absolute",
    top: 4,
    left: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    overflow: "hidden",
    backgroundColor: Colors.background,
  },
  brandCoverBadgeImage: { width: "100%", height: "100%" },
  playlistGridContent: { marginTop: 8 },
  playlistGridName: {
    color: Colors.text,
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    lineHeight: 18,
  },
  playlistGridMeta: {
    marginTop: 3,
    color: Colors.subtext,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },

  // ── States ───────────────────────────────────────────────────────────────────
  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    paddingHorizontal: 32,
    gap: 10,
  },
  emptyText: {
    color: Colors.text,
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
  },
  emptySubtext: {
    color: Colors.subtext,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  emptyInline: {
    marginTop: 40,
    alignItems: "center",
    paddingHorizontal: 24,
  },
  emptyInlineText: {
    color: Colors.subtext,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },

  // ── Search suggestions ─────────────────────────────────────────────────────
  suggestionRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.darkMode ? "rgba(255,255,255,0.06)" : Colors.cardBorder,
  },
  suggestionInsertButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  suggestionRowPressed: {
    backgroundColor: Colors.darkMode ? "rgba(255,255,255,0.07)" : Colors.surfaceLight,
  },
  suggestionIcon: {
    marginRight: 14,
    opacity: 0.65,
  },
  suggestionThumbWrap: {
    width: 42,
    height: 42,
    borderRadius: 6,
    marginRight: 12,
    overflow: "hidden",
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  suggestionThumbRound: {
    borderRadius: 21,
  },
  suggestionThumbImage: {
    width: "100%",
    height: "100%",
  },
  suggestionContent: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
    gap: 2,
  },
  suggestionText: {
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  suggestionSubtext: {
    color: Colors.subtext,
    fontSize: 12.5,
    fontFamily: "Inter_400Regular",
  },
}));

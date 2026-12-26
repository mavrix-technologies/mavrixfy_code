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
  // ── Recent searches ─────────────────────────────────────────────────────────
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

  // ── Search suggestions ───────────────────────────────────────────────────────
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 4,
    minHeight: 48,
    gap: 12,
  },
  suggestionIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.surfaceLight,
  },
  suggestionFillIcon: {
    transform: [{ rotate: "-45deg" }],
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
  resultsContent: { paddingTop: 8 },

  // ── Top Result Card ────────────────────────────────────────────────────────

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

  // ── Artist results ─────────────────────────────────────────────────────────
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

  // ── States ───────────────────────────────────────────────────────────────────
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

}));

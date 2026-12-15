import { IS_IOS } from "@/constants/platform";
import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  // Inline lyrics card.
  spotifyCardContainer: {
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 12,
    borderRadius: 16,
    overflow: "hidden",
    position: "relative",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  spotifyCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  spotifyCardHeaderTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  spotifyCardFooter: {
    flexDirection: "row",
    alignItems: "center",
  },
  spotifyShowLyricsPill: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 20,
  },
  spotifyShowLyricsPillPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  spotifyShowLyricsText: {
    color: "#000000",
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  spotifyCardLoading: {
    height: 132,
    marginBottom: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  spotifyCardSubtext: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },

  // Full-screen lyrics and track header.
  spotifyModalRoot: {
    flex: 1,
  },
  spotifyModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: IS_IOS ? 54 : 36,
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 12,
  },
  spotifyHeaderArtwork: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    flexShrink: 0,
  },
  lyricsHeaderTrack: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  spotifyHeaderArtworkFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.12)",
  },
  spotifyHeaderSongInfo: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
  },
  spotifyHeaderTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    lineHeight: 21,
    fontFamily: "Inter_700Bold",
  },
  spotifyHeaderArtist: {
    color: "rgba(255, 255, 255, 0.65)",
    fontSize: 12.5,
    lineHeight: 16,
    fontFamily: "Inter_500Medium",
    marginTop: 2,
  },
  spotifyHeaderCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0, 0, 0, 0.32)",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  spotifyModalCenterState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 12,
  },
  spotifyModalLoadingText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  spotifyModalEmptyTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
  },

  // Bottom Control Bar matching screenshot
  spotifyBottomBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: IS_IOS ? 38 : 24,
    paddingTop: 12,
    gap: 10,
  },
  spotifyBottomPlayBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  spotifyBottomPlayBtnPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.94 }],
  },
  spotifyBottomSliderWrap: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
  },
  spotifyBottomTimeText: {
    color: "rgba(255, 255, 255, 0.65)",
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    fontVariant: ["tabular-nums"],
    flexShrink: 0,
  },
});

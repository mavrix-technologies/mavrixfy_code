import { playerMorphProgress, playerDockArtworkHidden } from "@/features/player/lib/playerMotion";
import { useAnimatedStyle } from "react-native-reanimated";

export function usePlayerDockMotion(navHeight: number) {
  // Single transform keeps tab bar and seamless backdrop moving in exact 1:1 lockstep.
  const navStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: navHeight * playerMorphProgress.get() }],
  }));
  const coverStyle = useAnimatedStyle(() => ({ opacity: 1 - playerDockArtworkHidden.get() }));
  return { navStyle, coverStyle };
}

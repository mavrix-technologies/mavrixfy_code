import { makeMutable } from "react-native-reanimated";

// Shared with the dock so its motion follows the route on the UI thread.
export const playerMorphProgress = makeMutable(0);
export const playerDockArtworkHidden = makeMutable(0);

export const PLAYER_MORPH_MS = 480;

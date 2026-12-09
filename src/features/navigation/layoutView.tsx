import { View } from "react-native";
import { useStyles } from "./layoutStyles";

export { AppNavBar } from "./AppNavBar";
export {
IOSMiniPlayerOverlay,IOSNativeTabLayout,NativeMiniPlayerOverlay,NativeTabLayout
} from "./IOSMiniBarOverlay";

export function AuthRouteFallback() {
  const styles = useStyles();
  return <View style={styles.authRouteFallback} />;
}

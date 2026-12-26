import { View } from "react-native";
import { useStyles } from "./layoutStyles";

export { AppNavBar } from "./AppNavBar";

export function AuthRouteFallback() {
  const styles = useStyles();
  return <View style={styles.authRouteFallback} />;
}

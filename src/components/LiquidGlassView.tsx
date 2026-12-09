import { createThemedStyles, useAppAppearance } from "@/contexts/AppearanceContext";
import { BlurView,type BlurTint } from "expo-blur";
import { GlassView,isLiquidGlassAvailable,type GlassStyle } from "expo-glass-effect";
import React,{ memo } from "react";
import {
Platform,
StyleSheet,
View,
type StyleProp,
type ViewProps,
type ViewStyle,
} from "react-native";

export interface LiquidGlassViewProps extends ViewProps {
  intensity?: number;
  tint?: BlurTint;
  glassStyle?: GlassStyle;
  borderRadius?: number;
  bordered?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export const LiquidGlassView = memo(function LiquidGlassView({
  intensity = 55,
  tint,
  glassStyle = "regular",
  borderRadius = 14,
  bordered = true,
  style,
  children,
  ...props
}: LiquidGlassViewProps) {
  const styles = useStyles();
  const { scheme } = useAppAppearance();
  const hasLiquidGlass = Platform.OS === "ios" && isLiquidGlassAvailable();

  return (
    <View
      style={[
        styles.container,
        { borderRadius },
        bordered && styles.glassBorder,
        style,
      ]}
      {...props}
    >
      {hasLiquidGlass ? (
        <GlassView
          pointerEvents="none"
          glassEffectStyle={glassStyle}
          colorScheme={scheme}
          style={[StyleSheet.absoluteFill, { borderRadius }]}
        />
      ) : (
        <BlurView
          pointerEvents="none"
          intensity={intensity}
          tint={tint ?? (scheme === "dark" ? "systemMaterialDark" : "systemMaterialLight")}
          blurMethod={Platform.OS === "android" ? "dimezisBlurViewSdk31Plus" : undefined}
          style={[StyleSheet.absoluteFill, { borderRadius }]}
        />
      )}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.glassTintOverlay,
          { borderRadius },
        ]}
      />
      {children}
    </View>
  );
});

export default LiquidGlassView;

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  container: {
    overflow: "hidden",
    position: "relative",
  },
  glassBorder: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.darkMode ? "rgba(255, 255, 255, 0.16)" : "rgba(15, 23, 42, 0.10)",
  },
  glassTintOverlay: {
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.05)" : "rgba(255, 255, 255, 0.24)",
  },
}));

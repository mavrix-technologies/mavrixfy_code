import { useAppColors } from "@/contexts/AppearanceContext";
import { StyleSheet, View } from "react-native";

export default function MavrixfyAiMark({ size = 22 }: { size?: number }) {
  const Colors = useAppColors();
  const eyeSize = Math.max(1.5, size * 0.073);
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.mark, { width: size, height: size, borderRadius: size * 0.35, backgroundColor: Colors.primarySoft }]}
    >
      <View style={[styles.face, {
        width: size * 0.66,
        height: size * 0.46,
        borderRadius: size * 0.18,
        borderWidth: Math.max(1, size * 0.038),
        borderColor: Colors.primary,
        gap: size * 0.12,
      }]}>
        <View style={{ width: eyeSize, height: eyeSize * 1.35, borderRadius: eyeSize, backgroundColor: Colors.primary }} />
        <View style={{ width: eyeSize, height: eyeSize * 1.35, borderRadius: eyeSize, backgroundColor: Colors.primary }} />
      </View>
      <View style={{ position: "absolute", top: size * 0.17, width: Math.max(1, size * 0.038), height: size * 0.12, borderRadius: 2, backgroundColor: Colors.primary }} />
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { alignItems: "center", justifyContent: "center" },
  face: { flexDirection: "row", justifyContent: "center", alignItems: "center" },
});

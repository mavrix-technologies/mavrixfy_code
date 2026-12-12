import { memo, useMemo } from "react";
import { Platform, StyleSheet, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import type { Song } from "@/lib/musicData";
import { getStandByBackdropGeometry, getStandByBackdropPalette } from "./standByLayout";

/** Visuals only: StandBy never creates a media player or changes audio focus. */
export const StandByAmbientBackdrop = memo(function StandByAmbientBackdrop({
  song, accentColor, backgroundColor, width: widthProp, height: heightProp,
}: { song: Song; accentColor?: string; backgroundColor: string; reduceMotion?: boolean; width?: number; height?: number }) {
  const dimensions = useWindowDimensions();
  const width = widthProp ?? dimensions.width;
  const height = heightProp ?? dimensions.height;
  const imageBlurRadius = Platform.OS === "android" ? 36 : 60;
  const { backdropImageStyle } = getStandByBackdropGeometry(width, height);
  const { isLightCover, safeBase, bridgeColors } = getStandByBackdropPalette(backgroundColor, accentColor);
  const coverSource = useMemo(() => (song.coverUrl ? { uri: song.coverUrl } : undefined), [song.coverUrl]);

  return (
    <View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFillObject, { backgroundColor: safeBase }]}>
      {coverSource && (
        <Image
          source={coverSource}
          contentFit="cover"
          blurRadius={imageBlurRadius}
          transition={0}
          style={backdropImageStyle ?? StyleSheet.absoluteFillObject}
        />
      )}
      <BlurView
        intensity={isLightCover ? 22 : 16}
        tint={isLightCover ? "systemUltraThinMaterialDark" : "default"}
        style={StyleSheet.absoluteFillObject}
      />
      <LinearGradient
        colors={bridgeColors}
        locations={[0.30, 0.48, 0.64, 1]}
        start={{ x: 0, y: 0.25 }} end={{ x: 1, y: 0.85 }}
        style={StyleSheet.absoluteFillObject}
      />
    </View>
  );
});

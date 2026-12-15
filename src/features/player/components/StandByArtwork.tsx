import { memo, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, Image as ArtworkImage, LinearGradient as Fade, Mask, Rect, Stop } from "react-native-svg";
import { getStandByArtworkScene } from "./standByMetrics";

/** One edge-to-edge image canvas: a natural-size cover fading into its own blur. */
export const StandByArtwork = memo(function StandByArtwork({ uri, width, height, night }: {
  uri?: string; width: number; height: number; night: boolean;
}) {
  const source = useMemo(() => uri ? { uri } : undefined, [uri]);
  const [intrinsic, setIntrinsic] = useState<{ uri?: string; ratio: number } | null>(null);
  const ratio = intrinsic && intrinsic.uri === uri ? intrinsic.ratio : 1;
  const { imageWidth, fadeWidth, backgroundWidth, backgroundLeft } = getStandByArtworkScene(width, height, ratio);
  return <View testID="standby-canvas" pointerEvents="none" accessible={false} style={styles.canvas}>
    {source && <>
      <Image source={source} contentFit="fill" blurRadius={14} transition={0}
        style={{ position: "absolute", top: 0, left: backgroundLeft, width: backgroundWidth, height }}
        onLoad={event => {
          const { width: originalWidth, height: originalHeight } = event.source;
          if (Number.isFinite(originalWidth) && Number.isFinite(originalHeight) && originalWidth > 0 && originalHeight > 0)
            setIntrinsic({ uri, ratio: originalWidth / originalHeight });
        }} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFillObject}>
        <Defs>
          <Fade id="coverToScene" x1="0" y1="0" x2={String(fadeWidth)} y2="0" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="white" stopOpacity={1} />
            <Stop offset="0.78" stopColor="white" stopOpacity={1} />
            <Stop offset="0.9" stopColor="white" stopOpacity={0.55} />
            <Stop offset="1" stopColor="white" stopOpacity={0} />
          </Fade>
          <Mask id="coverClarity" maskType="alpha" maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}>
            <Rect width={width} height={height} fill="url(#coverToScene)" />
          </Mask>
        </Defs>
        <ArtworkImage href={source} x="0" y="0" width={imageWidth} height={height}
          preserveAspectRatio="xMidYMid meet" mask="url(#coverClarity)" />
      </Svg>
    </>}
    <LinearGradient colors={night ? ["rgba(0,0,0,0.35)", "rgba(0,0,0,0.68)"] : ["rgba(0,0,0,0)", "rgba(0,0,0,0.38)"]}
      start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFillObject} />
  </View>;
});
const styles = StyleSheet.create({ canvas: { ...StyleSheet.absoluteFillObject, overflow: "hidden", backgroundColor: "#171717" } });

import { memo, useEffect, useMemo, useState } from "react";
import { PixelRatio, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Image as ArtworkImage } from "react-native-svg";
import { nativeArtworkAvailable, renderNativeArtwork } from "@/services/artwork/nativeArtwork";
import { getStandByArtworkScene } from "./standByMetrics";

/** iOS renders one registered Core Image composition; older clients retain a bounded fallback. */
export const StandByArtwork = memo(function StandByArtwork({ uri, width, height, night }: {
  uri?: string; width: number; height: number; night: boolean;
}) {
  const source = useMemo(() => uri ? { uri } : undefined, [uri]);
  const [intrinsic, setIntrinsic] = useState({ uri, width: 1, height: 1 });
  if (intrinsic.uri !== uri) setIntrinsic({ uri, width: 1, height: 1 });
  const [rendered, setRendered] = useState<{ request: string; uri: string | null; loaded: boolean } | null>(null);
  const scale = PixelRatio.get();
  const request = JSON.stringify([uri, width, height, scale]);
  const ratio = intrinsic.uri === uri ? intrinsic.width / intrinsic.height : 1;
  const sourceWidth = intrinsic.uri === uri ? intrinsic.width : 1;
  const sourceHeight = intrinsic.uri === uri ? intrinsic.height : 1;
  const { imageWidth, extensionWidth } = getStandByArtworkScene(width, height, ratio);
  const nativeURI = rendered?.request === request ? rendered.uri : null;
  const nativeSource = useMemo(() => nativeURI ? { uri: nativeURI } : undefined, [nativeURI]);
  useEffect(() => {
    if (!uri || !nativeArtworkAvailable || width <= 0 || height <= 0) return;
    let current = true;
    void renderNativeArtwork(uri, width, height, scale, 14).then(result => {
      if (current) setRendered({ request, uri: result, loaded: false });
    });
    return () => { current = false; };
  }, [uri, width, height, scale, request]);
  return <View testID="standby-canvas" pointerEvents="none" accessible={false} style={styles.canvas}>
    {source && !(nativeURI && rendered?.loaded) && <>
      {extensionWidth > 0 && <Svg testID="standby-clamp-fallback" width={extensionWidth} height={height}
        viewBox={`${Math.max(0, sourceWidth - 1)} 0 1 ${sourceHeight}`} preserveAspectRatio="none"
        style={{ position: "absolute", top: 0, left: imageWidth }}>
        <ArtworkImage href={source} width={sourceWidth} height={sourceHeight} preserveAspectRatio="none" />
      </Svg>}
      <Image source={source} contentFit="contain" transition={0} style={{ position: "absolute", top: 0, left: 0, width: imageWidth, height }}
        onLoad={event => {
          const original = event.source;
          if (Number.isFinite(original.width) && Number.isFinite(original.height) && original.width > 0 && original.height > 0)
            setIntrinsic(current => current.uri === uri ? { uri, width: original.width, height: original.height } : current);
        }} />
    </>}
    {nativeSource && <Image testID="standby-native-composite" source={nativeSource} contentFit="fill" transition={0}
      style={StyleSheet.absoluteFillObject}
      onLoad={() => setRendered(current => current?.request === request && current.uri === nativeURI ? { ...current, loaded: true } : current)}
      onError={() => setRendered(current => current?.request === request && current.uri === nativeURI ? { ...current, uri: null, loaded: false } : current)} />}
    <LinearGradient colors={night ? ["rgba(0,0,0,0.35)", "rgba(0,0,0,0.68)"] : ["rgba(0,0,0,0)", "rgba(0,0,0,0.38)"]}
      start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFillObject} />
  </View>;
});
const styles = StyleSheet.create({ canvas: { ...StyleSheet.absoluteFillObject, overflow: "hidden", backgroundColor: "#171717" } });

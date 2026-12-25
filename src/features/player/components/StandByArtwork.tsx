import { memo, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { MusicArtwork } from "@/components/MusicArtwork";
import { useArtworkPalette } from "@/lib/colorExtractor";
import { blendHexColors, colorWithAlpha } from "@/lib/colorMath";
import { youTubeDisplayArtworkUrl } from "@/services/youtube/YouTubeArtwork";

interface StandByArtworkProps {
  uri?: string;
  width: number;
  height: number;
  night: boolean;
  cardSize?: number;
  cardLeft?: number;
  cardTop?: number;
}

/**
 * Simple, original Mavrixfy StandBy canvas:
 * - Song-matched multi-stop ambient gradient derived from the track's artwork palette
 * - Soft blurred atmospheric wash (no Apple Music edge-clamp stretching)
 * - Crisp high-resolution floating rounded album artwork card framed in the left column
 */
export const StandByArtwork = memo(function StandByArtwork({
  uri,
  width,
  height,
  night,
  cardSize,
  cardLeft,
  cardTop,
}: StandByArtworkProps) {
  const palette = useArtworkPalette(uri);
  const ambientSource = useMemo(() => {
    const washUri = uri ? youTubeDisplayArtworkUrl(uri, 320) : "";
    return washUri ? { uri: washUri } : undefined;
  }, [uri]);

  const baseColor = useMemo(
    () => blendHexColors("#0B0D10", palette.background, night ? 0.24 : 0.48),
    [night, palette.background]
  );
  const primaryGlow = useMemo(
    () => colorWithAlpha(palette.accent, night ? 0.22 : 0.42, "rgba(38,225,154,0.22)"),
    [night, palette.accent]
  );
  const secondaryGlow = useMemo(
    () =>
      colorWithAlpha(
        palette.secondaryAccent || palette.muted,
        night ? 0.16 : 0.30,
        "rgba(24,28,34,0.28)"
      ),
    [night, palette.muted, palette.secondaryAccent]
  );

  const landscape = width > height;
  const resolvedSize =
    cardSize ?? Math.round(Math.max(120, Math.min(height * 0.72, width * 0.38, 360)));
  const resolvedLeft = cardLeft ?? Math.round(landscape ? Math.max(24, width * 0.08) : (width - resolvedSize) / 2);
  const baseTop = cardTop ?? Math.round((height - resolvedSize) / 2);
  const resolvedTop = Math.max(16, Math.min(baseTop, height - resolvedSize - 34));
  const radius = Math.round(Math.max(16, Math.min(24, resolvedSize * 0.075)));

  return (
    <View
      testID="standby-canvas"
      pointerEvents="none"
      accessible={false}
      style={[styles.canvas, { backgroundColor: baseColor }]}
    >
      {/* Subtle blurred cover wash for organic depth */}
      {ambientSource ? (
        <Image
          testID="standby-ambient-wash"
          source={ambientSource}
          contentFit="cover"
          blurRadius={75}
          transition={320}
          style={[StyleSheet.absoluteFillObject, { opacity: night ? 0.10 : 0.22 }]}
        />
      ) : null}

      {/* Dynamic song-matched color gradient */}
      <LinearGradient
        colors={[primaryGlow, secondaryGlow, baseColor]}
        locations={[0, 0.52, 1]}
        start={{ x: 0.08, y: 0.12 }}
        end={{ x: 0.92, y: 0.95 }}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Soft dark vignette so controls on the right always stay razor-sharp */}
      <LinearGradient
        colors={
          night
            ? ["rgba(0,0,0,0.42)", "rgba(0,0,0,0.62)", "rgba(0,0,0,0.78)"]
            : ["rgba(0,0,0,0.10)", "rgba(0,0,0,0.28)", "rgba(0,0,0,0.52)"]
        }
        locations={[0, 0.48, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Floating high-res rounded album artwork card */}
      <View
        testID="standby-artwork-card"
        style={[
          styles.cardShadow,
          {
            left: resolvedLeft,
            top: resolvedTop,
            width: resolvedSize,
            height: resolvedSize,
            borderRadius: radius,
            opacity: night ? 0.86 : 1,
          },
        ]}
      >
        <View style={[styles.cardFrame, { borderRadius: radius }]}>
          <MusicArtwork
            testID="standby-artwork-image"
            uri={uri}
            size={resolvedSize}
            transition={260}
            style={styles.cardImage}
            accessibilityLabel="Album artwork"
          />
        </View>
      </View>

      {/* Original subtle brand wordmark centered beneath the artwork card */}
      <View
        testID="standby-brand-label"
        accessible
        accessibilityLabel="Mavrixfy Music"
        style={[
          styles.brand,
          {
            left: resolvedLeft,
            top: resolvedTop + resolvedSize + 10,
            width: resolvedSize,
            opacity: night ? 0.48 : 0.65,
          },
        ]}
      >
        <Text numberOfLines={1} style={styles.brandLabel}>MAVRIXFY MUSIC</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  canvas: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
    backgroundColor: "#0B0D10",
  },
  cardShadow: {
    position: "absolute",
    boxShadow: "0px 18px 32px rgba(0, 0, 0, 0.52)",
  },
  cardFrame: {
    width: "100%",
    height: "100%",
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  cardImage: {
    width: "100%",
    height: "100%",
  },
  brand: {
    position: "absolute",
    height: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  brandLabel: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 9,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1.2,
    textAlign: "center",
  },
});

import { useAppColors } from "@/contexts/AppearanceContext";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Text as SvgText } from "react-native-svg";

const AnimatedLinearGradient = Animated.createAnimatedComponent(SvgLinearGradient);

export interface ThinkingShimmerTextProps {
  text: string;
  fontSize?: number;
  lineHeight?: number;
  fontWeight?: "400" | "500" | "600" | "700";
  variant?: "brand" | "violet";
  style?: StyleProp<TextStyle>;
}

export default function ThinkingShimmerText({
  text,
  fontSize = 14,
  lineHeight = 20,
  fontWeight = "500",
  variant = "violet",
  style,
}: ThinkingShimmerTextProps) {
  const { darkMode, subtext } = useAppColors();
  const [boxWidth, setBoxWidth] = useState(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    sweep.value = 0;
    sweep.value = withRepeat(
      withDelay(450, withTiming(1, { duration: 2800, easing: Easing.inOut(Easing.sin) })),
      -1,
      false
    );
    return () => {
      cancelAnimation(sweep);
    };
  }, [sweep]);

  const span = Math.max(120, boxWidth * 0.85);
  const animatedGradientProps = useAnimatedProps(() => {
    const width = Math.max(160, boxWidth);
    const startX = -span + sweep.value * (width + span);
    return {
      x1: startX,
      x2: startX + span,
    };
  });

  const baseColor = subtext;
  const stops =
    variant === "brand"
      ? [
          { id: "start", offset: "0%", color: baseColor },
          { id: "blue", offset: "25%", color: "#007BFF" },
          { id: "teal", offset: "50%", color: "#00E8C6" },
          { id: "lime", offset: "75%", color: "#C8F700" },
          { id: "end", offset: "100%", color: baseColor },
        ]
      : darkMode
        ? [
            { id: "start", offset: "0%", color: baseColor },
            { id: "violet", offset: "33%", color: "#C4B5FD" },
            { id: "sky", offset: "67%", color: "#38BDF8" },
            { id: "end", offset: "100%", color: baseColor },
          ]
        : [
            { id: "start", offset: "0%", color: baseColor },
            { id: "violet", offset: "33%", color: "#7C3AED" },
            { id: "sky", offset: "67%", color: "#0EA5E9" },
            { id: "end", offset: "100%", color: baseColor },
          ];

  const baselineY = Math.round(lineHeight * 0.76);

  return (
    <View
      style={styles.wrap}
      onLayout={(e) => {
        const w = Math.ceil(e.nativeEvent.layout.width);
        if (w > 0 && w !== boxWidth) setBoxWidth(w);
      }}
    >
      <Text
        style={[
          { fontSize, lineHeight, fontWeight, color: baseColor },
          style,
          boxWidth > 0 && styles.hiddenMeasure,
        ]}
        numberOfLines={1}
      >
        {text}
      </Text>

      {boxWidth > 0 ? (
        <Svg
          width={boxWidth}
          height={lineHeight}
          viewBox={`0 0 ${boxWidth} ${lineHeight}`}
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <AnimatedLinearGradient
              id="thinkingTextGrad"
              gradientUnits="userSpaceOnUse"
              y1={0}
              y2={0}
              animatedProps={animatedGradientProps}
            >
              {stops.map((stop) => (
                <Stop
                  key={stop.id}
                  offset={stop.offset}
                  stopColor={stop.color}
                />
              ))}
            </AnimatedLinearGradient>
          </Defs>
          <SvgText
            x={0}
            y={baselineY}
            fill="url(#thinkingTextGrad)"
            fontSize={fontSize}
            fontWeight={fontWeight}
          >
            {text}
          </SvgText>
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: "flex-start",
    justifyContent: "center",
  },
  hiddenMeasure: {
    opacity: 0,
  },
});

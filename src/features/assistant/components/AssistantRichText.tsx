import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { LiquidGlassView } from "@/components/LiquidGlassView";
import { useAppAppearance } from "@/contexts/AppearanceContext";
import type { AiChatStage } from "@/services/ai/musicAssistantClient";
import { useAiAssistantStyles as useStyles } from "../styles/aiAssistantStyles";
import { AI_BEAM_DARK, AI_BEAM_LIGHT, AI_INNER_DARK, AI_INNER_LIGHT, THINKING_PHASES } from "./assistantRichTextConstants";
import ThinkingShimmerText from "./ThinkingShimmerText";
import VoiceOrb from "./VoiceOrb";

export function AiSparkleAvatar({ size = 28, spinning = false }: { size?: number; spinning?: boolean }) {
  const { scheme } = useAppAppearance();
  const isDark = scheme === "dark";
  const orbitDeg = useSharedValue(0);

  useEffect(() => {
    if (!spinning) {
      orbitDeg.value = 0;
      return;
    }
    orbitDeg.value = withRepeat(
      withTiming(360, { duration: 3600, easing: Easing.linear }),
      -1,
      false
    );
  }, [orbitDeg, spinning]);

  const orbitStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${orbitDeg.value}deg` }],
  }));

  const innerSize = size - 3;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        padding: 1.5,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: isDark ? "rgba(255,255,255,0.10)" : "rgba(109,40,217,0.14)",
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            width: size * 2,
            height: size * 2,
          },
          orbitStyle,
        ]}
      >
        <LinearGradient
          colors={isDark ? AI_BEAM_DARK : AI_BEAM_LIGHT}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ width: size * 2, height: size * 2 }}
        />
      </Animated.View>
      <LinearGradient
        colors={isDark ? AI_INNER_DARK : AI_INNER_LIGHT}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          width: innerSize,
          height: innerSize,
          borderRadius: innerSize / 2,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <VoiceOrb
          phase={spinning ? "thinking" : "idle"}
          active={spinning}
          size={Math.round(size * 0.68)}
        />
      </LinearGradient>
    </View>
  );
}

const STAGE_LABELS: Record<AiChatStage, string> = {
  "checking-catalog": "Checking Mavrixfy catalog…",
  thinking: "AI is thinking…",
  "searching-google": "Searching Google for fresh picks…",
  "checking-chart": "Checking live charts…",
  "matching-tracks": "Matching playable tracks…",
};

export function AiThinkingBubble({ stage, onStop }: { stage?: AiChatStage; onStop: () => void }) {
  const styles = useStyles();
  const [phaseIdx, setPhaseIdx] = useState(0);

  useEffect(() => {
    if (stage && stage !== "thinking") return;
    const interval = setInterval(() => {
      setPhaseIdx((prev) => (prev + 1) % THINKING_PHASES.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [stage]);

  const label = stage && stage !== "thinking"
    ? STAGE_LABELS[stage]
    : THINKING_PHASES[phaseIdx];

  return (
    <View style={styles.thinkingRow} accessibilityLiveRegion="polite">
      <VoiceOrb phase="thinking" active size={20} />
      <View style={styles.thinkingContent}>
        <ThinkingShimmerText
          text={label}
          fontSize={14}
          lineHeight={20}
          fontWeight="500"
          variant="violet"
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Stop generating"
        onPress={onStop}
        style={({ pressed }) => [styles.stopPill, pressed && styles.pressedSurface]}
        hitSlop={6}
      >
        <LiquidGlassView pointerEvents="none" borderRadius={999} glassStyle="clear" intensity={28} style={StyleSheet.absoluteFill} />
        <Text style={styles.stopPillText}>Stop</Text>
      </Pressable>
    </View>
  );
}

function renderInlineMarkdown(line: string, boldStyle: object, codeStyle: object): React.ReactNode[] {
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  const seen = new Map<string, number>();
  return tokens.map((part) => {
    const count = (seen.get(part) ?? 0) + 1;
    seen.set(part, count);
    const tokenKey = `${part}#${count}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <Text key={tokenKey} style={boldStyle}>{part.slice(2, -2)}</Text>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <Text key={tokenKey} style={codeStyle}>{part.slice(1, -1)}</Text>;
    }
    return part;
  });
}

export function MarkdownText({ text, style, boldStyle, headingStyle, codeStyle }: {
  text: string;
  style: object;
  boldStyle: object;
  headingStyle: object;
  codeStyle: object;
}) {
  const lines = text.split(/\r?\n/);
  const seenLines = new Map<string, number>();
  return (
    <View style={{ flex: 1, gap: 4 }}>
      {lines.map((rawLine) => {
        const line = rawLine.trim();
        const count = (seenLines.get(line) ?? 0) + 1;
        seenLines.set(line, count);
        const lineKey = `${line}#${count}`;
        if (!line) return <View key={lineKey} style={{ height: 4 }} />;
        const headingMatch = /^#{1,3}\s+(.+)$/.exec(line);
        if (headingMatch) {
          return (
            <Text key={lineKey} selectable style={[style, headingStyle]}>
              {renderInlineMarkdown(headingMatch[1], boldStyle, codeStyle)}
            </Text>
          );
        }
        const bulletMatch = /^[-*•]\s+(.+)$/.exec(line);
        if (bulletMatch) {
          return (
            <Text key={lineKey} selectable style={style}>
              {"•  "}{renderInlineMarkdown(bulletMatch[1], boldStyle, codeStyle)}
            </Text>
          );
        }
        return (
          <Text key={lineKey} selectable style={style}>
            {renderInlineMarkdown(line, boldStyle, codeStyle)}
          </Text>
        );
      })}
    </View>
  );
}

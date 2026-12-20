import { LiquidGlassView } from "@/components/LiquidGlassView";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import type { AiMusicPlan } from "@/services/ai/musicAssistantClient";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";

export default function AssistantSources({ plan }: { plan: AiMusicPlan }) {
  const Colors = useAppColors();
  const styles = useStyles();
  const [expanded, setExpanded] = useState(false);
  if (!plan.sources?.length) return null;
  const checkedAt = Date.parse(plan.searchedAt ?? "");
  const checkedTime = Number.isFinite(checkedAt)
    ? new Date(checkedAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : undefined;
  const sourceLabel = plan.liveProvider === "google" ? "Google Search"
    : plan.liveProvider === "india-charts" ? "India music charts" : "Apple Music chart";
  const durationLabel = plan.searchDurationMs === undefined ? undefined
    : plan.searchDurationMs < 1000 ? "Fetched in <1 s"
      : `Fetched in ${(plan.searchDurationMs / 1000).toFixed(1)} s`;

  return (
    <LiquidGlassView borderRadius={14} glassStyle="clear" intensity={28} style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(value => !value)}
        style={({ pressed }) => [styles.summary, pressed && styles.pressed]}
      >
        <Ionicons name={plan.liveProvider === "google" ? "search-outline" : "stats-chart-outline"} size={17} color={Colors.primary} />
        <View style={styles.summaryText}>
          <Text style={styles.sourceLabel}>{sourceLabel}</Text>
          <Text style={styles.checked}>{checkedTime ? `Checked ${checkedTime} · ` : ""}{plan.sources.length} {plan.sources.length === 1 ? "source" : "sources"}</Text>
        </View>
        <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={15} color={Colors.subtext} />
      </Pressable>
      {expanded ? (
        <View style={styles.details}>
          {durationLabel ? <Text style={[styles.checked, styles.duration]}>{durationLabel}</Text> : null}
          {plan.searchQueries?.length ? (
            <View style={styles.queries}>
              <Text style={styles.sourceLabel}>Search queries</Text>
              {(() => {
                const seenQueries = new Map<string, number>();
                return plan.searchQueries.map((query) => {
                  const count = (seenQueries.get(query) ?? 0) + 1;
                  seenQueries.set(query, count);
                  const queryKey = count === 1 ? query : `${query}#${count}`;
                  return <Text key={queryKey} selectable style={styles.checked}>{query}</Text>;
                });
              })()}
            </View>
          ) : null}
          {(() => {
            const seenUrls = new Map<string, number>();
            return plan.sources.map((source, index) => {
              const count = (seenUrls.get(source.url) ?? 0) + 1;
              seenUrls.set(source.url, count);
              const sourceKey = count === 1 ? source.url : `${source.url}#${count}`;
              return (
                <Pressable
                  key={sourceKey}
                  accessibilityRole="link"
                  accessibilityLabel={`Source ${index + 1}: ${source.title}`}
                  onPress={() => { void Linking.openURL(source.url).catch(() => undefined); }}
                  style={({ pressed }) => [styles.link, pressed && styles.pressed]}
                >
                  <Text style={styles.sourceNumber}>{index + 1}</Text>
                  <Text style={styles.label}>{source.title}</Text>
                  <Ionicons name="open-outline" size={14} color={Colors.subtext} />
                </Pressable>
              );
            });
          })()}
        </View>
      ) : null}
      {plan.liveProvider === "google" && plan.searchSuggestions && Platform.OS !== "web" ? (
        <View style={styles.googleSuggestions}>
          <WebView
            accessibilityLabel="Google Search suggestions"
            source={{ html: plan.searchSuggestions }}
            originWhitelist={["*"]}
            javaScriptEnabled={false}
            allowFileAccess={false}
            allowFileAccessFromFileURLs={false}
            allowUniversalAccessFromFileURLs={false}
            setSupportMultipleWindows={false}
            onShouldStartLoadWithRequest={request => {
              if (request.url === "about:blank") return true;
              try {
                const url = new URL(request.url);
                if (url.origin === "https://www.google.com" && url.pathname === "/search") {
                  void Linking.openURL(url.href).catch(() => undefined);
                }
              } catch { /* Invalid suggestion link. */ }
              return false;
            }}
            style={styles.webView}
          />
        </View>
      ) : null}
    </LiquidGlassView>
  );
}

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  card: { borderRadius: 14, backgroundColor: "transparent", overflow: "hidden" },
  summary: { flexDirection: "row", alignItems: "center", minHeight: 48, padding: 10, gap: 9 },
  summaryText: { flex: 1, gap: 2 },
  details: { paddingHorizontal: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.cardBorder },
  queries: { paddingTop: 9, paddingBottom: 4, gap: 4 },
  duration: { paddingTop: 8 },
  link: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: 7 },
  label: { flex: 1, fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.text },
  sourceNumber: { minWidth: 16, fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.primary },
  sourceLabel: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.text },
  checked: { fontFamily: "Inter_400Regular", fontSize: 12, lineHeight: 17, color: Colors.subtext },
  googleSuggestions: { width: "100%", height: 70 },
  webView: { flex: 1, backgroundColor: "transparent" },
  pressed: { opacity: 0.7 },
}));

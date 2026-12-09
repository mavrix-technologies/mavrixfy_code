import { createThemedStyles } from "@/contexts/AppearanceContext";
import { Linking, Platform, StyleSheet, Text, View } from "react-native";

const INLINE = /(`[^`]+?`|\*\*[^\n]+?\*\*|__[^\n]+?__|\*[^*\n]+?\*|\[\d+\])/gu;

export function AssistantResponseText({ text, citations }: { text: string; citations?: readonly { title: string; url: string }[] }) {
  const styles = useStyles();
  const inline = (value: string) => {
    const seen = new Map<string, number>();
    return value.split(INLINE).filter(Boolean).map((part) => {
      const count = (seen.get(part) ?? 0) + 1;
      seen.set(part, count);
      const tokenKey = `${part}#${count}`;
      if (part.startsWith("`") && part.endsWith("`")) {
        return <Text key={tokenKey} style={styles.code}>{part.slice(1, -1)}</Text>;
      }
      if ((part.startsWith("**") && part.endsWith("**")) || (part.startsWith("__") && part.endsWith("__"))) {
        return <Text key={tokenKey} style={styles.strong}>{part.slice(2, -2)}</Text>;
      }
      if (part.startsWith("*") && part.endsWith("*")) {
        return <Text key={tokenKey} style={styles.emphasis}>{part.slice(1, -1)}</Text>;
      }
      const number = /^\[(\d+)\]$/u.exec(part)?.[1];
      const source = number ? citations?.[Number(number) - 1] : undefined;
      if (source) {
        return (
          <Text key={tokenKey} accessibilityRole="link" accessibilityLabel={`Source ${number}: ${source.title}`}
            onPress={() => { void Linking.openURL(source.url).catch(() => {}); }} style={styles.citation}>
            {part}
          </Text>
        );
      }
      return part;
    });
  };

  return (
    <View style={styles.body}>
      {text.trim().split(/\n[\t ]*\n+/u).map((paragraph, paragraphIndex) => (
        <View key={paragraphIndex} style={styles.paragraph}>
          {paragraph.split(/\r?\n/u).map((line, lineIndex) => {
            const heading = /^#{1,4}\s+(.+)$/u.exec(line);
            if (heading) {
              return <Text key={lineIndex} selectable accessibilityRole="header" style={styles.heading}>{inline(heading[1])}</Text>;
            }
            const list = /^\s*(\d+[.)]|[-*•])\s+(.+)$/u.exec(line);
            if (list) {
              const marker = /^\d/u.test(list[1]) ? list[1] : "•";
              return (
                <View key={lineIndex} style={styles.listRow}>
                  <Text style={[styles.text, styles.marker]}>{marker}</Text>
                  <Text selectable style={[styles.text, styles.item]}>{inline(list[2])}</Text>
                </View>
              );
            }
            return <Text key={lineIndex} selectable style={styles.text}>{inline(line)}</Text>;
          })}
        </View>
      ))}
    </View>
  );
}

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  body: { gap: 12 },
  paragraph: { gap: 4 },
  text: { fontFamily: "Inter_400Regular", fontSize: 15, lineHeight: 23, color: Colors.text },
  heading: { fontFamily: "Inter_700Bold", fontSize: 16, lineHeight: 24, color: Colors.text },
  listRow: { flexDirection: "row", alignItems: "flex-start", gap: 7 },
  marker: { minWidth: 23, color: Colors.subtext, fontVariant: ["tabular-nums"] },
  item: { flex: 1 },
  strong: { fontFamily: "Inter_700Bold" },
  emphasis: { fontStyle: "italic" },
  citation: { color: Colors.primary, fontFamily: "Inter_600SemiBold" },
  code: { fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", backgroundColor: Colors.surface },
}));

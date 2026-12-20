import React, { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { AiTrace } from "@/services/ai/musicAssistantClient";

type Row = { ms: number; label: string; detail: string };
export type TraceHandle = { start: () => AiTrace; reset: () => void; stop: () => void };

function clean(value: string) {
  return value.slice(0, 4000)
    .replace(/Bearer\s+\S+|AIza[\w-]{20,}|eyJ[\w-]+\.[\w-]+\.[\w-]+/gi, "[redacted]")
    .replace(/[\w.%+-]+@[\w.-]+\.[a-z]{2,}|\+\d(?:[ .()-]*\d){7,14}/gi, "[contact]");
}

// Keep the current text request in memory, separate from saved messages and model context.
export default forwardRef<TraceHandle>(function AssistantTrace(_, ref) {
  const [rows, setRows] = useState<Row[]>([]);
  const [open, setOpen] = useState(true);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const follow = useRef(true);
  const current = useRef<AiTrace | null>(null);
  useImperativeHandle(ref, () => ({
    start() {
      const start = Date.now();
      follow.current = true;
      setRows([]);
      const append: AiTrace = (label, detail) => {
        if (current.current !== append) return;
        const row = { ms: Date.now() - start, label: clean(label), detail: clean(detail) };
        setRows(prev => [...prev.slice(-199), row]);
      };
      current.current = append;
      return append;
    },
    reset() { current.current = null; setRows([]); },
    stop() { current.current?.("Stopped", "Request cancelled"); current.current = null; },
  }), []);
  const latest = rows[rows.length - 1];
  return (
    <View style={s.panel}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
        onPress={() => { follow.current = true; setOpen(value => !value); }} style={s.header}>
        <Ionicons name="terminal-outline" size={17} color="#76E6C0" />
        <Text style={s.title}>Mav AI debug</Text>
        <Text style={s.status} numberOfLines={1}>{latest ? latest.label : "Send a text prompt"}</Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={15} color="#BAC6DA" />
      </Pressable>
      {open && latest && (
        <ScrollView ref={scroll} style={s.timeline} keyboardShouldPersistTaps="handled"
          onScrollBeginDrag={() => { follow.current = false; }}
          onScrollEndDrag={({ nativeEvent: e }) => {
            follow.current = e.contentOffset.y + e.layoutMeasurement.height >= e.contentSize.height - 16;
          }}
          onContentSizeChange={() => { if (follow.current) scroll.current?.scrollToEnd({ animated: false }); }}>
          {rows.map((row, i) => (
            <View key={i} style={s.row}>
              <Text style={s.time}>{(row.ms / 1000).toFixed(2)}s</Text>
              <View style={s.body}>
                <Text style={s.label}>{row.label}</Text>
                <Text selectable style={s.detail}>{row.detail}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
});

const mono = Platform.OS === "ios" ? "Menlo" : "monospace";
const s = StyleSheet.create({
  panel: { marginHorizontal: 14, marginVertical: 4, maxHeight: "38%", backgroundColor: "#101722", borderColor: "#304055", borderWidth: 1, borderRadius: 14, overflow: "hidden" },
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, minHeight: 42 },
  title: { color: "#F1F5FA", fontWeight: "700", fontSize: 14 },
  status: { color: "#76E6C0", fontSize: 12, flex: 1, textAlign: "right" },
  timeline: { flexGrow: 0, maxHeight: 240 },
  row: { flexDirection: "row", paddingVertical: 7, paddingHorizontal: 12, borderTopColor: "#273344", borderTopWidth: StyleSheet.hairlineWidth },
  time: { width: 63, color: "#94A8C3", fontFamily: mono, fontSize: 11, lineHeight: 18 },
  body: { flex: 1 },
  label: { color: "#B8D4FF", fontSize: 13, fontWeight: "600", lineHeight: 18 },
  detail: { color: "#E1E7F0", fontSize: 12, lineHeight: 18, fontFamily: mono },
});

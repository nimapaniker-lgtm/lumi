import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { api } from "../src/api";
import { colors, fontFamily } from "../src/theme";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = [
  "Explain quadratic equations in simple words",
  "How do I find a good Math tuition centre?",
  "Give me 5 quick exam tips",
  "How do I pay fees in Lumiqo?",
];

export default function ChatBot() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: "Hi! I'm Lumi, your study buddy & app guide. Ask me anything — homework concepts, exam tips, or how Lumiqo works ✨" },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  }, [messages.length]);

  const send = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || busy) return;
    Haptics.selectionAsync().catch(() => {});
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const r: any = await api.chatbot(text, next.slice(0, -1));
      setMessages([...next, { role: "assistant", content: r.reply || "..." }]);
    } catch (e: any) {
      setMessages([...next, { role: "assistant", content: "Hmm, I couldn't reach the AI brain. Please try again." }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <Stack.Screen options={{ headerShown: false }} />
      <LinearGradient colors={[colors.navy3, colors.navy]} style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.icBtn} testID="bot-back">
          <Ionicons name="chevron-back" size={20} color={colors.lavender} />
        </TouchableOpacity>
        <LinearGradient colors={[colors.violet, colors.gold]} style={styles.avatar}>
          <Text style={{ fontSize: 18 }}>✨</Text>
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>AI ASSISTANT • LUMI</Text>
          <Text style={styles.title}>Study buddy</Text>
        </View>
      </LinearGradient>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={0}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ padding: 16, paddingBottom: 16 }}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map((m, i) => (
            <View key={i} style={[styles.bubble, m.role === "user" ? styles.bubUser : styles.bubBot]}>
              {m.role === "assistant" && <Text style={styles.botBadge}>LUMI</Text>}
              <Text style={[styles.bubTxt, m.role === "user" && { color: colors.ivory }]}>{m.content}</Text>
            </View>
          ))}
          {busy && (
            <View style={[styles.bubble, styles.bubBot, { flexDirection: "row", alignItems: "center", gap: 8 }]}>
              <ActivityIndicator size="small" color={colors.gold} />
              <Text style={styles.bubTxt}>Thinking…</Text>
            </View>
          )}
          {messages.length <= 1 && (
            <View style={{ marginTop: 12, gap: 8 }}>
              <Text style={styles.suggestLbl}>TRY ASKING</Text>
              {SUGGESTIONS.map((s) => (
                <TouchableOpacity key={s} onPress={() => send(s)} style={styles.suggestChip} testID={`sug-${s.slice(0, 8)}`}>
                  <Ionicons name="sparkles" size={12} color={colors.gold} />
                  <Text style={styles.suggestTxt}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>

        <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask Lumi anything…"
            placeholderTextColor={colors.muted}
            style={styles.input}
            onSubmitEditing={() => send()}
            returnKeyType="send"
            testID="bot-input"
          />
          <TouchableOpacity onPress={() => send()} style={[styles.sendBtn, (!input.trim() || busy) && { opacity: 0.4 }]} disabled={!input.trim() || busy} testID="bot-send">
            <Ionicons name="send" size={18} color={colors.ivory} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingBottom: 14, gap: 12 },
  icBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.navy2, alignItems: "center", justifyContent: "center" },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  eyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 9, letterSpacing: 2 },
  title: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 18, marginTop: 2 },
  bubble: { maxWidth: "85%", paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, marginBottom: 10 },
  bubUser: { alignSelf: "flex-end", backgroundColor: colors.violet, borderBottomRightRadius: 4 },
  bubBot: { alignSelf: "flex-start", backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: 4 },
  botBadge: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 9, letterSpacing: 2, marginBottom: 4 },
  bubTxt: { color: colors.ivory, fontFamily: fontFamily.sans, fontSize: 13, lineHeight: 19 },
  suggestLbl: { fontFamily: fontFamily.mono, color: colors.muted, fontSize: 9, letterSpacing: 2, marginBottom: 4 },
  suggestChip: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 12, backgroundColor: "rgba(212,168,67,0.08)", borderWidth: 1, borderColor: colors.border },
  suggestTxt: { color: colors.lavender, fontFamily: fontFamily.sansMed, fontSize: 12, flex: 1 },
  inputBar: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.navy2 },
  input: { flex: 1, color: colors.ivory, fontFamily: fontFamily.sans, fontSize: 14, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.navy3, borderWidth: 1, borderColor: colors.border },
  sendBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
});

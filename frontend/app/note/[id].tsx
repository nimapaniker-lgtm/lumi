import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/api";
import { Field } from "../../src/Field";
import { colors, fontFamily } from "../../src/theme";

export default function NoteDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [note, setNote] = useState<any>(null);

  useEffect(() => { if (id) api.getNote(String(id)).then(setNote).catch(() => {}); }, [id]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={20} color={colors.lavender} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>{note?.subject || ""}</Text>
          <Text style={styles.title}>{note?.title || "Note"}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        {note?.chapter ? <Text style={styles.chapter}>Chapter: {note.chapter}</Text> : null}
        {note?.body ? <Text style={styles.body}>{note.body}</Text> : null}
        {note?.file_b64 ? <Text style={styles.file}>📎 {note.file_name || "Attached file"} ({Math.round((note.file_b64.length * 3) / 4 / 1024)} KB)</Text> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.navy2, alignItems: "center", justifyContent: "center" },
  eyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 10, letterSpacing: 2 },
  title: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 22, marginTop: 2 },
  chapter: { color: colors.lavender, fontFamily: fontFamily.sansMed, fontSize: 13, marginBottom: 12 },
  body: { color: colors.ivory, fontFamily: fontFamily.sans, fontSize: 14, lineHeight: 22 },
  file: { color: colors.gold, fontFamily: fontFamily.mono, fontSize: 12, marginTop: 16 },
});

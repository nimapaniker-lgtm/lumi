import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/api";
import { Field } from "../../src/Field";
import { Button } from "../../src/Button";
import { colors, fontFamily } from "../../src/theme";

export default function ReviewWrite() {
  const { centreId } = useLocalSearchParams<{ centreId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async () => {
    setBusy(true); setErr("");
    try {
      await api.createReview({ centre_id: centreId, rating, comment });
      router.back();
    } catch (e: any) { setErr(e.message || "Failed"); }
    finally { setBusy(false); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back}>
          <Ionicons name="close" size={20} color={colors.lavender} />
        </TouchableOpacity>
        <Text style={styles.title}>Write a review</Text>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
          <Text style={styles.eyebrow}>RATE YOUR EXPERIENCE</Text>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 14, marginBottom: 18 }}>
            {[1,2,3,4,5].map((n) => (
              <TouchableOpacity key={n} onPress={() => setRating(n)} testID={`star-${n}`}>
                <Ionicons name={n <= rating ? "star" : "star-outline"} size={36} color={colors.gold} />
              </TouchableOpacity>
            ))}
          </View>
          <Field label="Your review" testID="review-comment" value={comment} onChangeText={setComment} placeholder="What did you like? Be specific." multiline numberOfLines={5} style={{ height: 120, textAlignVertical: "top" }} />
          {err ? <Text style={{ color: colors.red }}>{err}</Text> : null}
          <Button title="Post Review" onPress={submit} loading={busy} testID="review-submit" />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 6 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.navy2, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 22 },
  eyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 10, letterSpacing: 2 },
});

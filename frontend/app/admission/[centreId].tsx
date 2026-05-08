import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform, Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { api } from "../../src/api";
import { Field } from "../../src/Field";
import { Button } from "../../src/Button";
import { useAuth } from "../../src/auth";
import { colors, fontFamily, CLASSES } from "../../src/theme";

export default function AdmissionRequest() {
  const { centreId } = useLocalSearchParams<{ centreId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [centre, setCentre] = useState<any>(null);
  const [studentName, setStudentName] = useState(user?.name || "");
  const [classLevel, setClassLevel] = useState("");
  const [subjects, setSubjects] = useState("");
  const [contact, setContact] = useState("");
  const [parentEmail, setParentEmail] = useState(user?.email || "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<any>(null);
  const [err, setErr] = useState("");

  useEffect(() => { if (centreId) api.getCentre(String(centreId)).then(setCentre).catch(() => {}); }, [centreId]);

  const submit = async () => {
    if (!studentName.trim() || !classLevel) { setErr("Name and class are required"); return; }
    setBusy(true); setErr("");
    try {
      const r = await api.requestAdmission({
        centre_id: centreId, student_name: studentName.trim(),
        class_level: classLevel, subjects: subjects.split(",").map(s => s.trim()).filter(Boolean),
        contact, parent_email: parentEmail, note,
      });
      setDone(r);
    } catch (e: any) { setErr(e.message || "Failed"); }
    finally { setBusy(false); }
  };

  if (!centre) return <View style={{ flex: 1, backgroundColor: colors.navy }} />;

  if (done) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.navy, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <LinearGradient colors={[colors.violet, colors.gold]} style={styles.checkCircle}>
          <Ionicons name="checkmark" size={36} color={colors.ivory} />
        </LinearGradient>
        <Text style={styles.doneTitle}>Request submitted!</Text>
        <Text style={styles.doneBody}>Your admission request to {centre.name} is pending review. You'll get a notification once it's accepted.</Text>
        <Button title="Done" onPress={() => router.replace(user ? "/(customer)/bookings" : "/(customer)/browse")} testID="adm-done" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back} testID="adm-back"><Ionicons name="close" size={20} color={colors.lavender} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>ADMISSION • {centre.name}</Text>
          <Text style={styles.title}>Request Admission</Text>
        </View>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
          <Text style={styles.helper}>Submit a quick request — the institute will review and respond. You'll receive a parent login if accepted.</Text>
          <Field label="Student Name *" testID="adm-name" value={studentName} onChangeText={setStudentName} />
          <Text style={styles.miniLbl}>Class *</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
            {CLASSES.map((c) => (
              <TouchableOpacity key={c} onPress={() => setClassLevel(c)} style={[styles.chip, classLevel === c && styles.chipActive]} testID={`adm-cls-${c}`}>
                <Text style={[styles.chipTxt, classLevel === c && { color: colors.ivory }]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Field label="Subjects of interest (comma)" testID="adm-subjects" value={subjects} onChangeText={setSubjects} placeholder="Math, Physics" />
          <Field label="Contact" testID="adm-contact" value={contact} onChangeText={setContact} keyboardType="phone-pad" />
          <Field label="Parent Email (for login)" testID="adm-email" value={parentEmail} onChangeText={setParentEmail} keyboardType="email-address" autoCapitalize="none" />
          <Field label="Note (optional)" testID="adm-note" value={note} onChangeText={setNote} multiline numberOfLines={3} style={{ height: 80, textAlignVertical: "top" }} />
          {err ? <Text style={{ color: colors.red, marginBottom: 8 }}>{err}</Text> : null}
          <Button title="Submit Request" onPress={submit} loading={busy} variant="gold" testID="adm-submit" />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.navy2, alignItems: "center", justifyContent: "center" },
  eyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 9, letterSpacing: 2 },
  title: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 22, marginTop: 2 },
  helper: { color: colors.muted2, fontFamily: fontFamily.sans, fontSize: 13, marginBottom: 16, lineHeight: 18 },
  miniLbl: { fontFamily: fontFamily.mono, color: colors.muted, fontSize: 10, letterSpacing: 2, textTransform: "uppercase", marginBottom: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.navy2 },
  chipActive: { backgroundColor: colors.violet, borderColor: colors.violet },
  chipTxt: { color: colors.muted2, fontFamily: fontFamily.sansMed, fontSize: 11 },
  checkCircle: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  doneTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 24, marginBottom: 10 },
  doneBody: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 14, lineHeight: 20, textAlign: "center", marginBottom: 24 },
});

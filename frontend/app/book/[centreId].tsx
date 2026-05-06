import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, KeyboardAvoidingView, Platform } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { api } from "../../src/api";
import { Button } from "../../src/Button";
import { Field } from "../../src/Field";
import { useAuth } from "../../src/auth";
import { colors, fontFamily } from "../../src/theme";

export default function BookingFlow() {
  const { centreId } = useLocalSearchParams<{ centreId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [step, setStep] = useState(0);
  const [centre, setCentre] = useState<any>(null);
  const [subject, setSubject] = useState("");
  const [classLevel, setClassLevel] = useState("");
  const [batchId, setBatchId] = useState("");
  const [studentName, setStudentName] = useState(user?.name || "");
  const [contact, setContact] = useState("");
  const [parentEmail, setParentEmail] = useState(user?.email || "");
  const [date, setDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (centreId) api.getCentre(String(centreId)).then(setCentre).catch(() => {});
  }, [centreId]);

  const steps = ["Subject", "Class", "Batch", "Details", "Review"];
  const next = () => { Haptics.selectionAsync().catch(() => {}); setStep((s) => Math.min(s + 1, steps.length - 1)); };
  const prev = () => setStep((s) => Math.max(s - 1, 0));

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await api.createBooking({
        centre_id: centreId,
        student_name: studentName,
        contact,
        parent_email: parentEmail,
        subject,
        class_level: classLevel,
        batch_id: batchId,
        date,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setConfirm(res);
    } catch (e: any) {
      setError(e.message || "Booking failed");
    } finally {
      setBusy(false);
    }
  };

  if (!centre) return <View style={{ flex: 1, backgroundColor: colors.navy }} />;

  const subjects = (centre.subjects?.length ? centre.subjects : ["Mathematics", "Physics", "Chemistry", "English"]) as string[];
  const classes = (centre.classes?.length ? centre.classes : ["8th Std", "9th Std", "10th Std", "11th Std", "12th Std"]) as string[];
  const batches = centre.batches || [];

  const canNext = (
    (step === 0 && !!subject) ||
    (step === 1 && !!classLevel) ||
    (step === 2 && (!!batchId || batches.length === 0)) ||
    (step === 3 && !!studentName && !!contact)
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back} testID="book-back">
          <Ionicons name="close" size={20} color={colors.lavender} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>BOOKING • {centre.name}</Text>
          <Text style={styles.stepLabel}>{steps[step]}</Text>
        </View>
      </View>

      <View style={styles.progressBar}>
        {steps.map((_, i) => (
          <View key={i} style={[styles.progressSeg, i <= step && styles.progressSegActive]} />
        ))}
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {step === 0 && (
            <Section title="Choose subject" subtitle="Pick the one you want to learn">
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                {subjects.map((s) => (
                  <TouchableOpacity key={s} testID={`subj-${s}`} onPress={() => setSubject(s)} style={[styles.option, subject === s && styles.optionActive]}>
                    <Ionicons name={subject === s ? "checkmark-circle" : "ellipse-outline"} size={16} color={subject === s ? colors.gold : colors.muted} />
                    <Text style={[styles.optTxt, subject === s && { color: colors.ivory }]}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Section>
          )}

          {step === 1 && (
            <Section title="Choose class" subtitle="Standard/grade you are studying in">
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                {classes.map((c) => (
                  <TouchableOpacity key={c} testID={`cls-${c}`} onPress={() => setClassLevel(c)} style={[styles.option, classLevel === c && styles.optionActive]}>
                    <Ionicons name={classLevel === c ? "checkmark-circle" : "ellipse-outline"} size={16} color={classLevel === c ? colors.gold : colors.muted} />
                    <Text style={[styles.optTxt, classLevel === c && { color: colors.ivory }]}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Section>
          )}

          {step === 2 && (
            <Section title="Select a batch" subtitle="Available class slots">
              {batches.length === 0 ? (
                <Text style={{ color: colors.muted2 }}>No specific batch — the centre will assign one after confirmation.</Text>
              ) : (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                  {batches.map((b: any) => (
                    <TouchableOpacity key={b.id} testID={`batch-${b.id}`} onPress={() => setBatchId(b.id)} style={[styles.option, batchId === b.id && styles.optionActive]}>
                      <Ionicons name="time" size={14} color={batchId === b.id ? colors.gold : colors.muted} />
                      <Text style={[styles.optTxt, batchId === b.id && { color: colors.ivory }]}>{b.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </Section>
          )}

          {step === 3 && (
            <Section title="Your contact" subtitle="So the centre can reach you">
              <Field label="Student Name" testID="bk-name" value={studentName} onChangeText={setStudentName} placeholder="Full name" />
              <Field label="Phone" testID="bk-contact" value={contact} onChangeText={setContact} placeholder="+91 ..." keyboardType="phone-pad" />
              <Field label="Parent Email (optional)" testID="bk-email" value={parentEmail} onChangeText={setParentEmail} placeholder="parent@example.com" keyboardType="email-address" autoCapitalize="none" />
              <Field label="Preferred Date" testID="bk-date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
            </Section>
          )}

          {step === 4 && (
            <Section title="Confirm booking" subtitle="One last check">
              <SummaryRow label="Centre" value={centre.name} />
              <SummaryRow label="Subject" value={subject} />
              <SummaryRow label="Class" value={classLevel} />
              <SummaryRow label="Batch" value={batches.find((b: any) => b.id === batchId)?.label || "Auto-assigned"} />
              <SummaryRow label="Student" value={studentName} />
              <SummaryRow label="Contact" value={contact} />
              <SummaryRow label="Date" value={date} />
              {error ? <Text style={{ color: colors.red, marginTop: 12 }}>{error}</Text> : null}
            </Section>
          )}
        </ScrollView>

        <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]}>
          {step > 0 ? (
            <TouchableOpacity onPress={prev} style={styles.prev} testID="bk-prev">
              <Ionicons name="chevron-back" size={18} color={colors.lavender} />
              <Text style={styles.prevTxt}>Back</Text>
            </TouchableOpacity>
          ) : <View style={{ width: 80 }} />}
          {step < steps.length - 1 ? (
            <Button title="Continue" onPress={next} disabled={!canNext} testID="bk-next" full={false} />
          ) : (
            <Button title={busy ? "Booking..." : "Confirm Booking"} onPress={submit} loading={busy} variant="gold" testID="bk-confirm" full={false} />
          )}
        </View>
      </KeyboardAvoidingView>

      <Modal visible={!!confirm} transparent animationType="fade" onRequestClose={() => setConfirm(null)}>
        <View style={styles.modalOv}>
          <View style={styles.modalCard}>
            <LinearGradient colors={[colors.violet, colors.gold]} style={styles.checkCircle}>
              <Ionicons name="checkmark" size={36} color={colors.ivory} />
            </LinearGradient>
            <Text style={styles.modalTitle}>Appointment Booked!</Text>
            <Text style={styles.modalBody}>
              Your booking with <Text style={{ color: colors.gold }}>{centre.name}</Text> for{" "}
              <Text style={{ color: colors.lavender }}>{subject} ({classLevel})</Text> is pending. The centre will confirm shortly.
            </Text>
            <Button title="Done" onPress={() => { setConfirm(null); router.replace(user ? "/(customer)/bookings" : "/(customer)/browse"); }} testID="bk-done" />
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Section({ title, subtitle, children }: any) {
  return (
    <View>
      <Text style={styles.sectionEyebrow}>STEP</Text>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionSubtitle}>{subtitle}</Text>
      <View style={{ height: 18 }} />
      {children}
    </View>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.sumRow}>
      <Text style={styles.sumLabel}>{label}</Text>
      <Text style={styles.sumValue} numberOfLines={1}>{value || "—"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 6 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.navy2, alignItems: "center", justifyContent: "center" },
  eyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 9, letterSpacing: 2 },
  stepLabel: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 18, marginTop: 2 },
  progressBar: { flexDirection: "row", paddingHorizontal: 20, gap: 6, marginTop: 6, marginBottom: 6 },
  progressSeg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.navy3 },
  progressSegActive: { backgroundColor: colors.gold },
  sectionEyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 10, letterSpacing: 2 },
  sectionTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 26, marginTop: 4 },
  sectionSubtitle: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 13, marginTop: 4 },
  option: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.navy2 },
  optionActive: { borderColor: colors.gold, backgroundColor: "rgba(212,168,67,0.12)" },
  optTxt: { color: colors.muted2, fontFamily: fontFamily.sansMed, fontSize: 13 },
  sumRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  sumLabel: { color: colors.muted, fontFamily: fontFamily.mono, fontSize: 10, letterSpacing: 2 },
  sumValue: { color: colors.ivory, fontFamily: fontFamily.sansMed, fontSize: 14, maxWidth: "60%", textAlign: "right" },
  foot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 14, gap: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.navy },
  prev: { flexDirection: "row", alignItems: "center", gap: 4, width: 80 },
  prevTxt: { color: colors.lavender, fontFamily: fontFamily.sansMed, fontSize: 14 },
  modalOv: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center", padding: 20 },
  modalCard: { width: "100%", maxWidth: 420, padding: 24, borderRadius: 24, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, alignItems: "center" },
  checkCircle: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  modalTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 24, marginBottom: 10 },
  modalBody: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 14, lineHeight: 20, textAlign: "center", marginBottom: 24 },
});

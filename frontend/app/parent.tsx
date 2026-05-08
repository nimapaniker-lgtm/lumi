import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Image, Linking, Alert } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { api } from "../src/api";
import { useAuth } from "../src/auth";
import { colors, fontFamily, PLACEHOLDER_BANNERS } from "../src/theme";

export default function ParentDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const [data, setData] = useState<any>({ students: [] });
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<"overview" | "timetable" | "notes" | "homework" | "tests" | "reports">("overview");
  const [activeIdx, setActiveIdx] = useState(0);
  const [timetable, setTimetable] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [homework, setHomework] = useState<any[]>([]);
  const [tests, setTests] = useState<any[]>([]);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const d = await api.parentDashboard();
      setData(d);
      const sid = (d as any).students?.[activeIdx]?.student?.id;
      if (sid) {
        const [tt, ns, rp, hw, ts] = await Promise.all([
          api.getTimetable().catch(() => []),
          api.getNotes().catch(() => []),
          api.studentReports(sid).catch(() => []),
          api.listHomework().catch(() => []),
          api.listTests().catch(() => []),
        ]);
        setTimetable(tt as any); setNotes(ns as any); setReports(rp as any);
        setHomework(hw as any); setTests(ts as any);
      }
    } catch (e: any) { Alert.alert("Error", e.message); }
    setRefreshing(false);
  }, [user, activeIdx]);

  useFocusEffect(useCallback(() => { setRefreshing(true); load(); }, [load]));

  if (!user || user.role !== "parent") {
    return (
      <View style={[styles.center, { paddingTop: insets.top + 40 }]}>
        <Text style={{ color: colors.muted2 }}>Parent access required.</Text>
        <TouchableOpacity onPress={() => router.replace("/login")}><Text style={styles.link}>Sign in</Text></TouchableOpacity>
      </View>
    );
  }

  const active = data.students?.[activeIdx];

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>PARENT • LIVE TRACKING</Text>
          <Text style={styles.title}>{user.name}</Text>
        </View>
        <TouchableOpacity onPress={() => router.push("/help")} style={styles.icBtn} testID="p-help">
          <Ionicons name="help-circle-outline" size={18} color={colors.lavender} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push("/notifications")} style={styles.icBtn} testID="p-notifs">
          <Ionicons name="notifications" size={18} color={colors.lavender} />
        </TouchableOpacity>
        <TouchableOpacity onPress={async () => { await signOut(); router.replace("/"); }} style={styles.icBtn} testID="p-logout">
          <Ionicons name="log-out-outline" size={18} color={colors.lavender} />
        </TouchableOpacity>
      </View>

      {data.students?.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 8 }}>
          {data.students.map((s: any, i: number) => (
            <TouchableOpacity key={s.student.id} onPress={() => setActiveIdx(i)} style={[styles.kidChip, activeIdx === i && styles.kidChipActive]} testID={`kid-${i}`}>
              <Text style={[styles.kidChipTxt, activeIdx === i && { color: colors.gold }]}>{s.student.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
        <TopTab id="overview" tab={tab} setTab={setTab} icon="home-outline" label="Overview" />
        <TopTab id="timetable" tab={tab} setTab={setTab} icon="time-outline" label="Timetable" />
        <TopTab id="homework" tab={tab} setTab={setTab} icon="book-outline" label="Homework" />
        <TopTab id="tests" tab={tab} setTab={setTab} icon="trophy-outline" label="Tests" />
        <TopTab id="notes" tab={tab} setTab={setTab} icon="document-text-outline" label="Notes" />
        <TopTab id="reports" tab={tab} setTab={setTab} icon="ribbon-outline" label="Reports" />
      </ScrollView>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.violet} />}
      >
        {!active && (
          <View style={{ padding: 20 }}>
            <Text style={{ color: colors.muted2 }}>No linked student profile yet. Contact your institute.</Text>
          </View>
        )}
        {active && tab === "overview" && (
          <View>
            <View style={styles.heroCard}>
              <Image source={{ uri: active.centre?.banner || PLACEHOLDER_BANNERS[0] }} style={styles.heroImg} />
              <LinearGradient colors={["transparent", "rgba(11,15,46,0.95)"]} style={StyleSheet.absoluteFillObject} />
              <View style={styles.heroBody}>
                <Text style={styles.heroEyebrow}>YOUR INSTITUTE</Text>
                <Text style={styles.heroName}>{active.centre?.name || "—"}</Text>
                <Text style={styles.heroSub}>{active.centre?.location} • {active.centre?.timing || ""}</Text>
                {active.centre?.maps_link ? (
                  <TouchableOpacity onPress={() => Linking.openURL(active.centre.maps_link)} style={styles.mapsBtn} testID="open-maps">
                    <Ionicons name="map" size={14} color={colors.gold} />
                    <Text style={styles.mapsBtnTxt}>Open in Maps</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            <Text style={styles.sectionTitle}>Student</Text>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowName}>{active.student.name}</Text>
                <Text style={styles.rowSub}>{[active.student.class_level, active.student.subject].filter(Boolean).join(" • ")}</Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Attendance — Last 30 Days</Text>
            <View style={styles.summaryRow}>
              <View style={[styles.summaryPill, { backgroundColor: "rgba(29,158,117,0.15)" }]}>
                <Text style={[styles.summaryNum, { color: colors.green }]}>{active.attendance_30d.present}</Text>
                <Text style={styles.summaryLbl}>Present</Text>
              </View>
              <View style={[styles.summaryPill, { backgroundColor: "rgba(224,92,92,0.15)" }]}>
                <Text style={[styles.summaryNum, { color: colors.red }]}>{active.attendance_30d.absent}</Text>
                <Text style={styles.summaryLbl}>Absent</Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>This Month's Fee</Text>
            <View style={[styles.feeCard, active.fee_current.paid ? { borderColor: colors.green } : { borderColor: colors.orange }]}>
              <Ionicons name={active.fee_current.paid ? "checkmark-circle" : "time"} size={28} color={active.fee_current.paid ? colors.green : colors.orange} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowName}>{active.fee_current.month}</Text>
                <Text style={styles.rowSub}>{active.fee_current.paid ? "Paid" : "Pending"} • ₹{active.fee_current.amount || 0}</Text>
              </View>
            </View>

            {active.latest_report && (
              <>
                <Text style={styles.sectionTitle}>Latest Report</Text>
                <ReportCard r={active.latest_report} />
              </>
            )}
          </View>
        )}

        {active && tab === "timetable" && (
          <View>
            <Text style={styles.sectionTitle}>Weekly Schedule</Text>
            {timetable.length === 0 && <Text style={{ color: colors.muted2 }}>No schedule published yet.</Text>}
            {timetable.map((t: any) => (
              <View key={t.id} style={styles.row}>
                <View style={[styles.dayBadge]}>
                  <Text style={styles.dayBadgeTxt}>{t.day}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>{t.subject}</Text>
                  <Text style={styles.rowSub}>{t.start} – {t.end}{t.note ? ` • ${t.note}` : ""}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {active && tab === "notes" && (
          <View>
            <Text style={styles.sectionTitle}>Subject Notes</Text>
            {notes.length === 0 && <Text style={{ color: colors.muted2 }}>No notes uploaded yet.</Text>}
            {notes.map((n: any) => (
              <TouchableOpacity key={n.id} onPress={() => router.push(`/note/${n.id}`)} style={styles.row} testID={`note-${n.id}`}>
                <View style={styles.noteIcon}><Ionicons name="document-text" size={16} color={colors.gold} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>{n.title}</Text>
                  <Text style={styles.rowSub}>{n.subject} • {n.chapter}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.muted} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {active && tab === "reports" && (
          <View>
            <Text style={styles.sectionTitle}>Report Cards</Text>
            {reports.length === 0 && <Text style={{ color: colors.muted2 }}>No reports yet.</Text>}
            {reports.map((r: any) => <ReportCard key={r.id} r={r} />)}
          </View>
        )}

        {active && tab === "homework" && (
          <View>
            <Text style={styles.sectionTitle}>Homework</Text>
            {homework.length === 0 && <Text style={{ color: colors.muted2 }}>No homework right now. Enjoy the break! 📚</Text>}
            {homework.map((h: any) => (
              <View key={h.id} style={styles.row}>
                <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: "rgba(124,92,252,0.18)", alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="book" size={16} color={colors.lavender} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>{h.title}</Text>
                  <Text style={styles.rowSub}>{[h.subject, h.class_level].filter(Boolean).join(" • ")}{h.due_date ? ` • due ${h.due_date}` : ""}</Text>
                  {!!h.description && <Text style={[styles.rowSub, { marginTop: 4, color: colors.lavender }]}>{h.description}</Text>}
                </View>
              </View>
            ))}
          </View>
        )}

        {active && tab === "tests" && (
          <View>
            <Text style={styles.sectionTitle}>Upcoming Tests</Text>
            {tests.length === 0 && <Text style={{ color: colors.muted2 }}>No tests scheduled.</Text>}
            {tests.map((t: any) => (
              <View key={t.id} style={styles.row}>
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: "rgba(212,168,67,0.18)", alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="trophy" size={18} color={colors.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>{t.title}</Text>
                  <Text style={styles.rowSub}>{[t.subject, t.class_level].filter(Boolean).join(" • ")} • {t.date}{t.time ? ` ${t.time}` : ""}{t.venue ? ` • ${t.venue}` : ""}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <TouchableOpacity onPress={() => router.push("/chatbot")} style={[styles.fab, { bottom: insets.bottom + 16 }]} testID="p-bot-fab">
        <LinearGradient colors={[colors.violet, colors.gold]} style={styles.fabGrad}>
          <Ionicons name="sparkles" size={22} color={colors.ivory} />
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );
}

function TopTab({ id, tab, setTab, icon, label }: any) {
  const active = tab === id;
  return (
    <TouchableOpacity onPress={() => setTab(id)} style={[styles.tab, active && styles.tabActive]} testID={`p-tab-${id}`}>
      <Ionicons name={icon} size={14} color={active ? colors.gold : colors.muted2} />
      <Text style={[styles.tabTxt, active && styles.tabTxtActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function ReportCard({ r }: { r: any }) {
  return (
    <View style={styles.reportCard}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={styles.repPeriod}>{r.period}</Text>
        {typeof r.attendance_pct === "number" && <Text style={styles.repAtt}>{r.attendance_pct}% attendance</Text>}
      </View>
      <View style={{ marginTop: 10, gap: 6 }}>
        {(r.marks || []).map((m: any, i: number) => (
          <View key={i} style={styles.markLine}>
            <Text style={{ color: colors.ivory, flex: 1, fontFamily: fontFamily.sansMed }}>{m.subject}</Text>
            <Text style={{ color: colors.gold, fontFamily: fontFamily.sansBold }}>{m.score}/{m.max}</Text>
          </View>
        ))}
      </View>
      {!!r.remarks && <Text style={styles.repRemarks}>“{r.remarks}”</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.navy, gap: 8 },
  link: { color: colors.gold, fontFamily: fontFamily.sansBold, marginTop: 8 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingBottom: 8, gap: 8 },
  eyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 10, letterSpacing: 2 },
  title: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 22, marginTop: 2 },
  icBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.navy2, alignItems: "center", justifyContent: "center" },
  kidChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.navy2 },
  kidChipActive: { backgroundColor: "rgba(212,168,67,0.12)", borderColor: colors.gold },
  kidChipTxt: { color: colors.muted2, fontFamily: fontFamily.sansMed, fontSize: 12 },
  tabRow: { paddingHorizontal: 16, gap: 6, paddingBottom: 8 },
  tab: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.navy2 },
  tabActive: { backgroundColor: "rgba(212,168,67,0.12)", borderColor: colors.gold },
  tabTxt: { color: colors.muted2, fontFamily: fontFamily.sansMed, fontSize: 12 },
  tabTxtActive: { color: colors.gold },
  heroCard: { borderRadius: 18, overflow: "hidden", backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, marginBottom: 16, height: 200 },
  heroImg: { width: "100%", height: 200 },
  heroBody: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 16 },
  heroEyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 9, letterSpacing: 2 },
  heroName: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 22, marginTop: 4 },
  heroSub: { fontFamily: fontFamily.sans, color: colors.lavender, fontSize: 12, marginTop: 4 },
  mapsBtn: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 4, marginTop: 8, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: "rgba(212,168,67,0.18)", borderWidth: 1, borderColor: "rgba(212,168,67,0.4)" },
  mapsBtnTxt: { color: colors.gold, fontFamily: fontFamily.sansBold, fontSize: 11 },
  sectionTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 18, marginTop: 18, marginBottom: 10 },
  row: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 12, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, marginBottom: 8, gap: 10 },
  rowName: { color: colors.ivory, fontFamily: fontFamily.sansBold, fontSize: 13 },
  rowSub: { color: colors.muted2, fontFamily: fontFamily.sans, fontSize: 11, marginTop: 2 },
  summaryRow: { flexDirection: "row", gap: 8 },
  summaryPill: { flex: 1, paddingHorizontal: 10, paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  summaryNum: { fontFamily: fontFamily.serif, fontSize: 22 },
  summaryLbl: { fontFamily: fontFamily.mono, color: colors.muted, fontSize: 9, letterSpacing: 1.5, marginTop: 2, textTransform: "uppercase" },
  feeCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: 14, backgroundColor: colors.navy2, borderWidth: 1 },
  dayBadge: { width: 44, height: 44, borderRadius: 12, backgroundColor: "rgba(124,92,252,0.2)", alignItems: "center", justifyContent: "center" },
  dayBadgeTxt: { color: colors.lavender, fontFamily: fontFamily.sansBold, fontSize: 11 },
  noteIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: "rgba(212,168,67,0.15)", alignItems: "center", justifyContent: "center" },
  reportCard: { padding: 14, borderRadius: 14, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, marginBottom: 10 },
  repPeriod: { color: colors.ivory, fontFamily: fontFamily.serif, fontSize: 16 },
  repAtt: { color: colors.gold, fontFamily: fontFamily.sansBold, fontSize: 12 },
  markLine: { flexDirection: "row", paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.border },
  repRemarks: { color: colors.muted2, fontFamily: fontFamily.sans, fontSize: 12, marginTop: 8, fontStyle: "italic" },
  fab: { position: "absolute", right: 18, width: 56, height: 56, borderRadius: 28, overflow: "hidden", elevation: 6, shadowColor: colors.violet, shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  fabGrad: { flex: 1, alignItems: "center", justifyContent: "center" },
});

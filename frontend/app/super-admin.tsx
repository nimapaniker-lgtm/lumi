import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, RefreshControl, Modal, KeyboardAvoidingView, Platform } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../src/api";
import { useAuth } from "../src/auth";
import { Field } from "../src/Field";
import { Button } from "../src/Button";
import { colors, fontFamily, CLASSES } from "../src/theme";

type Tab = "overview" | "centres" | "admins" | "bookings" | "masters";

export default function SuperAdmin() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<any>(null);
  const [centres, setCentres] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [centreAdmins, setCentreAdmins] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, c, b, l, sj, ca] = await Promise.all([
        api.platformAnalytics().catch(() => null),
        api.listCentres(),
        api.allBookings().catch(() => []),
        api.locations(),
        api.subjects(),
        api.listCentreAdmins().catch(() => []),
      ]);
      setStats(s); setCentres(c as any); setBookings(b as any);
      setLocations(l as any); setSubjects(sj as any);
      setCentreAdmins(ca as any);
    } catch {}
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => { setRefreshing(true); load(); }, [load]));

  if (!user || user.role !== "super_admin") {
    return (
      <View style={[styles.center, { paddingTop: insets.top + 40 }]}>
        <Text style={{ color: colors.muted2 }}>Super admin access required.</Text>
        <TouchableOpacity onPress={() => router.replace("/login")}><Text style={styles.link}>Sign in</Text></TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>SUPER ADMIN</Text>
          <Text style={styles.title}>Lumiqo Console</Text>
        </View>
        <TouchableOpacity onPress={() => router.push("/notifications")} style={styles.icBtn} testID="sa-notifs">
          <Ionicons name="notifications" size={18} color={colors.lavender} />
        </TouchableOpacity>
        <TouchableOpacity onPress={async () => { await signOut(); router.replace("/"); }} style={styles.icBtn} testID="sa-logout">
          <Ionicons name="log-out-outline" size={18} color={colors.lavender} />
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
        <TopTab id="overview" tab={tab} setTab={setTab} icon="grid-outline" label="Overview" />
        <TopTab id="centres" tab={tab} setTab={setTab} icon="business-outline" label={`Centres (${centres.length})`} />
        <TopTab id="admins" tab={tab} setTab={setTab} icon="key-outline" label={`Admins (${centreAdmins.length})`} />
        <TopTab id="bookings" tab={tab} setTab={setTab} icon="calendar-outline" label={`Bookings (${bookings.length})`} />
        <TopTab id="masters" tab={tab} setTab={setTab} icon="library-outline" label="Masters" />
      </ScrollView>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.violet} />}
      >
        {tab === "overview" && <Overview stats={stats} bookings={bookings} centres={centres} />}
        {tab === "centres" && <Centres centres={centres} reload={load} setCreating={setCreating} />}
        {tab === "admins" && <CentreAdmins admins={centreAdmins} centres={centres} reload={load} />}
        {tab === "bookings" && <Bookings bookings={bookings} reload={load} />}
        {tab === "masters" && <Masters locations={locations} subjects={subjects} reload={load} />}
      </ScrollView>

      <CreateCentreModal visible={creating} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); load(); }} />
    </View>
  );
}

function TopTab({ id, tab, setTab, icon, label }: any) {
  const active = tab === id;
  return (
    <TouchableOpacity onPress={() => setTab(id)} style={[styles.tab, active && styles.tabActive]} testID={`sa-tab-${id}`}>
      <Ionicons name={icon} size={14} color={active ? colors.gold : colors.muted2} />
      <Text style={[styles.tabTxt, active && styles.tabTxtActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function StatCard({ label, value, icon, color }: any) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: `${color}22` }]}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <Text style={styles.statValue}>{value ?? 0}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Overview({ stats, bookings, centres }: any) {
  const max = Math.max(1, ...((stats?.daily_bookings || []).map((d: any) => d.count)));
  return (
    <View>
      <View style={styles.statsGrid}>
        <StatCard label="Centres" value={stats?.total_centres} icon="business" color={colors.violet} />
        <StatCard label="Active" value={stats?.active_centres} icon="checkmark-circle" color={colors.green} />
        <StatCard label="Bookings" value={stats?.total_bookings} icon="calendar" color={colors.gold} />
        <StatCard label="Customers" value={stats?.total_users} icon="people" color={colors.lavender} />
      </View>

      <Text style={styles.sectionTitle}>Bookings — last 7 days</Text>
      <View style={styles.barChart}>
        {(stats?.daily_bookings || []).length === 0 ? (
          <Text style={{ color: colors.muted2 }}>No data yet.</Text>
        ) : stats.daily_bookings.map((d: any) => (
          <View key={d.date} style={{ alignItems: "center", flex: 1, gap: 4 }}>
            <View style={{ height: 100, justifyContent: "flex-end" }}>
              <View style={{ width: 18, height: (d.count / max) * 100, backgroundColor: colors.gold, borderRadius: 4 }} />
            </View>
            <Text style={{ color: colors.muted2, fontSize: 9, fontFamily: fontFamily.mono }}>{d.date.slice(5)}</Text>
            <Text style={{ color: colors.gold, fontSize: 11, fontFamily: fontFamily.sansBold }}>{d.count}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Recent Bookings</Text>
      {bookings.slice(0, 6).map((b: any) => (
        <View key={b.id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{b.student_name}</Text>
            <Text style={styles.rowSub}>{b.centre_name} • {b.subject}</Text>
          </View>
          <Text style={[styles.statusTxt, { color: b.status === "confirmed" ? colors.green : b.status === "cancelled" ? colors.red : colors.orange }]}>{b.status}</Text>
        </View>
      ))}
      {bookings.length === 0 && <Text style={{ color: colors.muted2, paddingVertical: 12 }}>No bookings yet.</Text>}
    </View>
  );
}

function Centres({ centres, reload, setCreating }: any) {
  const toggle = async (c: any) => {
    try {
      await api.setCentreStatus(c.id, c.status === "suspended" ? "active" : "suspended");
      reload();
    } catch (e: any) { Alert.alert("Error", e.message); }
  };
  const remove = (c: any) => {
    Alert.alert("Delete centre?", `Permanently remove ${c.name} and its bookings?`, [
      { text: "Cancel" },
      { text: "Delete", style: "destructive", onPress: async () => { await api.deleteCentre(c.id); reload(); } },
    ]);
  };
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <Text style={styles.sectionTitle}>All Centres</Text>
        <TouchableOpacity onPress={() => setCreating(true)} style={styles.addBtn} testID="add-centre-btn">
          <Ionicons name="add" size={16} color={colors.navy} />
          <Text style={styles.addBtnTxt}>Add Centre</Text>
        </TouchableOpacity>
      </View>
      {centres.map((c: any) => (
        <View key={c.id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={styles.rowName}>{c.name}</Text>
              {c.verified ? <Ionicons name="checkmark-circle" size={14} color={colors.gold} /> : null}
            </View>
            <Text style={styles.rowSub}>{c.location} • ★ {(c.rating || 4.7).toFixed(1)} • {c.profile_completeness || 0}% complete</Text>
          </View>
          <Text style={[styles.statusTxt, { color: c.status === "active" ? colors.green : colors.red }]}>{c.status}</Text>
          <TouchableOpacity onPress={async () => { await api.setVerified(c.id, !c.verified); reload(); }} style={{ padding: 6 }} testID={`verify-${c.id}`}>
            <Ionicons name={c.verified ? "shield-checkmark" : "shield-outline"} size={20} color={c.verified ? colors.gold : colors.muted2} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => toggle(c)} style={{ padding: 6 }} testID={`toggle-${c.id}`}>
            <Ionicons name={c.status === "active" ? "pause-circle" : "play-circle"} size={22} color={colors.gold} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => remove(c)} style={{ padding: 6 }} testID={`del-${c.id}`}>
            <Ionicons name="trash" size={18} color={colors.red} />
          </TouchableOpacity>
        </View>
      ))}
      {centres.length === 0 && <Text style={{ color: colors.muted2 }}>No centres yet — add the first one.</Text>}
    </View>
  );
}

function Bookings({ bookings, reload }: any) {
  const update = async (id: string, status: string) => {
    try { await api.setBookingStatus(id, status); reload(); }
    catch (e: any) { Alert.alert("Error", e.message); }
  };
  return (
    <View>
      <Text style={styles.sectionTitle}>All Bookings</Text>
      {bookings.map((b: any) => (
        <View key={b.id} style={styles.bkCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{b.student_name}</Text>
            <Text style={styles.rowSub}>{b.centre_name} • {b.subject} • {b.class_level}</Text>
            <Text style={styles.rowSub}>{new Date(b.date).toDateString()}</Text>
          </View>
          {b.status !== "confirmed" && (
            <TouchableOpacity onPress={() => update(b.id, "confirmed")} style={[styles.bkBtn, { backgroundColor: colors.green }]}>
              <Text style={{ color: colors.ivory, fontFamily: fontFamily.sansBold, fontSize: 11 }}>Confirm</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
      {bookings.length === 0 && <Text style={{ color: colors.muted2 }}>No bookings yet.</Text>}
    </View>
  );
}

function Masters({ locations, subjects, reload }: any) {
  const [locName, setLocName] = useState("");
  const [subName, setSubName] = useState("");

  const addLoc = async () => { if (!locName.trim()) return; await api.addLocation(locName.trim()); setLocName(""); reload(); };
  const addSub = async () => { if (!subName.trim()) return; await api.addSubject(subName.trim()); setSubName(""); reload(); };
  const delLoc = async (id: string) => { await api.removeLocation(id); reload(); };
  const delSub = async (id: string) => { await api.removeSubject(id); reload(); };

  return (
    <View>
      <Text style={styles.sectionTitle}>Locations</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Field testID="loc-input" value={locName} onChangeText={setLocName} placeholder="Add location..." /></View>
        <Button title="Add" onPress={addLoc} variant="secondary" full={false} testID="add-loc" />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
        {locations.map((l: any) => (
          <View key={l.id} style={styles.masterChip}>
            <Text style={styles.masterChipTxt}>{l.name}</Text>
            <TouchableOpacity onPress={() => delLoc(l.id)} testID={`del-loc-${l.id}`}><Ionicons name="close-circle" size={14} color={colors.red} /></TouchableOpacity>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Subjects</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Field testID="subj-input" value={subName} onChangeText={setSubName} placeholder="Add subject..." /></View>
        <Button title="Add" onPress={addSub} variant="secondary" full={false} testID="add-subj" />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {subjects.map((s: any) => (
          <View key={s.id} style={styles.masterChip}>
            <Text style={styles.masterChipTxt}>{s.name}</Text>
            <TouchableOpacity onPress={() => delSub(s.id)} testID={`del-subj-${s.id}`}><Ionicons name="close-circle" size={14} color={colors.red} /></TouchableOpacity>
          </View>
        ))}
      </View>
    </View>
  );
}

function CreateCentreModal({ visible, onClose, onCreated }: any) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [tagline, setTagline] = useState("");
  const [fee, setFee] = useState("");
  const [timing, setTiming] = useState("");
  const [classes, setClasses] = useState<string[]>([]);
  const [subjects, setSubjects] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const reset = () => { setName(""); setLocation(""); setTagline(""); setFee(""); setTiming(""); setClasses([]); setSubjects(""); setErr(""); };

  const submit = async () => {
    if (!name || !location) { setErr("Name and location are required"); return; }
    setBusy(true); setErr("");
    try {
      await api.createCentre({
        name, location, tagline, fee, timing,
        classes,
        subjects: subjects.split(",").map(s => s.trim()).filter(Boolean),
        faculty: [], batches: [], banner: "", logo: "", phone: "", email: "", about: "",
      });
      reset();
      onCreated();
    } catch (e: any) { setErr(e.message || "Failed"); }
    finally { setBusy(false); }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <KeyboardAvoidingView style={{ flex: 1, justifyContent: "flex-end" }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.modalSheet}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <Text style={styles.modalTitle}>New Centre</Text>
              <TouchableOpacity onPress={onClose} testID="close-create"><Ionicons name="close" size={22} color={colors.muted2} /></TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Field label="Name *" value={name} onChangeText={setName} testID="cc-name" />
              <Field label="Location *" value={location} onChangeText={setLocation} testID="cc-location" />
              <Field label="Tagline" value={tagline} onChangeText={setTagline} testID="cc-tag" />
              <Field label="Fees" value={fee} onChangeText={setFee} testID="cc-fee" placeholder="₹5,000/mo" />
              <Field label="Timing" value={timing} onChangeText={setTiming} testID="cc-timing" />
              <Field label="Subjects (comma)" value={subjects} onChangeText={setSubjects} testID="cc-subjects" />
              <Text style={styles.miniLbl}>Classes Offered</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
                {CLASSES.map((c) => {
                  const active = classes.includes(c);
                  return (
                    <TouchableOpacity key={c} onPress={() => setClasses((p) => active ? p.filter(x => x !== c) : [...p, c])} style={[styles.chipMini, active && styles.chipMiniActive]}>
                      <Text style={[styles.chipMiniTxt, active && { color: colors.ivory }]}>{c}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {err ? <Text style={{ color: colors.red, marginBottom: 10 }}>{err}</Text> : null}
              <Button title="Create Centre" onPress={submit} loading={busy} variant="gold" testID="cc-create" />
              <View style={{ height: 30 }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function CentreAdmins({ admins, centres, reload }: any) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [centreId, setCentreId] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);

  const submit = async () => {
    if (!name.trim() || !email.trim() || !password.trim() || !centreId) {
      setErr("All fields including a centre are required"); return;
    }
    setBusy(true); setErr("");
    try {
      await api.createCentreAdmin({ name: name.trim(), email: email.trim(), password, centre_id: centreId });
      setCreated({ email: email.trim(), password });
      setName(""); setEmail(""); setPassword(""); setCentreId("");
      reload();
    } catch (e: any) { setErr(e.message || "Failed"); }
    finally { setBusy(false); }
  };

  const remove = (a: any) => {
    Alert.alert("Revoke this admin?", `Remove ${a.email}? Their centre will be unlinked.`, [
      { text: "Cancel" },
      { text: "Revoke", style: "destructive", onPress: async () => { await api.removeCentreAdmin(a.id); reload(); } },
    ]);
  };

  const unowned = centres.filter((c: any) => !admins.some((a: any) => a.centre_id === c.id));

  return (
    <View>
      <Text style={styles.sectionTitle}>Create Centre Admin</Text>
      <Field label="Admin Name *" testID="ca-name" value={name} onChangeText={setName} />
      <Field label="Login Email *" testID="ca-email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Login Password *" testID="ca-password" value={password} onChangeText={setPassword} secureTextEntry />
      <Text style={styles.miniLbl}>Assign to Centre *</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
        {unowned.length === 0 && <Text style={{ color: colors.muted2 }}>All centres already have an admin. Create a new centre first.</Text>}
        {unowned.map((c: any) => (
          <TouchableOpacity key={c.id} onPress={() => setCentreId(c.id)} style={[styles.chipMini, centreId === c.id && styles.chipMiniActive]} testID={`ca-c-${c.id}`}>
            <Text style={[styles.chipMiniTxt, centreId === c.id && { color: colors.ivory }]}>{c.name}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {err ? <Text style={{ color: colors.red, marginBottom: 8 }}>{err}</Text> : null}
      <Button title="Create & Issue Credentials" onPress={submit} loading={busy} variant="gold" testID="ca-submit" />

      {created && (
        <View style={styles.credBox}>
          <Ionicons name="key" size={18} color={colors.gold} />
          <View style={{ flex: 1 }}>
            <Text style={styles.credTitle}>Credentials issued — share securely</Text>
            <Text style={styles.credLine}>Email: <Text style={{ color: colors.ivory }}>{created.email}</Text></Text>
            <Text style={styles.credLine}>Password: <Text style={{ color: colors.ivory }}>{created.password}</Text></Text>
          </View>
          <TouchableOpacity onPress={() => setCreated(null)}><Ionicons name="close" size={18} color={colors.muted2} /></TouchableOpacity>
        </View>
      )}

      <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Existing Admins ({admins.length})</Text>
      {admins.map((a: any) => (
        <View key={a.id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{a.name}</Text>
            <Text style={styles.rowSub}>{a.email}</Text>
            <Text style={styles.rowSub}>Centre: {a.centre_name || "Unassigned"}</Text>
          </View>
          <TouchableOpacity onPress={() => remove(a)} style={{ padding: 6 }} testID={`ca-del-${a.id}`}>
            <Ionicons name="trash" size={16} color={colors.red} />
          </TouchableOpacity>
        </View>
      ))}
      {admins.length === 0 && <Text style={{ color: colors.muted2 }}>No centre admins yet.</Text>}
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
  tabRow: { paddingHorizontal: 16, gap: 6, paddingBottom: 8 },
  tab: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.navy2 },
  tabActive: { backgroundColor: "rgba(212,168,67,0.12)", borderColor: colors.gold },
  tabTxt: { color: colors.muted2, fontFamily: fontFamily.sansMed, fontSize: 12 },
  tabTxtActive: { color: colors.gold },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 18 },
  statCard: { flexBasis: "48%", flexGrow: 1, padding: 14, borderRadius: 14, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border },
  statIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  statValue: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 24 },
  statLabel: { fontFamily: fontFamily.mono, color: colors.muted, fontSize: 9, letterSpacing: 2, marginTop: 2, textTransform: "uppercase" },
  sectionTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 20, marginBottom: 12 },
  miniLbl: { fontFamily: fontFamily.mono, color: colors.muted, fontSize: 10, letterSpacing: 2, textTransform: "uppercase", marginTop: 6, marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 12, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, marginBottom: 8, gap: 6 },
  rowName: { color: colors.ivory, fontFamily: fontFamily.sansBold, fontSize: 13 },
  rowSub: { color: colors.muted2, fontFamily: fontFamily.sans, fontSize: 11, marginTop: 2 },
  statusTxt: { fontFamily: fontFamily.sansBold, fontSize: 10, textTransform: "uppercase", marginRight: 4 },
  bkCard: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 12, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, marginBottom: 10, gap: 10 },
  bkBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, alignItems: "center" },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.gold },
  addBtnTxt: { color: colors.navy, fontFamily: fontFamily.sansBold, fontSize: 12 },
  masterChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.navy3, borderWidth: 1, borderColor: colors.border },
  masterChipTxt: { color: colors.ivory, fontFamily: fontFamily.sansMed, fontSize: 12 },
  barChart: { flexDirection: "row", alignItems: "flex-end", padding: 14, borderRadius: 14, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, gap: 4, marginBottom: 18 },
  modalRoot: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)" },
  modalSheet: { backgroundColor: colors.navy2, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "85%", borderTopWidth: 1, borderColor: colors.border },
  modalTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 22 },
  chipMini: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.navy3 },
  chipMiniActive: { backgroundColor: colors.violet, borderColor: colors.violet },
  chipMiniTxt: { color: colors.muted2, fontFamily: fontFamily.sansMed, fontSize: 11 },
  credBox: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14, padding: 14, borderRadius: 14, backgroundColor: "rgba(212,168,67,0.08)", borderWidth: 1, borderColor: "rgba(212,168,67,0.4)" },
  credTitle: { color: colors.gold, fontFamily: fontFamily.sansBold, fontSize: 12, marginBottom: 4 },
  credLine: { color: colors.lavender, fontFamily: fontFamily.mono, fontSize: 12, marginTop: 2 },
});

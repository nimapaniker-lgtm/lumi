import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, RefreshControl, KeyboardAvoidingView, Platform } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { api } from "../src/api";
import { useAuth } from "../src/auth";
import { Field } from "../src/Field";
import { Button } from "../src/Button";
import { colors, fontFamily, CLASSES } from "../src/theme";

type Tab = "overview" | "profile" | "appointments" | "analytics";

export default function CentreAdmin() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const [tab, setTab] = useState<Tab>("overview");
  const [centre, setCentre] = useState<any>(null);
  const [bookings, setBookings] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const c = await api.myCentre();
      setCentre(c);
      if (c?.id) {
        const [b, a] = await Promise.all([api.centreBookings(c.id), api.centreAnalytics()]);
        setBookings(b as any);
        setAnalytics(a);
      } else {
        setBookings([]);
        setAnalytics(null);
      }
    } catch {}
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => { setRefreshing(true); load(); }, [load]));

  if (!user || user.role !== "centre_admin") {
    return (
      <View style={[styles.center, { paddingTop: insets.top + 40 }]}>
        <Text style={{ color: colors.muted2 }}>Centre admin access required.</Text>
        <TouchableOpacity onPress={() => router.replace("/login")}><Text style={styles.link}>Sign in</Text></TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>CENTRE ADMIN</Text>
          <Text style={styles.title}>{centre?.name || "Welcome"}</Text>
        </View>
        <TouchableOpacity onPress={() => router.push("/notifications")} style={styles.icBtn} testID="centre-notifs">
          <Ionicons name="notifications" size={18} color={colors.lavender} />
        </TouchableOpacity>
        <TouchableOpacity onPress={async () => { await signOut(); router.replace("/"); }} style={styles.icBtn} testID="centre-logout">
          <Ionicons name="log-out-outline" size={18} color={colors.lavender} />
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
        <TopTab id="overview" tab={tab} setTab={setTab} icon="grid-outline" label="Overview" />
        <TopTab id="profile" tab={tab} setTab={setTab} icon="business-outline" label={centre ? "Profile" : "Create"} />
        <TopTab id="appointments" tab={tab} setTab={setTab} icon="calendar-outline" label="Appointments" />
        <TopTab id="analytics" tab={tab} setTab={setTab} icon="bar-chart-outline" label="Analytics" />
      </ScrollView>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.violet} />}
        >
          {tab === "overview" && <Overview centre={centre} bookings={bookings} analytics={analytics} onCreate={() => setTab("profile")} />}
          {tab === "profile" && <ProfileEditor centre={centre} onSaved={(c) => { setCentre(c); load(); }} />}
          {tab === "appointments" && <Appointments bookings={bookings} reload={load} centreId={centre?.id} />}
          {tab === "analytics" && <Analytics analytics={analytics} />}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function TopTab({ id, tab, setTab, icon, label }: any) {
  const active = tab === id;
  return (
    <TouchableOpacity onPress={() => setTab(id)} style={[styles.tab, active && styles.tabActive]} testID={`tab-${id}`}>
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
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Overview({ centre, bookings, analytics, onCreate }: any) {
  if (!centre) {
    return (
      <View style={styles.welcomeCard}>
        <LinearGradient colors={[colors.violet, colors.gold]} style={styles.welcomeIcon}>
          <Ionicons name="rocket" size={28} color={colors.ivory} />
        </LinearGradient>
        <Text style={styles.welcomeTitle}>Welcome to Lumiqo!</Text>
        <Text style={styles.welcomeBody}>You haven't created your centre profile yet. List your centre to start receiving bookings.</Text>
        <Button title="Create Centre Profile" onPress={onCreate} testID="create-centre-cta" variant="gold" />
      </View>
    );
  }
  return (
    <View>
      <View style={styles.statsGrid}>
        <StatCard label="Bookings" value={analytics?.total_bookings || 0} icon="calendar" color={colors.violet} />
        <StatCard label="Confirmed" value={analytics?.confirmed_bookings || 0} icon="checkmark-circle" color={colors.green} />
        <StatCard label="Pending" value={analytics?.pending_bookings || 0} icon="time" color={colors.orange} />
        <StatCard label="Reviews" value={analytics?.review_count || 0} icon="star" color={colors.gold} />
      </View>

      <Text style={styles.sectionTitle}>Recent Appointments</Text>
      {bookings.slice(0, 5).map((b: any) => (
        <View key={b.id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{b.student_name}</Text>
            <Text style={styles.rowSub}>{b.subject} • {b.class_level}</Text>
          </View>
          <Text style={[styles.statusTxt, { color: b.status === "confirmed" ? colors.green : b.status === "cancelled" ? colors.red : colors.orange }]}>{b.status}</Text>
        </View>
      ))}
      {bookings.length === 0 && <Text style={{ color: colors.muted2, paddingVertical: 16 }}>No appointments yet.</Text>}
    </View>
  );
}

function ProfileEditor({ centre, onSaved }: any) {
  const [name, setName] = useState(centre?.name || "");
  const [tagline, setTagline] = useState(centre?.tagline || "");
  const [location, setLocation] = useState(centre?.location || "");
  const [phone, setPhone] = useState(centre?.phone || "");
  const [email, setEmail] = useState(centre?.email || "");
  const [fee, setFee] = useState(centre?.fee || "");
  const [timing, setTiming] = useState(centre?.timing || "");
  const [about, setAbout] = useState(centre?.about || "");
  const [classes, setClasses] = useState<string[]>(centre?.classes || []);
  const [subjectsInput, setSubjectsInput] = useState((centre?.subjects || []).join(", "));
  const [batchInput, setBatchInput] = useState("");
  const [batches, setBatches] = useState<any[]>(centre?.batches || []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (centre) {
      setName(centre.name); setTagline(centre.tagline); setLocation(centre.location);
      setPhone(centre.phone); setEmail(centre.email); setFee(centre.fee);
      setTiming(centre.timing); setAbout(centre.about);
      setClasses(centre.classes || []); setSubjectsInput((centre.subjects || []).join(", "));
      setBatches(centre.batches || []);
    }
  }, [centre]);

  const toggleClass = (c: string) => setClasses((prev) => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);
  const addBatch = () => {
    if (!batchInput.trim()) return;
    setBatches((b) => [...b, { id: `b_${Date.now()}`, label: batchInput.trim(), seats: 20 }]);
    setBatchInput("");
  };
  const removeBatch = (id: string) => setBatches((b) => b.filter(x => x.id !== id));

  const save = async () => {
    setBusy(true); setErr("");
    try {
      const payload = {
        name, tagline, location, phone, email, fee, timing, about,
        classes,
        subjects: subjectsInput.split(",").map(s => s.trim()).filter(Boolean),
        faculty: centre?.faculty || [],
        batches,
        banner: centre?.banner || "",
        logo: centre?.logo || "",
      };
      const res = centre ? await api.updateCentre(centre.id, payload) : await api.createCentre(payload);
      onSaved(res);
      Alert.alert("Saved", "Centre profile saved successfully.");
    } catch (e: any) { setErr(e.message || "Failed"); }
    finally { setBusy(false); }
  };

  return (
    <View>
      <Text style={styles.sectionTitle}>{centre ? "Edit Centre Profile" : "Create your centre"}</Text>
      <Field label="Centre Name *" testID="ed-name" value={name} onChangeText={setName} />
      <Field label="Tagline" testID="ed-tagline" value={tagline} onChangeText={setTagline} placeholder="e.g. Premium coaching since 2010" />
      <Field label="Location *" testID="ed-location" value={location} onChangeText={setLocation} placeholder="Andheri, Mumbai" />
      <Field label="Phone" testID="ed-phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label="Public Email" testID="ed-email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Fees" testID="ed-fee" value={fee} onChangeText={setFee} placeholder="₹5,000/month" />
      <Field label="Timing" testID="ed-timing" value={timing} onChangeText={setTiming} placeholder="Mon-Sat 4PM-9PM" />
      <Field label="About" testID="ed-about" value={about} onChangeText={setAbout} multiline numberOfLines={4} style={{ height: 110, textAlignVertical: "top" }} />

      <Text style={styles.miniLbl}>Classes Offered</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
        {CLASSES.map((c) => (
          <TouchableOpacity key={c} onPress={() => toggleClass(c)} style={[styles.chipMini, classes.includes(c) && styles.chipMiniActive]} testID={`cls-${c}`}>
            <Text style={[styles.chipMiniTxt, classes.includes(c) && { color: colors.ivory }]}>{c}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Field label="Subjects (comma separated)" testID="ed-subjects" value={subjectsInput} onChangeText={setSubjectsInput} placeholder="Math, Physics, Chemistry" />

      <Text style={styles.miniLbl}>Batch Slots</Text>
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
        <Field testID="ed-batch-input" value={batchInput} onChangeText={setBatchInput} placeholder="Mon-Fri 4:00 PM" />
      </View>
      <Button title="Add Batch" onPress={addBatch} variant="secondary" testID="ed-add-batch" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        {batches.map((b: any) => (
          <View key={b.id} style={styles.batchChip}>
            <Text style={styles.batchChipTxt}>{b.label}</Text>
            <TouchableOpacity onPress={() => removeBatch(b.id)}><Ionicons name="close-circle" size={14} color={colors.red} /></TouchableOpacity>
          </View>
        ))}
      </View>

      {err ? <Text style={{ color: colors.red, marginTop: 12 }}>{err}</Text> : null}
      <View style={{ height: 18 }} />
      <Button title={centre ? "Save Changes" : "Create Centre"} onPress={save} loading={busy} variant="gold" testID="ed-save" />
    </View>
  );
}

function Appointments({ bookings, reload, centreId }: any) {
  const updateStatus = async (id: string, status: string) => {
    try {
      await api.setBookingStatus(id, status);
      reload();
    } catch (e: any) { Alert.alert("Error", e.message); }
  };
  return (
    <View>
      <Text style={styles.sectionTitle}>All Appointments</Text>
      {!centreId && <Text style={{ color: colors.muted2 }}>Create your centre first.</Text>}
      {bookings.map((b: any) => (
        <View key={b.id} style={styles.bkCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{b.student_name}</Text>
            <Text style={styles.rowSub}>{b.subject} • {b.class_level}</Text>
            <Text style={styles.rowSub}>{b.contact} • {new Date(b.date).toDateString()}</Text>
          </View>
          <View style={{ gap: 6 }}>
            {b.status !== "confirmed" && (
              <TouchableOpacity onPress={() => updateStatus(b.id, "confirmed")} style={[styles.bkBtn, { backgroundColor: colors.green }]}>
                <Text style={{ color: colors.ivory, fontFamily: fontFamily.sansBold, fontSize: 11 }}>Confirm</Text>
              </TouchableOpacity>
            )}
            {b.status !== "cancelled" && (
              <TouchableOpacity onPress={() => updateStatus(b.id, "cancelled")} style={[styles.bkBtn, { backgroundColor: "rgba(224,92,92,0.2)", borderWidth: 1, borderColor: colors.red }]}>
                <Text style={{ color: colors.red, fontFamily: fontFamily.sansBold, fontSize: 11 }}>Decline</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      ))}
      {bookings.length === 0 && centreId && <Text style={{ color: colors.muted2, paddingVertical: 16 }}>No appointments yet.</Text>}
    </View>
  );
}

function Analytics({ analytics }: any) {
  if (!analytics?.has_centre) return <Text style={{ color: colors.muted2 }}>Create a centre to see analytics.</Text>;
  const max = Math.max(1, ...(analytics.daily_bookings || []).map((d: any) => d.count));
  return (
    <View>
      <Text style={styles.sectionTitle}>Insights</Text>
      <View style={styles.statsGrid}>
        <StatCard label="Total" value={analytics.total_bookings} icon="layers" color={colors.violet} />
        <StatCard label="Rating" value={(analytics.rating || 0).toFixed(1)} icon="star" color={colors.gold} />
      </View>
      <Text style={styles.miniLbl}>Bookings — last 7 days</Text>
      <View style={styles.barChart}>
        {(analytics.daily_bookings || []).length === 0 ? (
          <Text style={{ color: colors.muted2 }}>No data yet.</Text>
        ) : (
          analytics.daily_bookings.map((d: any) => (
            <View key={d.date} style={{ alignItems: "center", flex: 1, gap: 4 }}>
              <View style={{ height: 100, justifyContent: "flex-end" }}>
                <View style={{ width: 18, height: (d.count / max) * 100, backgroundColor: colors.violet, borderRadius: 4 }} />
              </View>
              <Text style={{ color: colors.muted2, fontSize: 9, fontFamily: fontFamily.mono }}>{d.date.slice(5)}</Text>
              <Text style={{ color: colors.gold, fontSize: 11, fontFamily: fontFamily.sansBold }}>{d.count}</Text>
            </View>
          ))
        )}
      </View>
      <Text style={styles.miniLbl}>By Subject</Text>
      {(analytics.by_subject || []).map((s: any) => (
        <View key={s.subject} style={styles.subjLine}>
          <Text style={{ color: colors.ivory, flex: 1, fontFamily: fontFamily.sansMed }}>{s.subject}</Text>
          <View style={{ flex: 2, height: 6, backgroundColor: colors.navy3, borderRadius: 3, overflow: "hidden" }}>
            <View style={{ width: `${Math.min(100, (s.count / max) * 100)}%`, height: 6, backgroundColor: colors.gold }} />
          </View>
          <Text style={{ color: colors.gold, marginLeft: 10, fontFamily: fontFamily.sansBold }}>{s.count}</Text>
        </View>
      ))}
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
  welcomeCard: { padding: 24, borderRadius: 22, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, alignItems: "center", gap: 10 },
  welcomeIcon: { width: 60, height: 60, borderRadius: 16, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  welcomeTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 22 },
  welcomeBody: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 13, textAlign: "center", marginBottom: 8 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 18 },
  statCard: { flexBasis: "48%", flexGrow: 1, padding: 14, borderRadius: 14, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border },
  statIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  statValue: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 24 },
  statLabel: { fontFamily: fontFamily.mono, color: colors.muted, fontSize: 9, letterSpacing: 2, marginTop: 2, textTransform: "uppercase" },
  sectionTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 20, marginBottom: 12 },
  miniLbl: { fontFamily: fontFamily.mono, color: colors.muted, fontSize: 10, letterSpacing: 2, textTransform: "uppercase", marginTop: 6, marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 12, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, marginBottom: 8 },
  rowName: { color: colors.ivory, fontFamily: fontFamily.sansBold, fontSize: 13 },
  rowSub: { color: colors.muted2, fontFamily: fontFamily.sans, fontSize: 11, marginTop: 2 },
  statusTxt: { fontFamily: fontFamily.sansBold, fontSize: 11, textTransform: "uppercase" },
  chipMini: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.navy2 },
  chipMiniActive: { backgroundColor: colors.violet, borderColor: colors.violet },
  chipMiniTxt: { color: colors.muted2, fontFamily: fontFamily.sansMed, fontSize: 11 },
  batchChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.navy3, borderWidth: 1, borderColor: colors.border },
  batchChipTxt: { color: colors.ivory, fontFamily: fontFamily.sansMed, fontSize: 12 },
  bkCard: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 12, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, marginBottom: 10, gap: 10 },
  bkBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, alignItems: "center" },
  barChart: { flexDirection: "row", alignItems: "flex-end", padding: 14, borderRadius: 14, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, gap: 4, marginBottom: 14 },
  subjLine: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
});

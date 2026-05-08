import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, RefreshControl, KeyboardAvoidingView, Platform } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { Image } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { api } from "../src/api";
import { useAuth } from "../src/auth";
import { Field } from "../src/Field";
import { Button } from "../src/Button";
import { colors, fontFamily, CLASSES } from "../src/theme";

type Tab = "overview" | "profile" | "appointments" | "admissions" | "students" | "attendance" | "fees" | "timetable" | "notes" | "homework" | "tests" | "reports" | "leads" | "analytics";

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
        <TouchableOpacity onPress={() => router.push("/chatbot")} style={styles.icBtn} testID="centre-bot">
          <Ionicons name="sparkles" size={18} color={colors.gold} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push("/help")} style={styles.icBtn} testID="centre-help">
          <Ionicons name="help-circle-outline" size={18} color={colors.lavender} />
        </TouchableOpacity>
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
        <TopTab id="admissions" tab={tab} setTab={setTab} icon="mail-unread-outline" label="Admissions" />
        <TopTab id="appointments" tab={tab} setTab={setTab} icon="calendar-outline" label="Bookings" />
        <TopTab id="students" tab={tab} setTab={setTab} icon="people-outline" label="Students" />
        <TopTab id="attendance" tab={tab} setTab={setTab} icon="checkmark-done-outline" label="Attendance" />
        <TopTab id="fees" tab={tab} setTab={setTab} icon="cash-outline" label="Fees" />
        <TopTab id="timetable" tab={tab} setTab={setTab} icon="time-outline" label="Timetable" />
        <TopTab id="notes" tab={tab} setTab={setTab} icon="document-text-outline" label="Notes" />
        <TopTab id="homework" tab={tab} setTab={setTab} icon="book-outline" label="Homework" />
        <TopTab id="tests" tab={tab} setTab={setTab} icon="trophy-outline" label="Tests" />
        <TopTab id="reports" tab={tab} setTab={setTab} icon="ribbon-outline" label="Reports" />
        <TopTab id="leads" tab={tab} setTab={setTab} icon="trending-up-outline" label="Leads" />
        <TopTab id="analytics" tab={tab} setTab={setTab} icon="bar-chart-outline" label="Analytics" />
      </ScrollView>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.violet} />}
        >
          {tab === "overview" && <Overview centre={centre} bookings={bookings} analytics={analytics} onCreate={() => setTab("profile")} />}
          {tab === "profile" && <ProfileEditor centre={centre} onSaved={(c) => { setCentre(c); load(); }} />}
          {tab === "admissions" && <AdmissionsTab centreId={centre?.id} />}
          {tab === "appointments" && <Appointments bookings={bookings} reload={load} centreId={centre?.id} />}
          {tab === "students" && <StudentsTab centreId={centre?.id} />}
          {tab === "attendance" && <AttendanceTab centreId={centre?.id} />}
          {tab === "fees" && <FeesTab centreId={centre?.id} />}
          {tab === "timetable" && <TimetableTab centreId={centre?.id} />}
          {tab === "notes" && <NotesTab centreId={centre?.id} />}
          {tab === "homework" && <HomeworkTab centreId={centre?.id} />}
          {tab === "tests" && <TestsTab centreId={centre?.id} />}
          {tab === "reports" && <ReportsTab centreId={centre?.id} />}
          {tab === "leads" && <LeadsTab centreId={centre?.id} />}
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
  const [banner, setBanner] = useState<string>(centre?.banner || "");
  const [logo, setLogo] = useState<string>(centre?.logo || "");
  const [mapsLink, setMapsLink] = useState<string>(centre?.maps_link || "");
  const [faculty, setFaculty] = useState<any[]>(centre?.faculty || []);
  const [facultyName, setFacultyName] = useState("");
  const [facultyDegree, setFacultyDegree] = useState("");
  const [facultyPhoto, setFacultyPhoto] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (centre) {
      setName(centre.name); setTagline(centre.tagline); setLocation(centre.location);
      setPhone(centre.phone); setEmail(centre.email); setFee(centre.fee);
      setTiming(centre.timing); setAbout(centre.about);
      setClasses(centre.classes || []); setSubjectsInput((centre.subjects || []).join(", "));
      setBatches(centre.batches || []);
      setBanner(centre.banner || ""); setLogo(centre.logo || "");
      setMapsLink(centre.maps_link || ""); setFaculty(centre.faculty || []);
    }
  }, [centre]);

  const pickImage = async (kind: "banner" | "logo" | "faculty") => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert("Permission needed", "Please allow photo access."); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: kind === "banner" ? [16, 9] : [1, 1],
      quality: 0.6,
      base64: true,
    });
    if (result.canceled || !result.assets?.[0]?.base64) return;
    const b64 = `data:image/jpeg;base64,${result.assets[0].base64}`;
    if (kind === "banner") setBanner(b64);
    else if (kind === "logo") setLogo(b64);
    else setFacultyPhoto(b64);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  const addFaculty = () => {
    if (!facultyName.trim()) return;
    setFaculty((f) => [...f, { id: `f_${Date.now()}`, name: facultyName.trim(), degree: facultyDegree.trim(), photo: facultyPhoto }]);
    setFacultyName(""); setFacultyDegree(""); setFacultyPhoto("");
  };
  const removeFaculty = (id: string) => setFaculty((f) => f.filter(x => x.id !== id));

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
        faculty,
        batches,
        banner, logo,
        maps_link: mapsLink,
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

      <Text style={styles.miniLbl}>Background Photo (Banner)</Text>
      <TouchableOpacity onPress={() => pickImage("banner")} activeOpacity={0.85} style={styles.bannerPicker} testID="pick-banner">
        {banner ? (
          <Image source={{ uri: banner }} style={{ width: "100%", height: "100%", borderRadius: 12 }} />
        ) : (
          <View style={styles.imageEmpty}>
            <Ionicons name="image-outline" size={28} color={colors.muted} />
            <Text style={styles.imageEmptyTxt}>Tap to upload background photo</Text>
            <Text style={styles.imageHint}>16:9 recommended • 1200×675</Text>
          </View>
        )}
        {banner ? <View style={styles.imageBadge}><Ionicons name="pencil" size={12} color={colors.ivory} /></View> : null}
      </TouchableOpacity>

      <Text style={styles.miniLbl}>Logo</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 }}>
        <TouchableOpacity onPress={() => pickImage("logo")} activeOpacity={0.85} style={styles.logoPicker} testID="pick-logo">
          {logo ? (
            <Image source={{ uri: logo }} style={{ width: "100%", height: "100%", borderRadius: 18 }} />
          ) : (
            <Ionicons name="image-outline" size={22} color={colors.muted} />
          )}
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.ivory, fontFamily: fontFamily.sansMed, fontSize: 13 }}>{logo ? "Logo set" : "Upload logo"}</Text>
          <Text style={{ color: colors.muted2, fontFamily: fontFamily.sans, fontSize: 11, marginTop: 2 }}>Square 1:1, e.g. 400×400</Text>
        </View>
        {logo ? (
          <TouchableOpacity onPress={() => setLogo("")} testID="clear-logo">
            <Ionicons name="close-circle" size={20} color={colors.red} />
          </TouchableOpacity>
        ) : null}
      </View>

      <Field label="Centre Name *" testID="ed-name" value={name} onChangeText={setName} />
      <Field label="Tagline" testID="ed-tagline" value={tagline} onChangeText={setTagline} placeholder="e.g. Premium coaching since 2010" />
      <Field label="Location *" testID="ed-location" value={location} onChangeText={setLocation} placeholder="Andheri, Mumbai" />
      <Field label="Google Maps Link" testID="ed-maps" value={mapsLink} onChangeText={setMapsLink} placeholder="https://maps.google.com/?q=..." autoCapitalize="none" />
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

      <Text style={[styles.miniLbl, { marginTop: 18 }]}>Faculty</Text>
      <View style={styles.facBox}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <TouchableOpacity onPress={() => pickImage("faculty")} style={styles.facPicker} testID="pick-faculty-photo">
            {facultyPhoto ? (
              <Image source={{ uri: facultyPhoto }} style={{ width: "100%", height: "100%", borderRadius: 30 }} />
            ) : (
              <Ionicons name="person-add" size={22} color={colors.muted2} />
            )}
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Field testID="fac-name" value={facultyName} onChangeText={setFacultyName} placeholder="Faculty name" />
            <Field testID="fac-degree" value={facultyDegree} onChangeText={setFacultyDegree} placeholder="Qualification" />
          </View>
        </View>
        <Button title="Add Faculty" onPress={addFaculty} variant="secondary" testID="ed-add-faculty" />
      </View>
      {faculty.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, marginTop: 12 }}>
          {faculty.map((f: any) => (
            <View key={f.id} style={styles.facCard}>
              <TouchableOpacity onPress={() => removeFaculty(f.id)} style={styles.facRemove} testID={`fac-rm-${f.id}`}>
                <Ionicons name="close-circle" size={18} color={colors.red} />
              </TouchableOpacity>
              {f.photo ? (
                <Image source={{ uri: f.photo }} style={styles.facCardImg} />
              ) : (
                <View style={[styles.facCardImg, { backgroundColor: colors.navy3, alignItems: "center", justifyContent: "center" }]}>
                  <Ionicons name="person" size={28} color={colors.muted} />
                </View>
              )}
              <Text style={styles.facCardName} numberOfLines={1}>{f.name}</Text>
              {!!f.degree && <Text style={styles.facCardDeg} numberOfLines={1}>{f.degree}</Text>}
            </View>
          ))}
        </ScrollView>
      ) : null}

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

function AdmissionsTab({ centreId }: any) {
  const [items, setItems] = useState<any[]>([]);
  const [creds, setCreds] = useState<{ email: string; password: string } | null>(null);

  const load = async () => {
    if (!centreId) return;
    try { setItems(await api.centreAdmissions() as any); } catch {}
  };
  useEffect(() => { load(); }, [centreId]);

  const setStatus = async (id: string, status: string) => {
    try {
      const r: any = await api.setAdmissionStatus(id, status);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (r.parent_credentials) setCreds(r.parent_credentials);
      load();
    } catch (e: any) { Alert.alert("Error", e.message); }
  };

  if (!centreId) return <Text style={{ color: colors.muted2 }}>Create your centre first.</Text>;
  return (
    <View>
      <Text style={styles.sectionTitle}>Admission Requests</Text>
      {items.map((a) => (
        <View key={a.id} style={styles.bkCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{a.student_name}</Text>
            <Text style={styles.rowSub}>{a.class_level} • {(a.subjects || []).join(", ") || "—"}</Text>
            {a.contact ? <Text style={styles.rowSub}>{a.contact} • {a.parent_email}</Text> : null}
            {a.note ? <Text style={[styles.rowSub, { fontStyle: "italic" }]}>“{a.note}”</Text> : null}
            <Text style={[styles.rowSub, { color: a.status === "pending" ? colors.orange : a.status === "accepted" ? colors.green : colors.red, fontFamily: fontFamily.sansBold, marginTop: 4 }]}>{a.status?.toUpperCase()}</Text>
          </View>
          {a.status === "pending" && (
            <View style={{ gap: 6 }}>
              <TouchableOpacity onPress={() => setStatus(a.id, "accepted")} style={[styles.bkBtn, { backgroundColor: colors.green }]} testID={`adm-acc-${a.id}`}>
                <Text style={{ color: colors.ivory, fontFamily: fontFamily.sansBold, fontSize: 11 }}>Accept</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setStatus(a.id, "rejected")} style={[styles.bkBtn, { backgroundColor: "rgba(224,92,92,0.2)", borderWidth: 1, borderColor: colors.red }]} testID={`adm-rej-${a.id}`}>
                <Text style={{ color: colors.red, fontFamily: fontFamily.sansBold, fontSize: 11 }}>Reject</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      ))}
      {items.length === 0 && <Text style={{ color: colors.muted2 }}>No admission requests yet.</Text>}

      {creds && (
        <View style={[styles.row, { borderColor: colors.gold, backgroundColor: "rgba(212,168,67,0.08)", flexDirection: "column", alignItems: "stretch" }]}>
          <Text style={{ color: colors.gold, fontFamily: fontFamily.sansBold, fontSize: 13, marginBottom: 6 }}>📋 Parent credentials — share once, never shown again</Text>
          <Text style={{ color: colors.lavender, fontFamily: fontFamily.mono }}>Email: <Text style={{ color: colors.ivory }}>{creds.email}</Text></Text>
          <Text style={{ color: colors.lavender, fontFamily: fontFamily.mono }}>Password: <Text style={{ color: colors.ivory }}>{creds.password}</Text></Text>
          <TouchableOpacity onPress={() => setCreds(null)} style={{ alignSelf: "flex-end", marginTop: 6 }}><Text style={{ color: colors.muted2 }}>Got it</Text></TouchableOpacity>
        </View>
      )}
    </View>
  );
}

function TimetableTab({ centreId }: any) {
  const [slots, setSlots] = useState<any[]>([]);
  const [day, setDay] = useState("Mon");
  const [start, setStart] = useState(""); const [end, setEnd] = useState("");
  const [subject, setSubject] = useState("");
  const days = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];

  const load = async () => {
    if (!centreId) return;
    try { setSlots(await api.getTimetable() as any); } catch {}
  };
  useEffect(() => { load(); }, [centreId]);

  const add = async () => {
    if (!start || !end || !subject.trim()) { Alert.alert("Missing", "Day, time and subject required"); return; }
    await api.addTimetableSlot({ day, start, end, subject: subject.trim(), batch_id: "", note: "" });
    setStart(""); setEnd(""); setSubject(""); load();
  };
  const del = async (id: string) => { await api.delTimetable(id); load(); };

  if (!centreId) return <Text style={{ color: colors.muted2 }}>Create your centre first.</Text>;
  return (
    <View>
      <Text style={styles.sectionTitle}>Add Slot</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
        {days.map((d) => (
          <TouchableOpacity key={d} onPress={() => setDay(d)} style={[styles.chipMini, day === d && styles.chipMiniActive]} testID={`tt-day-${d}`}>
            <Text style={[styles.chipMiniTxt, day === d && { color: colors.ivory }]}>{d}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="Start" testID="tt-start" value={start} onChangeText={setStart} placeholder="16:00" /></View>
        <View style={{ flex: 1 }}><Field label="End" testID="tt-end" value={end} onChangeText={setEnd} placeholder="18:00" /></View>
      </View>
      <Field label="Subject" testID="tt-subject" value={subject} onChangeText={setSubject} placeholder="Math" />
      <Button title="Add Slot" onPress={add} variant="gold" testID="tt-add" />

      <Text style={[styles.sectionTitle, { marginTop: 22 }]}>Weekly Schedule</Text>
      {slots.map((s) => (
        <View key={s.id} style={styles.row}>
          <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: "rgba(124,92,252,0.2)", alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: colors.lavender, fontFamily: fontFamily.sansBold, fontSize: 11 }}>{s.day}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{s.subject}</Text>
            <Text style={styles.rowSub}>{s.start} – {s.end}</Text>
          </View>
          <TouchableOpacity onPress={() => del(s.id)} style={{ padding: 6 }} testID={`tt-del-${s.id}`}><Ionicons name="trash" size={16} color={colors.red} /></TouchableOpacity>
        </View>
      ))}
      {slots.length === 0 && <Text style={{ color: colors.muted2 }}>No slots yet.</Text>}
    </View>
  );
}

function NotesTab({ centreId }: any) {
  const [notes, setNotes] = useState<any[]>([]);
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [fileB64, setFileB64] = useState("");
  const [fileName, setFileName] = useState("");

  const load = async () => {
    if (!centreId) return;
    try { setNotes(await api.getNotes() as any); } catch {}
  };
  useEffect(() => { load(); }, [centreId]);

  const pickDoc = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "image/*"], copyToCacheDirectory: true });
      if (res.canceled) return;
      const asset = res.assets?.[0];
      if (!asset) return;
      const base64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 });
      setFileB64(base64);
      setFileName(asset.name || "attachment");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e: any) { Alert.alert("Error", e.message); }
  };

  const add = async () => {
    if (!title.trim() || !subject.trim()) { Alert.alert("Missing", "Subject and title required"); return; }
    const r: any = await api.createNote({ subject: subject.trim(), chapter: chapter.trim(), title: title.trim(), body, file_b64: fileB64, file_name: fileName });
    if (r.tags?.length) Alert.alert("Auto-tagged", r.tags.join(", "));
    setSubject(""); setChapter(""); setTitle(""); setBody(""); setFileB64(""); setFileName(""); load();
  };
  const del = async (id: string) => { await api.delNote(id); load(); };

  if (!centreId) return <Text style={{ color: colors.muted2 }}>Create your centre first.</Text>;
  return (
    <View>
      <Text style={styles.sectionTitle}>Add Note</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="Subject" testID="nt-subject" value={subject} onChangeText={setSubject} placeholder="Math" /></View>
        <View style={{ flex: 1 }}><Field label="Chapter" testID="nt-chapter" value={chapter} onChangeText={setChapter} placeholder="Algebra" /></View>
      </View>
      <Field label="Title" testID="nt-title" value={title} onChangeText={setTitle} placeholder="Quadratic equations" />
      <Field label="Notes" testID="nt-body" value={body} onChangeText={setBody} multiline numberOfLines={5} style={{ height: 120, textAlignVertical: "top" }} />
      <TouchableOpacity onPress={pickDoc} style={[styles.row, { gap: 12 }]} testID="nt-pick-doc">
        <Ionicons name="document-attach" size={22} color={colors.gold} />
        <Text style={{ color: fileB64 ? colors.gold : colors.lavender, fontFamily: fontFamily.sansMed, flex: 1 }}>
          {fileB64 ? `📎 ${fileName} attached (${Math.round(fileB64.length * 3 / 4 / 1024)} KB)` : "Attach PDF or image (optional)"}
        </Text>
        {fileB64 ? <Ionicons name="checkmark-circle" size={18} color={colors.green} /> : <Ionicons name="add-circle-outline" size={18} color={colors.muted} />}
      </TouchableOpacity>
      <Button title="Publish Note (AI auto-tags it)" onPress={add} variant="gold" testID="nt-add" />

      <Text style={[styles.sectionTitle, { marginTop: 22 }]}>Published</Text>
      {notes.map((n) => (
        <View key={n.id} style={styles.row}>
          <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: "rgba(212,168,67,0.15)", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="document-text" size={16} color={colors.gold} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{n.title}</Text>
            <Text style={styles.rowSub}>{n.subject} • {n.chapter}</Text>
            {(n.tags || []).length > 0 && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 4 }}>
                {n.tags.slice(0, 4).map((t: string) => (
                  <View key={t} style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, backgroundColor: "rgba(124,92,252,0.18)" }}>
                    <Text style={{ color: colors.lavender, fontSize: 9, fontFamily: fontFamily.mono }}>#{t}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
          <TouchableOpacity onPress={() => del(n.id)} style={{ padding: 6 }} testID={`nt-del-${n.id}`}><Ionicons name="trash" size={16} color={colors.red} /></TouchableOpacity>
        </View>
      ))}
      {notes.length === 0 && <Text style={{ color: colors.muted2 }}>No notes yet.</Text>}
    </View>
  );
}

function StudentsTab({ centreId }: any) {
  const [students, setStudents] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [classLevel, setClassLevel] = useState("");
  const [subject, setSubject] = useState("");
  const [feeAmount, setFeeAmount] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [creds, setCreds] = useState<{ email: string; password: string } | null>(null);

  const load = async () => {
    if (!centreId) return;
    try { setStudents(await api.listStudents() as any); } catch {}
  };
  useEffect(() => { load(); }, [centreId]);

  const add = async () => {
    if (!name.trim()) { setErr("Name is required"); return; }
    setBusy(true); setErr("");
    try {
      const r: any = await api.createStudentOffline({
        name: name.trim(), contact: contact.trim(), class_level: classLevel.trim(),
        subject: subject.trim(), fee_amount: parseFloat(feeAmount) || 0,
        parent_email: parentEmail.trim(),
      });
      if (r.parent_credentials) setCreds(r.parent_credentials);
      setName(""); setContact(""); setClassLevel(""); setSubject(""); setFeeAmount(""); setParentEmail("");
      load();
    } catch (e: any) { setErr(e.message || "Failed"); }
    finally { setBusy(false); }
  };

  const remove = (s: any) => {
    Alert.alert("Remove student?", `Delete ${s.name} and all their attendance/fees records?`, [
      { text: "Cancel" },
      { text: "Delete", style: "destructive", onPress: async () => { await api.removeStudent(s.id); load(); } },
    ]);
  };

  const reset = async (s: any) => {
    try {
      const r: any = await api.resetParent(s.id);
      if (r.parent_credentials) setCreds(r.parent_credentials);
    } catch (e: any) { Alert.alert("Error", e.message); }
  };

  if (!centreId) return <Text style={{ color: colors.muted2 }}>Create your centre first.</Text>;
  return (
    <View>
      <Text style={styles.sectionTitle}>Add Student (creates parent login)</Text>
      <Field label="Student Name *" testID="st-name" value={name} onChangeText={setName} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="Contact" testID="st-contact" value={contact} onChangeText={setContact} keyboardType="phone-pad" /></View>
        <View style={{ flex: 1 }}><Field label="Class" testID="st-class" value={classLevel} onChangeText={setClassLevel} placeholder="10th Std" /></View>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="Subject" testID="st-subject" value={subject} onChangeText={setSubject} placeholder="Math" /></View>
        <View style={{ flex: 1 }}><Field label="Monthly Fee (₹)" testID="st-fee" value={feeAmount} onChangeText={setFeeAmount} keyboardType="numeric" /></View>
      </View>
      <Field label="Parent Email (optional — auto-generated if blank)" testID="st-pemail" value={parentEmail} onChangeText={setParentEmail} keyboardType="email-address" autoCapitalize="none" />
      {err ? <Text style={{ color: colors.red, marginBottom: 8 }}>{err}</Text> : null}
      <Button title="Add Student & Issue Parent Login" onPress={add} loading={busy} variant="gold" testID="st-add" />

      {creds && (
        <View style={[styles.row, { borderColor: colors.gold, backgroundColor: "rgba(212,168,67,0.08)", flexDirection: "column", alignItems: "stretch", marginTop: 12 }]}>
          <Text style={{ color: colors.gold, fontFamily: fontFamily.sansBold, fontSize: 13, marginBottom: 6 }}>📋 Parent credentials — copy & share now (won't be shown again)</Text>
          <Text style={{ color: colors.lavender, fontFamily: fontFamily.mono }}>Email: <Text style={{ color: colors.ivory }}>{creds.email}</Text></Text>
          <Text style={{ color: colors.lavender, fontFamily: fontFamily.mono }}>Password: <Text style={{ color: colors.ivory }}>{creds.password}</Text></Text>
          <TouchableOpacity onPress={() => setCreds(null)} style={{ alignSelf: "flex-end", marginTop: 6 }}><Text style={{ color: colors.muted2 }}>Got it</Text></TouchableOpacity>
        </View>
      )}

      <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Roster ({students.length})</Text>
      {students.map((s) => (
        <View key={s.id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{s.name}</Text>
            <Text style={styles.rowSub}>{[s.class_level, s.subject].filter(Boolean).join(" • ") || "—"}</Text>
            {(s.contact || s.fee_amount) ? <Text style={styles.rowSub}>{s.contact} {s.fee_amount ? `• ₹${s.fee_amount}/mo` : ""}</Text> : null}
            {s.parent_email ? <Text style={[styles.rowSub, { color: colors.lavender }]}>👪 {s.parent_email}</Text> : null}
          </View>
          <TouchableOpacity onPress={() => reset(s)} style={{ padding: 6 }} testID={`st-reset-${s.id}`}>
            <Ionicons name="refresh" size={16} color={colors.gold} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => remove(s)} style={{ padding: 6 }} testID={`st-del-${s.id}`}>
            <Ionicons name="trash" size={16} color={colors.red} />
          </TouchableOpacity>
        </View>
      ))}
      {students.length === 0 && <Text style={{ color: colors.muted2 }}>No students added yet.</Text>}
    </View>
  );
}

function AttendanceTab({ centreId }: any) {
  const [students, setStudents] = useState<any[]>([]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    if (!centreId) return;
    try {
      const [stu, att] = await Promise.all([api.listStudents(), api.getAttendance(date)]);
      setStudents(stu as any);
      setStatus(att as any);
    } catch {}
  }, [centreId, date]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (sid: string) => {
    const next = !status[sid];
    setBusy((b) => ({ ...b, [sid]: true }));
    setStatus((s) => ({ ...s, [sid]: next }));
    Haptics.selectionAsync().catch(() => {});
    try {
      await api.markAttendance(sid, date, next);
    } catch {
      setStatus((s) => ({ ...s, [sid]: !next }));
    } finally {
      setBusy((b) => ({ ...b, [sid]: false }));
    }
  };

  const presentCount = students.filter((s) => status[s.id]).length;
  const today = new Date().toISOString().slice(0, 10);

  if (!centreId) return <Text style={{ color: colors.muted2 }}>Create your centre first.</Text>;
  return (
    <View>
      <Text style={styles.sectionTitle}>Attendance</Text>
      <View style={styles.dateBar}>
        <Field testID="att-date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
        <TouchableOpacity onPress={() => setDate(today)} style={styles.todayChip} testID="att-today">
          <Ionicons name="today" size={14} color={colors.gold} />
          <Text style={{ color: colors.gold, fontFamily: fontFamily.sansBold, fontSize: 11 }}>Today</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.summaryRow}>
        <View style={[styles.summaryPill, { backgroundColor: "rgba(29,158,117,0.15)" }]}>
          <Text style={[styles.summaryNum, { color: colors.green }]}>{presentCount}</Text>
          <Text style={styles.summaryLbl}>Present</Text>
        </View>
        <View style={[styles.summaryPill, { backgroundColor: "rgba(224,92,92,0.15)" }]}>
          <Text style={[styles.summaryNum, { color: colors.red }]}>{students.length - presentCount}</Text>
          <Text style={styles.summaryLbl}>Absent</Text>
        </View>
        <View style={[styles.summaryPill, { backgroundColor: "rgba(124,92,252,0.15)" }]}>
          <Text style={[styles.summaryNum, { color: colors.violetL }]}>{students.length}</Text>
          <Text style={styles.summaryLbl}>Total</Text>
        </View>
      </View>

      {students.map((s) => {
        const present = !!status[s.id];
        return (
          <TouchableOpacity key={s.id} onPress={() => toggle(s.id)} activeOpacity={0.7} style={[styles.row, present && { borderColor: colors.green }]} testID={`att-${s.id}`}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowName}>{s.name}</Text>
              <Text style={styles.rowSub}>{[s.class_level, s.subject].filter(Boolean).join(" • ")}</Text>
            </View>
            <View style={[styles.checkBox, present && { backgroundColor: colors.green, borderColor: colors.green }]}>
              {present && <Ionicons name="checkmark" size={18} color={colors.ivory} />}
            </View>
          </TouchableOpacity>
        );
      })}
      {students.length === 0 && <Text style={{ color: colors.muted2 }}>Add students first to mark attendance.</Text>}
    </View>
  );
}

function HomeworkTab({ centreId }: any) {
  const [items, setItems] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [classLevel, setClassLevel] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");

  const load = async () => { try { setItems(await api.listHomework() as any); } catch {} };
  useEffect(() => { if (centreId) load(); }, [centreId]);

  const add = async () => {
    if (!title.trim()) { Alert.alert("Missing", "Title is required"); return; }
    await api.createHomework({ title: title.trim(), subject: subject.trim(), class_level: classLevel.trim(), description, due_date: dueDate });
    setTitle(""); setSubject(""); setClassLevel(""); setDescription(""); setDueDate("");
    load();
  };
  const del = async (id: string) => { await api.delHomework(id); load(); };

  if (!centreId) return <Text style={{ color: colors.muted2 }}>Create your centre first.</Text>;
  return (
    <View>
      <Text style={styles.sectionTitle}>Assign Homework</Text>
      <Field label="Title" testID="hw-title" value={title} onChangeText={setTitle} placeholder="Algebra Worksheet 3" />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="Subject" testID="hw-subject" value={subject} onChangeText={setSubject} placeholder="Math" /></View>
        <View style={{ flex: 1 }}><Field label="Class (optional)" testID="hw-class" value={classLevel} onChangeText={setClassLevel} placeholder="10th Std" /></View>
      </View>
      <Field label="Due Date" testID="hw-due" value={dueDate} onChangeText={setDueDate} placeholder="2026-05-20" />
      <Field label="Instructions" testID="hw-desc" value={description} onChangeText={setDescription} multiline numberOfLines={4} style={{ height: 100, textAlignVertical: "top" }} />
      <Button title="Assign Homework" onPress={add} variant="gold" testID="hw-add" />

      <Text style={[styles.sectionTitle, { marginTop: 22 }]}>Recent Assignments</Text>
      {items.map((h) => (
        <View key={h.id} style={styles.row}>
          <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: "rgba(124,92,252,0.18)", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="book" size={16} color={colors.lavender} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{h.title}</Text>
            <Text style={styles.rowSub}>{[h.subject, h.class_level].filter(Boolean).join(" • ") || "All classes"}{h.due_date ? ` • due ${h.due_date}` : ""}</Text>
          </View>
          <TouchableOpacity onPress={() => del(h.id)} style={{ padding: 6 }} testID={`hw-del-${h.id}`}><Ionicons name="trash" size={16} color={colors.red} /></TouchableOpacity>
        </View>
      ))}
      {items.length === 0 && <Text style={{ color: colors.muted2 }}>No homework assigned yet.</Text>}
    </View>
  );
}

function TestsTab({ centreId }: any) {
  const [items, setItems] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [classLevel, setClassLevel] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [venue, setVenue] = useState("");

  const load = async () => { try { setItems(await api.listTests() as any); } catch {} };
  useEffect(() => { if (centreId) load(); }, [centreId]);

  const add = async () => {
    if (!title.trim() || !date.trim()) { Alert.alert("Missing", "Title and date are required"); return; }
    await api.createTest({ title: title.trim(), subject: subject.trim(), class_level: classLevel.trim(), date, time, venue, note: "" });
    setTitle(""); setSubject(""); setClassLevel(""); setDate(""); setTime(""); setVenue("");
    load();
  };
  const del = async (id: string) => { await api.delTest(id); load(); };

  if (!centreId) return <Text style={{ color: colors.muted2 }}>Create your centre first.</Text>;
  return (
    <View>
      <Text style={styles.sectionTitle}>Schedule Test / Exam</Text>
      <Field label="Test Title" testID="te-title" value={title} onChangeText={setTitle} placeholder="Mid-term Math Test" />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="Subject" testID="te-subject" value={subject} onChangeText={setSubject} placeholder="Math" /></View>
        <View style={{ flex: 1 }}><Field label="Class" testID="te-class" value={classLevel} onChangeText={setClassLevel} placeholder="10th Std" /></View>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="Date *" testID="te-date" value={date} onChangeText={setDate} placeholder="2026-06-15" /></View>
        <View style={{ flex: 1 }}><Field label="Time" testID="te-time" value={time} onChangeText={setTime} placeholder="10:00" /></View>
      </View>
      <Field label="Venue" testID="te-venue" value={venue} onChangeText={setVenue} placeholder="Hall A" />
      <Button title="Schedule & Notify Parents" onPress={add} variant="gold" testID="te-add" />

      <Text style={[styles.sectionTitle, { marginTop: 22 }]}>Upcoming Tests</Text>
      {items.map((t) => (
        <View key={t.id} style={styles.row}>
          <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: "rgba(212,168,67,0.15)", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="trophy" size={16} color={colors.gold} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowName}>{t.title}</Text>
            <Text style={styles.rowSub}>{[t.subject, t.class_level].filter(Boolean).join(" • ")} • {t.date}{t.time ? ` ${t.time}` : ""}{t.venue ? ` • ${t.venue}` : ""}</Text>
          </View>
          <TouchableOpacity onPress={() => del(t.id)} style={{ padding: 6 }} testID={`te-del-${t.id}`}><Ionicons name="trash" size={16} color={colors.red} /></TouchableOpacity>
        </View>
      ))}
      {items.length === 0 && <Text style={{ color: colors.muted2 }}>No tests scheduled.</Text>}
    </View>
  );
}

function ReportsTab({ centreId }: any) {
  const [students, setStudents] = useState<any[]>([]);
  const [studentId, setStudentId] = useState("");
  const [period, setPeriod] = useState("");
  const [marks, setMarks] = useState<any[]>([]);
  const [mSubj, setMSubj] = useState("");
  const [mScore, setMScore] = useState("");
  const [mMax, setMMax] = useState("");
  const [attPct, setAttPct] = useState("");
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState<any[]>([]);

  useEffect(() => { (async () => { if (centreId) try { setStudents(await api.listStudents() as any); } catch {} })(); }, [centreId]);
  useEffect(() => {
    (async () => {
      if (studentId) try { setRecent(await api.studentReports(studentId) as any); } catch {}
    })();
  }, [studentId]);

  const addMark = () => {
    if (!mSubj.trim() || !mScore || !mMax) return;
    setMarks((m) => [...m, { subject: mSubj.trim(), score: parseFloat(mScore), max: parseFloat(mMax) }]);
    setMSubj(""); setMScore(""); setMMax("");
  };
  const save = async () => {
    if (!studentId || !period.trim() || marks.length === 0) { Alert.alert("Missing", "Pick a student, set period & add at least one mark"); return; }
    setBusy(true);
    try {
      await api.createReport({
        student_id: studentId, period: period.trim(), marks,
        attendance_pct: attPct ? parseFloat(attPct) : null, remarks,
      });
      setPeriod(""); setMarks([]); setRemarks(""); setAttPct("");
      const r = await api.studentReports(studentId);
      setRecent(r as any);
      Alert.alert("Saved", "Report card created. Parents can now download the PDF.");
    } catch (e: any) { Alert.alert("Error", e.message); }
    finally { setBusy(false); }
  };

  const exportPdf = async (rid: string) => {
    try {
      const r: any = await api.reportHtml(rid);
      const { uri } = await Print.printToFileAsync({ html: r.html, base64: false });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Share Report Card" });
      } else {
        Alert.alert("Saved", `PDF saved to ${uri}`);
      }
    } catch (e: any) { Alert.alert("Error", e.message); }
  };

  if (!centreId) return <Text style={{ color: colors.muted2 }}>Create your centre first.</Text>;
  return (
    <View>
      <Text style={styles.sectionTitle}>New Report Card</Text>
      <Text style={styles.miniLbl}>Select Student</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 8 }}>
        {students.map((s) => (
          <TouchableOpacity key={s.id} onPress={() => setStudentId(s.id)} style={[styles.chipMini, studentId === s.id && styles.chipMiniActive]} testID={`rep-stu-${s.id}`}>
            <Text style={[styles.chipMiniTxt, studentId === s.id && { color: colors.ivory }]}>{s.name}</Text>
          </TouchableOpacity>
        ))}
        {students.length === 0 && <Text style={{ color: colors.muted2 }}>Add students first.</Text>}
      </ScrollView>
      <Field label="Period" testID="rep-period" value={period} onChangeText={setPeriod} placeholder="Term 1 / May 2026" />
      <Field label="Attendance %" testID="rep-att" value={attPct} onChangeText={setAttPct} keyboardType="numeric" placeholder="92" />

      <Text style={styles.miniLbl}>Add Marks (subject + score + max)</Text>
      <View style={{ flexDirection: "row", gap: 6 }}>
        <View style={{ flex: 2 }}><Field testID="rep-subj" value={mSubj} onChangeText={setMSubj} placeholder="Math" /></View>
        <View style={{ flex: 1 }}><Field testID="rep-score" value={mScore} onChangeText={setMScore} keyboardType="numeric" placeholder="85" /></View>
        <View style={{ flex: 1 }}><Field testID="rep-max" value={mMax} onChangeText={setMMax} keyboardType="numeric" placeholder="100" /></View>
        <TouchableOpacity onPress={addMark} style={{ paddingHorizontal: 12, paddingVertical: 14, borderRadius: 12, backgroundColor: colors.violet, alignItems: "center", justifyContent: "center", marginBottom: 14 }} testID="rep-add-mark">
          <Ionicons name="add" size={18} color={colors.ivory} />
        </TouchableOpacity>
      </View>
      {marks.map((m, i) => (
        <View key={i} style={[styles.row, { paddingVertical: 8 }]}>
          <Text style={{ color: colors.ivory, flex: 1, fontFamily: fontFamily.sansMed }}>{m.subject}</Text>
          <Text style={{ color: colors.gold, fontFamily: fontFamily.sansBold }}>{m.score}/{m.max}</Text>
          <TouchableOpacity onPress={() => setMarks((arr) => arr.filter((_, j) => j !== i))} style={{ padding: 6, marginLeft: 8 }}><Ionicons name="close" size={14} color={colors.red} /></TouchableOpacity>
        </View>
      ))}
      <Field label="Remarks" testID="rep-remarks" value={remarks} onChangeText={setRemarks} multiline numberOfLines={3} style={{ height: 80, textAlignVertical: "top" }} />
      <Button title="Save Report Card" onPress={save} loading={busy} variant="gold" testID="rep-save" />

      {recent.length > 0 && (
        <>
          <Text style={[styles.sectionTitle, { marginTop: 22 }]}>Recent Reports</Text>
          {recent.map((r: any) => (
            <View key={r.id} style={[styles.row, { gap: 10 }]}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: "rgba(29,158,117,0.18)", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="ribbon" size={16} color={colors.green} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowName}>{r.period}</Text>
                <Text style={styles.rowSub}>{(r.marks || []).length} subjects{r.attendance_pct != null ? ` • ${r.attendance_pct}% attendance` : ""}</Text>
              </View>
              <TouchableOpacity onPress={() => exportPdf(r.id)} style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: "rgba(212,168,67,0.18)" }} testID={`rep-pdf-${r.id}`}>
                <Ionicons name="download" size={12} color={colors.gold} />
                <Text style={{ color: colors.gold, fontFamily: fontFamily.sansBold, fontSize: 11 }}>PDF</Text>
              </TouchableOpacity>
            </View>
          ))}
        </>
      )}
    </View>
  );
}

function LeadsTab({ centreId }: any) {
  const [data, setData] = useState<any>(null);
  useEffect(() => { (async () => { if (centreId) try { setData(await api.centreLeads()); } catch {} })(); }, [centreId]);
  if (!centreId) return <Text style={{ color: colors.muted2 }}>Create your centre first.</Text>;
  if (!data) return <Text style={{ color: colors.muted2 }}>Loading…</Text>;
  const max = Math.max(1, ...(data.daily || []).map((d: any) => d.count));
  return (
    <View>
      <Text style={styles.sectionTitle}>Lead &amp; Conversion</Text>
      <View style={styles.statsGrid}>
        <StatCard label="Total Leads" value={data.total} icon="people" color={colors.violet} />
        <StatCard label="Accepted" value={data.accepted} icon="checkmark-circle" color={colors.green} />
        <StatCard label="Pending" value={data.pending} icon="time" color={colors.orange} />
        <StatCard label="Conversion" value={`${data.conversion_pct}%`} icon="trending-up" color={colors.gold} />
      </View>
      <Text style={styles.miniLbl}>Last 7 Days</Text>
      <View style={styles.barChart}>
        {(data.daily || []).length === 0 ? (
          <Text style={{ color: colors.muted2 }}>No leads in the last week.</Text>
        ) : (
          data.daily.map((d: any) => (
            <View key={d.date} style={{ alignItems: "center", flex: 1, gap: 4 }}>
              <View style={{ height: 100, justifyContent: "flex-end" }}>
                <View style={{ width: 18, height: (d.count / max) * 100, backgroundColor: colors.gold, borderRadius: 4 }} />
              </View>
              <Text style={{ color: colors.muted2, fontSize: 9, fontFamily: fontFamily.mono }}>{d.date.slice(5)}</Text>
              <Text style={{ color: colors.gold, fontSize: 11, fontFamily: fontFamily.sansBold }}>{d.count}</Text>
            </View>
          ))
        )}
      </View>
      <View style={[styles.row, { backgroundColor: "rgba(124,92,252,0.10)", borderColor: colors.violet }]}>
        <Ionicons name="bulb" size={20} color={colors.violetL} />
        <Text style={{ color: colors.lavender, fontFamily: fontFamily.sans, fontSize: 12, flex: 1, marginLeft: 8 }}>
          {data.conversion_pct >= 50
            ? "Great conversion! Keep responding to admission requests within 24 hours."
            : "Tip: Respond to pending admission requests faster — conversion peaks below 24h."}
        </Text>
      </View>
    </View>
  );
}

function FeesTab({ centreId }: any) {
  const [students, setStudents] = useState<any[]>([]);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [paidMap, setPaidMap] = useState<Record<string, { paid: boolean; amount: number }>>({});

  const load = useCallback(async () => {
    if (!centreId) return;
    try {
      const [stu, fee] = await Promise.all([api.listStudents(), api.getFees(month)]);
      setStudents(stu as any);
      setPaidMap(fee as any);
    } catch {}
  }, [centreId, month]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (s: any) => {
    const cur = paidMap[s.id];
    const next = !(cur?.paid);
    setPaidMap((p) => ({ ...p, [s.id]: { paid: next, amount: cur?.amount || s.fee_amount || 0 } }));
    Haptics.notificationAsync(next ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
    try {
      await api.markFees(s.id, month, next, s.fee_amount || 0);
    } catch {
      setPaidMap((p) => ({ ...p, [s.id]: { paid: !next, amount: cur?.amount || s.fee_amount || 0 } }));
    }
  };

  const paidCount = Object.values(paidMap).filter((v) => v.paid).length;
  const totalPaid = students.reduce((sum, s) => sum + (paidMap[s.id]?.paid ? (s.fee_amount || 0) : 0), 0);
  const totalDue = students.reduce((sum, s) => sum + (s.fee_amount || 0), 0);
  const thisMonth = new Date().toISOString().slice(0, 7);

  if (!centreId) return <Text style={{ color: colors.muted2 }}>Create your centre first.</Text>;
  return (
    <View>
      <Text style={styles.sectionTitle}>Fees Tracker</Text>
      <View style={styles.dateBar}>
        <Field testID="fee-month" value={month} onChangeText={setMonth} placeholder="YYYY-MM" />
        <TouchableOpacity onPress={() => setMonth(thisMonth)} style={styles.todayChip} testID="fee-this-month">
          <Ionicons name="calendar" size={14} color={colors.gold} />
          <Text style={{ color: colors.gold, fontFamily: fontFamily.sansBold, fontSize: 11 }}>This Month</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.summaryRow}>
        <View style={[styles.summaryPill, { backgroundColor: "rgba(29,158,117,0.15)" }]}>
          <Text style={[styles.summaryNum, { color: colors.green }]}>₹{totalPaid.toLocaleString()}</Text>
          <Text style={styles.summaryLbl}>Collected</Text>
        </View>
        <View style={[styles.summaryPill, { backgroundColor: "rgba(232,136,58,0.15)" }]}>
          <Text style={[styles.summaryNum, { color: colors.orange }]}>₹{(totalDue - totalPaid).toLocaleString()}</Text>
          <Text style={styles.summaryLbl}>Pending</Text>
        </View>
        <View style={[styles.summaryPill, { backgroundColor: "rgba(212,168,67,0.15)" }]}>
          <Text style={[styles.summaryNum, { color: colors.gold }]}>{paidCount}/{students.length}</Text>
          <Text style={styles.summaryLbl}>Paid</Text>
        </View>
      </View>

      {students.map((s) => {
        const paid = paidMap[s.id]?.paid;
        return (
          <TouchableOpacity key={s.id} onPress={() => toggle(s)} activeOpacity={0.7} style={[styles.row, paid && { borderColor: colors.gold }]} testID={`fee-${s.id}`}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowName}>{s.name}</Text>
              <Text style={styles.rowSub}>{[s.class_level, s.subject].filter(Boolean).join(" • ")} • ₹{s.fee_amount || 0}/mo</Text>
            </View>
            <View style={[styles.feePill, paid ? { backgroundColor: colors.green } : { backgroundColor: "rgba(232,136,58,0.18)", borderWidth: 1, borderColor: colors.orange }]}>
              <Ionicons name={paid ? "checkmark" : "time"} size={12} color={paid ? colors.ivory : colors.orange} />
              <Text style={{ color: paid ? colors.ivory : colors.orange, fontFamily: fontFamily.sansBold, fontSize: 11 }}>{paid ? "Paid" : "Due"}</Text>
            </View>
          </TouchableOpacity>
        );
      })}
      {students.length === 0 && <Text style={{ color: colors.muted2 }}>Add students first to track fees.</Text>}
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
  dateBar: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginBottom: 8 },
  todayChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 14, borderRadius: 12, backgroundColor: "rgba(212,168,67,0.12)", borderWidth: 1, borderColor: colors.gold, marginBottom: 14 },
  summaryRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  summaryPill: { flex: 1, paddingHorizontal: 10, paddingVertical: 12, borderRadius: 12, alignItems: "center" },
  summaryNum: { fontFamily: fontFamily.serif, fontSize: 18 },
  summaryLbl: { fontFamily: fontFamily.mono, color: colors.muted, fontSize: 9, letterSpacing: 1.5, marginTop: 2, textTransform: "uppercase" },
  checkBox: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.muted, alignItems: "center", justifyContent: "center" },
  feePill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  bannerPicker: { width: "100%", height: 160, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.navy2, overflow: "hidden", marginBottom: 14 },
  imageEmpty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 6 },
  imageEmptyTxt: { color: colors.lavender, fontFamily: fontFamily.sansMed, fontSize: 13 },
  imageHint: { color: colors.muted, fontFamily: fontFamily.mono, fontSize: 10, letterSpacing: 1 },
  imageBadge: { position: "absolute", right: 10, top: 10, width: 28, height: 28, borderRadius: 14, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" },
  logoPicker: { width: 64, height: 64, borderRadius: 18, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  facBox: { padding: 12, borderRadius: 14, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, gap: 8 },
  facPicker: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.navy3, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  facCard: { width: 110, padding: 8, borderRadius: 12, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, alignItems: "center" },
  facCardImg: { width: 80, height: 80, borderRadius: 40, marginBottom: 6 },
  facCardName: { color: colors.ivory, fontFamily: fontFamily.sansBold, fontSize: 11, textAlign: "center" },
  facCardDeg: { color: colors.muted2, fontFamily: fontFamily.sans, fontSize: 10, textAlign: "center", marginTop: 2 },
  facRemove: { position: "absolute", right: -4, top: -4, zIndex: 2 },
});

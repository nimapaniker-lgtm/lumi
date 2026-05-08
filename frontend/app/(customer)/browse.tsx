import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, FlatList, Image, RefreshControl, ActivityIndicator,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { api } from "../../src/api";
import { useAuth } from "../../src/auth";
import { colors, fontFamily, CLASSES, PLACEHOLDER_BANNERS, HERO_BG } from "../../src/theme";
import { AmbientOrbs } from "../../src/AmbientOrbs";

type Centre = any;

export default function Browse() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"recommended" | "rating" | "completeness">("recommended");
  const [centres, setCentres] = useState<Centre[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [recos, setRecos] = useState<any[]>([]);
  const [recoSummary, setRecoSummary] = useState<string>("");
  const [recoLoading, setRecoLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await api.listCentres({ class_level: classFilter || undefined, q: search || undefined });
      let arr = res as Centre[];
      if (sortBy === "rating") arr = [...arr].sort((a, b) => (b.rating || 0) - (a.rating || 0));
      else if (sortBy === "completeness") arr = [...arr].sort((a, b) => (b.profile_completeness || 0) - (a.profile_completeness || 0));
      else arr = [...arr].sort((a, b) => {
        // recommended: verified first, then rating, then completeness
        const va = a.verified ? 1 : 0; const vb = b.verified ? 1 : 0;
        if (va !== vb) return vb - va;
        return (b.rating || 0) - (a.rating || 0);
      });
      setCentres(arr);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [classFilter, search, sortBy]);

  const loadNotifs = useCallback(async () => {
    if (!user) { setUnreadCount(0); return; }
    try {
      const list = await api.notifications();
      setUnreadCount((list as any[]).filter((n: any) => !n.read).length);
    } catch {}
  }, [user]);

  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { loadNotifs(); }, [loadNotifs]));

  const fetchRecos = async () => {
    setRecoLoading(true);
    Haptics.selectionAsync().catch(() => {});
    try {
      const r = await api.recommendations({ class_level: classFilter || undefined });
      setRecos(r.recommendations || []);
      setRecoSummary(r.summary || "");
    } catch (e: any) {
      setRecoSummary("Could not fetch AI picks. Try again.");
    } finally {
      setRecoLoading(false);
    }
  };

  const heroSubtitle = useMemo(() => (
    user ? `Welcome back, ${user.name.split(" ")[0]}` : "Find your perfect tuition centre"
  ), [user]);

  return (
    <View style={styles.root}>
      <Image source={{ uri: HERO_BG }} style={[StyleSheet.absoluteFillObject, { opacity: 0.35 }]} blurRadius={80} />
      <View style={[StyleSheet.absoluteFillObject, { backgroundColor: "rgba(11,15,46,0.92)" }]} />
      <AmbientOrbs count={2} />

      <FlatList
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 120, paddingHorizontal: 20 }}
        data={centres}
        keyExtractor={(c) => c.id}
        ListHeaderComponent={
          <View>
            <View style={styles.topbar}>
              <View>
                <Text style={styles.eyebrow}>Lumiqo</Text>
                <Text style={styles.subtitle}>{heroSubtitle}</Text>
              </View>
              <TouchableOpacity testID="open-notifications" onPress={() => router.push("/notifications")} style={styles.bell}>
                <Ionicons name="notifications" size={20} color={colors.lavender} />
                {unreadCount > 0 && <View style={styles.bellDot}><Text style={styles.bellDotTxt}>{unreadCount}</Text></View>}
              </TouchableOpacity>
            </View>

            <Text style={styles.heroTitle}>Discover{"\n"}premium centres.</Text>

            <View style={styles.searchBox}>
              <Ionicons name="search" size={18} color={colors.muted2} />
              <TextInput
                testID="search-input"
                placeholder="Search subject, centre, area..."
                placeholderTextColor={colors.muted}
                style={styles.searchInput}
                value={search}
                onChangeText={setSearch}
                onSubmitEditing={load}
                returnKeyType="search"
              />
              {!!search && (
                <TouchableOpacity onPress={() => { setSearch(""); setTimeout(load, 0); }}>
                  <Ionicons name="close-circle" size={18} color={colors.muted} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
              <Chip label="All" active={classFilter === null} onPress={() => setClassFilter(null)} testID="chip-all" />
              {CLASSES.map((c) => (
                <Chip key={c} label={c} active={classFilter === c} onPress={() => setClassFilter(c)} testID={`chip-${c}`} />
              ))}
            </ScrollView>

            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
              <Text style={[styles.sectionEyebrow, { marginBottom: 0 }]}>SORT BY</Text>
              <View style={{ flexDirection: "row", gap: 6 }}>
                <SortPill label="Recommended" active={sortBy === "recommended"} onPress={() => setSortBy("recommended")} testID="sort-rec" />
                <SortPill label="Top Rated" active={sortBy === "rating"} onPress={() => setSortBy("rating")} testID="sort-rating" />
                <SortPill label="Most Complete" active={sortBy === "completeness"} onPress={() => setSortBy("completeness")} testID="sort-comp" />
              </View>
            </View>

            <TouchableOpacity testID="ai-pick-btn" onPress={fetchRecos} activeOpacity={0.85}>
              <LinearGradient
                colors={["rgba(212,168,67,0.22)", "rgba(124,92,252,0.22)"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={styles.aiCta}
              >
                <View style={styles.aiIcon}>
                  <Ionicons name="sparkles" size={18} color={colors.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.aiTitle}>AI picks for you</Text>
                  <Text style={styles.aiBody}>{recoLoading ? "Curating..." : (recoSummary || "Tap to get personalised recommendations")}</Text>
                </View>
                {recoLoading ? <ActivityIndicator color={colors.gold} /> : <Ionicons name="arrow-forward" size={18} color={colors.gold} />}
              </LinearGradient>
            </TouchableOpacity>

            {recos.length > 0 && (
              <View style={{ marginTop: 14 }}>
                <Text style={styles.sectionEyebrow}>RECOMMENDED FOR YOU</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 8 }}>
                  {recos.map((c, i) => (
                    <TouchableOpacity key={c.id} onPress={() => router.push(`/centre/${c.id}`)} style={styles.recoCard}>
                      <Image source={{ uri: c.banner || PLACEHOLDER_BANNERS[i % PLACEHOLDER_BANNERS.length] }} style={styles.recoBanner} />
                      <View style={styles.recoBody}>
                        <Text style={styles.recoName} numberOfLines={1}>{c.name}</Text>
                        <Text style={styles.recoWhy} numberOfLines={3}>{c.why}</Text>
                        <View style={styles.ratingRow}>
                          <Ionicons name="star" size={12} color={colors.gold} />
                          <Text style={styles.ratingTxt}>{(c.rating || 4.7).toFixed(1)}</Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <Text style={[styles.sectionEyebrow, { marginTop: 18 }]}>{centres.length} CENTRES NEAR YOU</Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <CentreCard centre={item} bannerFallback={PLACEHOLDER_BANNERS[index % PLACEHOLDER_BANNERS.length]} onPress={() => router.push(`/centre/${item.id}`)} />
        )}
        ListEmptyComponent={
          loading ? (
            <View style={{ paddingVertical: 40, alignItems: "center" }}>
              <ActivityIndicator color={colors.violet} />
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <Ionicons name="school-outline" size={40} color={colors.muted} />
              <Text style={styles.emptyTitle}>No centres yet</Text>
              <Text style={styles.emptyBody}>
                {user?.role === "centre_admin" ? "Create your centre profile to get listed." :
                  user?.role === "super_admin" ? "Add centres to your platform from the dashboard." :
                  "Be the first — register a centre or check back soon."}
              </Text>
            </View>
          )
        }
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.violet} />}
      />
    </View>
  );
}

function Chip({ label, active, onPress, testID }: { label: string; active: boolean; onPress: () => void; testID?: string }) {
  return (
    <TouchableOpacity testID={testID} onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipTxt, active && styles.chipTxtActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function SortPill({ label, active, onPress, testID }: { label: string; active: boolean; onPress: () => void; testID?: string }) {
  return (
    <TouchableOpacity onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }} style={[styles.sortPill, active && styles.sortPillActive]} testID={testID}>
      <Text style={[styles.sortPillTxt, active && { color: colors.gold }]}>{label}</Text>
    </TouchableOpacity>
  );
}

function CentreCard({ centre, onPress, bannerFallback }: { centre: any; onPress: () => void; bannerFallback: string }) {
  const banner = centre.banner || bannerFallback;
  return (
    <TouchableOpacity testID={`centre-card-${centre.id}`} onPress={onPress} activeOpacity={0.9} style={styles.card}>
      <Image source={{ uri: banner }} style={styles.cardBanner} />
      <LinearGradient colors={["transparent", "rgba(11,15,46,0.95)"]} style={styles.cardOverlay} />
      <View style={styles.cardBody}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={styles.cardName} numberOfLines={1}>{centre.name}</Text>
              {centre.verified ? <Ionicons name="checkmark-circle" size={14} color={colors.gold} /> : null}
            </View>
            {!!centre.location && <Text style={styles.cardSub}><Ionicons name="location" size={11} color={colors.gold} /> {centre.location}</Text>}
          </View>
          <View style={styles.ratingPill}>
            <Ionicons name="star" size={11} color={colors.gold} />
            <Text style={styles.ratingTxtPill}>{(centre.rating || 4.7).toFixed(1)}</Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
          {(centre.classes || []).slice(0, 4).map((c: string) => (
            <View key={c} style={styles.tag}><Text style={styles.tagTxt}>{c}</Text></View>
          ))}
        </View>
        <View style={styles.metaRow}>
          {!!centre.timing && <Meta icon="time-outline" text={centre.timing} />}
          {!!centre.fee && <Meta icon="pricetag-outline" text={centre.fee} />}
        </View>
      </View>
    </TouchableOpacity>
  );
}

function Meta({ icon, text }: { icon: any; text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Ionicons name={icon} size={12} color={colors.muted2} />
      <Text style={styles.metaTxt}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navy },
  topbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  eyebrow: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 22 },
  subtitle: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 12, marginTop: 2 },
  bell: { width: 42, height: 42, borderRadius: 21, backgroundColor: "rgba(255,255,255,0.06)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
  bellDot: { position: "absolute", top: -2, right: -2, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: colors.gold, paddingHorizontal: 4, alignItems: "center", justifyContent: "center" },
  bellDotTxt: { fontFamily: fontFamily.sansBold, fontSize: 10, color: colors.navy },
  heroTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 32, lineHeight: 38, marginTop: 12 },
  searchBox: { marginTop: 16, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  searchInput: { flex: 1, color: colors.ivory, fontFamily: fontFamily.sans, fontSize: 14 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.navy2 },
  chipActive: { backgroundColor: colors.violet, borderColor: colors.violet },
  chipTxt: { color: colors.muted2, fontFamily: fontFamily.sansMed, fontSize: 12 },
  chipTxtActive: { color: colors.ivory },
  aiCta: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: "rgba(212,168,67,0.35)", marginTop: 4 },
  aiIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: "rgba(212,168,67,0.18)", alignItems: "center", justifyContent: "center" },
  aiTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 16 },
  aiBody: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 12, marginTop: 2 },
  sectionEyebrow: { fontFamily: fontFamily.mono, color: colors.muted, fontSize: 10, letterSpacing: 2, marginBottom: 8 },
  recoCard: { width: 240, borderRadius: 16, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  recoBanner: { width: "100%", height: 100 },
  recoBody: { padding: 12 },
  recoName: { fontFamily: fontFamily.sansBold, color: colors.ivory, fontSize: 14 },
  recoWhy: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 11, marginTop: 4, lineHeight: 14 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 8 },
  ratingTxt: { color: colors.gold, fontFamily: fontFamily.sansMed, fontSize: 12 },
  card: { borderRadius: 18, overflow: "hidden", backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, marginBottom: 14 },
  cardBanner: { width: "100%", height: 160 },
  cardOverlay: { position: "absolute", left: 0, right: 0, top: 0, height: 160 },
  cardBody: { padding: 14 },
  cardName: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 18 },
  cardSub: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 12, marginTop: 4 },
  ratingPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: "rgba(212,168,67,0.18)" },
  ratingTxtPill: { color: colors.gold, fontFamily: fontFamily.sansBold, fontSize: 12 },
  tag: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: "rgba(124,92,252,0.18)" },
  tagTxt: { color: colors.lavender, fontFamily: fontFamily.sansMed, fontSize: 10 },
  metaRow: { flexDirection: "row", gap: 14, marginTop: 10 },
  metaTxt: { color: colors.muted2, fontFamily: fontFamily.sans, fontSize: 11 },
  emptyBox: { alignItems: "center", paddingVertical: 40, gap: 8 },
  emptyTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 18 },
  emptyBody: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 13, textAlign: "center", paddingHorizontal: 30 },
  sortPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.navy2 },
  sortPillActive: { borderColor: colors.gold, backgroundColor: "rgba(212,168,67,0.12)" },
  sortPillTxt: { color: colors.muted2, fontFamily: fontFamily.sansMed, fontSize: 10 },
});

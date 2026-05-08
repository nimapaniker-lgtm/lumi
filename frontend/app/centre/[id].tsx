import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, ActivityIndicator, Share, Linking } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { api } from "../../src/api";
import { Button } from "../../src/Button";
import { colors, fontFamily, FACULTY_AVATARS, PLACEHOLDER_BANNERS } from "../../src/theme";
import { useAuth } from "../../src/auth";

export default function CentreDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [centre, setCentre] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api.getCentre(String(id)).then((c) => setCentre(c)).catch(() => {}).finally(() => setLoading(false));
  }, [id]);

  if (loading) return (
    <View style={[styles.center, { paddingTop: insets.top + 60 }]}>
      <ActivityIndicator color={colors.violet} size="large" />
    </View>
  );
  if (!centre) return (
    <View style={[styles.center, { paddingTop: insets.top + 60 }]}>
      <Text style={{ color: colors.muted2 }}>Centre not found.</Text>
    </View>
  );

  const banner = centre.banner || PLACEHOLDER_BANNERS[0];

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} stickyHeaderIndices={[]}>
        <View>
          <Image source={{ uri: banner }} style={styles.banner} />
          <LinearGradient colors={["rgba(11,15,46,0.5)", "transparent", "rgba(11,15,46,0.95)"]} style={StyleSheet.absoluteFillObject} />
          <View style={[styles.headerBar, { top: insets.top + 8 }]}>
            <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn} testID="centre-back">
              <Ionicons name="chevron-back" size={20} color={colors.ivory} />
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
            <View style={[styles.iconBtn, { flexDirection: "row", paddingHorizontal: 12, gap: 6 }]}>
              <Ionicons name="star" size={14} color={colors.gold} />
              <Text style={{ color: colors.gold, fontFamily: fontFamily.sansBold, fontSize: 12 }}>{(centre.rating || 4.7).toFixed(1)}</Text>
            </View>
            <TouchableOpacity onPress={() => Share.share({ message: `Check out ${centre.name} on Lumiqo — ${centre.location}\n${process.env.EXPO_PUBLIC_BACKEND_URL || ""}/centre/${centre.id}` })} style={styles.iconBtn} testID="share-centre">
              <Ionicons name="share-outline" size={18} color={colors.ivory} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.body}>
          <Text style={styles.eyebrow}>{centre.location?.toUpperCase() || "TUITION CENTRE"}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={[styles.title, { flex: 1 }]}>{centre.name}</Text>
            {centre.verified ? (
              <View style={styles.verifiedPill}>
                <Ionicons name="checkmark-circle" size={14} color={colors.gold} />
                <Text style={styles.verifiedTxt}>Verified</Text>
              </View>
            ) : null}
          </View>
          {!!centre.tagline && <Text style={styles.tagline}>{centre.tagline}</Text>}
          {!!centre.maps_link && (
            <TouchableOpacity onPress={() => Linking.openURL(centre.maps_link)} style={styles.mapsLinkBtn} testID="open-maps-detail">
              <Ionicons name="map" size={14} color={colors.gold} />
              <Text style={styles.mapsLinkTxt}>Open in Google Maps</Text>
            </TouchableOpacity>
          )}

          <View style={styles.metaRow}>
            {!!centre.timing && <Meta icon="time-outline" text={centre.timing} />}
            {!!centre.fee && <Meta icon="pricetag-outline" text={centre.fee} />}
            {!!centre.phone && <Meta icon="call-outline" text={centre.phone} />}
          </View>

          {!!centre.about && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>About</Text>
              <Text style={styles.body2}>{centre.about}</Text>
            </View>
          )}

          {(centre.subjects && centre.subjects.length > 0) && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Subjects</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {centre.subjects.map((s: string) => (
                  <View key={s} style={styles.subjChip}><Text style={styles.subjTxt}>{s}</Text></View>
                ))}
              </View>
            </View>
          )}

          {(centre.classes && centre.classes.length > 0) && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Classes Offered</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {centre.classes.map((c: string) => (
                  <View key={c} style={[styles.subjChip, { backgroundColor: "rgba(212,168,67,0.15)" }]}>
                    <Text style={[styles.subjTxt, { color: colors.gold }]}>{c}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {(centre.faculty && centre.faculty.length > 0) && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Faculty</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                {centre.faculty.map((f: any, i: number) => (
                  <View key={f.id || i} style={styles.facCard}>
                    <Image source={{ uri: f.photo || FACULTY_AVATARS[i % FACULTY_AVATARS.length] }} style={styles.facImg} />
                    <Text style={styles.facName} numberOfLines={1}>{f.name}</Text>
                    {!!f.degree && <Text style={styles.facDeg} numberOfLines={1}>{f.degree}</Text>}
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          {(centre.batches && centre.batches.length > 0) && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Available Batches</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {centre.batches.map((b: any) => (
                  <View key={b.id} style={styles.slotChip}>
                    <Text style={styles.slotTxt}>{b.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Reviews ({centre.review_count || 0})</Text>
            {(centre.reviews || []).slice(0, 5).map((r: any) => (
              <View key={r.id} style={styles.review}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <Text style={styles.revName}>{r.user_name}</Text>
                  <View style={{ flexDirection: "row", gap: 2 }}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Ionicons key={i} name={i < r.rating ? "star" : "star-outline"} size={11} color={colors.gold} />
                    ))}
                  </View>
                </View>
                {!!r.comment && <Text style={styles.revBody}>{r.comment}</Text>}
              </View>
            ))}
            {user && user.role === "customer" && (
              <TouchableOpacity onPress={() => router.push({ pathname: "/review/[centreId]", params: { centreId: String(id) } })} style={styles.writeBtn} testID="write-review">
                <Ionicons name="create-outline" size={14} color={colors.lavender} />
                <Text style={styles.writeTxt}>Write a review</Text>
              </TouchableOpacity>
            )}
            {(centre.reviews || []).length === 0 && (
              <Text style={[styles.body2, { marginTop: 4 }]}>Be the first to review.</Text>
            )}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.bookBar, { paddingBottom: insets.bottom + 12 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.bookHint}>Starting from</Text>
          <Text style={styles.bookFee}>{centre.fee || "₹—/month"}</Text>
        </View>
        <Button testID="request-admission" title="Request Admission" variant="secondary" full={false} onPress={() => router.push({ pathname: "/admission/[centreId]", params: { centreId: String(id) } })} />
        <Button testID="book-now" title="Book" variant="gold" full={false} onPress={() => router.push({ pathname: "/book/[centreId]", params: { centreId: String(id) } })} />
      </View>
    </View>
  );
}

function Meta({ icon, text }: { icon: any; text: string }) {
  return (
    <View style={styles.meta}>
      <Ionicons name={icon} size={12} color={colors.gold} />
      <Text style={{ color: colors.lavender, fontFamily: fontFamily.sans, fontSize: 12 }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.navy, alignItems: "center", justifyContent: "center" },
  banner: { width: "100%", height: 280 },
  headerBar: { position: "absolute", left: 16, right: 16, flexDirection: "row", alignItems: "center", gap: 10 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(0,0,0,0.4)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
  body: { padding: 20, marginTop: -40 },
  eyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 10, letterSpacing: 2, textTransform: "uppercase" },
  title: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 30, lineHeight: 34, marginTop: 6 },
  tagline: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 14, marginTop: 6 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14 },
  meta: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border },
  section: { marginTop: 22 },
  sectionTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 18, marginBottom: 10 },
  body2: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 13, lineHeight: 20 },
  subjChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: "rgba(124,92,252,0.15)" },
  subjTxt: { color: colors.lavender, fontFamily: fontFamily.sansMed, fontSize: 12 },
  slotChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border },
  slotTxt: { color: colors.ivory, fontFamily: fontFamily.sansMed, fontSize: 12 },
  facCard: { width: 110, alignItems: "center" },
  facImg: { width: 80, height: 80, borderRadius: 40, marginBottom: 6, borderWidth: 2, borderColor: colors.gold },
  facName: { color: colors.ivory, fontFamily: fontFamily.sansBold, fontSize: 12, textAlign: "center" },
  facDeg: { color: colors.muted2, fontFamily: fontFamily.sans, fontSize: 11, textAlign: "center" },
  review: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  revName: { color: colors.ivory, fontFamily: fontFamily.sansBold, fontSize: 13 },
  revBody: { color: colors.muted2, fontFamily: fontFamily.sans, fontSize: 12, marginTop: 4, lineHeight: 16 },
  writeBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 12, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.violet },
  writeTxt: { color: colors.lavender, fontFamily: fontFamily.sansBold, fontSize: 13 },
  bookBar: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: "rgba(11,15,46,0.95)", borderTopWidth: 1, borderTopColor: colors.border, flexDirection: "row", alignItems: "center", gap: 12 },
  bookHint: { color: colors.muted, fontFamily: fontFamily.mono, fontSize: 9, letterSpacing: 1.5, textTransform: "uppercase" },
  bookFee: { color: colors.ivory, fontFamily: fontFamily.serif, fontSize: 18, marginTop: 2 },
  verifiedPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: "rgba(212,168,67,0.18)", borderWidth: 1, borderColor: "rgba(212,168,67,0.5)" },
  verifiedTxt: { color: colors.gold, fontFamily: fontFamily.sansBold, fontSize: 11 },
  mapsLinkBtn: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 4, marginTop: 10, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: "rgba(124,92,252,0.15)", borderWidth: 1, borderColor: colors.violet },
  mapsLinkTxt: { color: colors.lavender, fontFamily: fontFamily.sansBold, fontSize: 12 },
});

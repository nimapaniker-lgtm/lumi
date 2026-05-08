import React, { useEffect, useRef } from "react";
import { View, Text, StyleSheet, Animated, Easing, ScrollView, Image } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AmbientOrbs } from "../src/AmbientOrbs";
import { Button } from "../src/Button";
import { colors, fontFamily, HERO_BG } from "../src/theme";

export default function Landing() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(30)).current;
  const [stats, setStats] = React.useState<{ centres: number; bookings: number; rating: number }>({ centres: 0, bookings: 0, rating: 4.5 });

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 800, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
      Animated.timing(slide, { toValue: 0, duration: 800, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
    ]).start();
    // Fetch live counts (best-effort)
    import("../src/api").then(({ api }) => {
      api.publicStats().then((s: any) => setStats({ centres: s.centres || 0, bookings: s.bookings || 0, rating: s.rating || 4.5 })).catch(() => {});
    });
  }, [fade, slide]);

  const fmt = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(1)}K+` : `${n}+`;

  return (
    <View style={styles.root}>
      <Image source={{ uri: HERO_BG }} style={StyleSheet.absoluteFillObject} blurRadius={50} />
      <View style={[StyleSheet.absoluteFillObject, { backgroundColor: "rgba(11,15,46,0.85)" }]} />
      <AmbientOrbs />

      <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        <Animated.View style={{ opacity: fade, transform: [{ translateY: slide }], alignItems: "center" }}>
          <View style={styles.logoRow}>
            <LinearGradient colors={[colors.violet, colors.gold]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logoBox}>
              <Ionicons name="sparkles" size={22} color={colors.ivory} />
            </LinearGradient>
            <Text style={styles.brand} testID="brand-name">Lumiqo</Text>
          </View>

          <Text style={styles.eyebrow}>Education. Redefined.</Text>
          <Text style={styles.title}>Learn{"\n"}without limits.</Text>
          <Text style={styles.subtitle}>
            Discover top tuition centres, compare verified faculty, and book the right class — all from one premium app.
          </Text>

          <View style={styles.statsRow}>
            <Stat value={fmt(stats.centres)} label="Centres" />
            <Stat value={fmt(stats.bookings)} label="Bookings" />
            <Stat value={`${stats.rating.toFixed(1)}★`} label="Rating" />
          </View>

          <View style={{ height: 28 }} />

          <Button
            testID="cta-find-centre"
            title="Find a Centre"
            variant="primary"
            onPress={() => router.push("/(customer)/browse")}
            icon={<Ionicons name="search" size={18} color={colors.ivory} />}
          />
          <View style={{ height: 12 }} />
          <Button
            testID="cta-login"
            title="Login as Admin"
            variant="secondary"
            onPress={() => router.push("/login")}
            icon={<Ionicons name="log-in-outline" size={18} color={colors.lavender} />}
          />
          <View style={{ height: 8 }} />
          <Button
            testID="cta-signup"
            title="Create Customer Account"
            variant="ghost"
            onPress={() => router.push({ pathname: "/login", params: { mode: "register" } })}
          />
        </Animated.View>

        <View style={{ height: 40 }} />

        <View style={styles.featuresGrid}>
          <Feature icon="search-outline" title="Smart Discovery" body="Filter by class, subject, and location instantly." />
          <Feature icon="star-outline" title="Verified Centres" body="Reviews, ratings, and credentials you can trust." />
          <Feature icon="calendar-outline" title="One-tap Booking" body="Reserve your slot in seconds. Get confirmations." />
          <Feature icon="sparkles-outline" title="AI Picks for You" body="Personalised recommendations powered by AI." />
        </View>
      </ScrollView>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Feature({ icon, title, body }: { icon: any; title: string; body: string }) {
  return (
    <View style={styles.featureCard}>
      <View style={styles.featureIcon}>
        <Ionicons name={icon} size={20} color={colors.gold} />
      </View>
      <Text style={styles.featureTitle}>{title}</Text>
      <Text style={styles.featureBody}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navy },
  scroll: { paddingHorizontal: 24, alignItems: "center" },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 28 },
  logoBox: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  brand: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 28, letterSpacing: 1 },
  eyebrow: {
    fontFamily: fontFamily.mono, color: colors.gold, fontSize: 11, letterSpacing: 3,
    textTransform: "uppercase", marginBottom: 12,
  },
  title: {
    fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 44, lineHeight: 50,
    textAlign: "center", marginBottom: 14,
  },
  subtitle: {
    fontFamily: fontFamily.sans, color: colors.lavender, fontSize: 15, lineHeight: 22,
    textAlign: "center", maxWidth: 320,
  },
  statsRow: { flexDirection: "row", gap: 22, marginTop: 24 },
  statBox: { alignItems: "center" },
  statValue: { fontFamily: fontFamily.serif, color: colors.gold, fontSize: 22 },
  statLabel: { fontFamily: fontFamily.mono, color: colors.muted, fontSize: 10, letterSpacing: 2, marginTop: 2, textTransform: "uppercase" },
  featuresGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 8 },
  featureCard: {
    flexBasis: "48%", flexGrow: 1,
    backgroundColor: "rgba(19,24,64,0.7)",
    borderWidth: 1, borderColor: colors.border,
    borderRadius: 16, padding: 14,
  },
  featureIcon: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: "rgba(212,168,67,0.12)", alignItems: "center", justifyContent: "center",
    marginBottom: 8,
  },
  featureTitle: { fontFamily: fontFamily.sansBold, color: colors.ivory, fontSize: 14, marginBottom: 4 },
  featureBody: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 12, lineHeight: 16 },
});

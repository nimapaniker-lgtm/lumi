import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/api";
import { useAuth } from "../../src/auth";
import { colors, fontFamily } from "../../src/theme";

const STATUS: Record<string, { color: string; label: string; bg: string }> = {
  pending: { color: colors.orange, label: "Pending", bg: "rgba(232,136,58,0.15)" },
  confirmed: { color: colors.green, label: "Confirmed", bg: "rgba(29,158,117,0.15)" },
  cancelled: { color: colors.red, label: "Cancelled", bg: "rgba(224,92,92,0.15)" },
  completed: { color: colors.violetL, label: "Completed", bg: "rgba(155,127,253,0.15)" },
};

export default function MyBookings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [bookings, setBookings] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const r = await api.myBookings();
      setBookings(r as any);
      setError("");
    } catch (e: any) {
      setError(e.message || "Failed to load");
    } finally {
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { setRefreshing(true); load(); }, [load]));

  if (!user) {
    return (
      <View style={[styles.center, { paddingTop: insets.top + 60 }]}>
        <Ionicons name="lock-closed" size={32} color={colors.muted} />
        <Text style={styles.emptyTitle}>Sign in to see your bookings</Text>
        <Text style={styles.emptyBody}>Track every appointment, get reminders, and rebook in one tap.</Text>
        <TouchableOpacity testID="login-link" onPress={() => router.push("/login")} style={styles.loginBtn}>
          <Text style={styles.loginTxt}>Sign In</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 120, paddingHorizontal: 20 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.violet} />}
      >
        <Text style={styles.eyebrow}>YOUR APPOINTMENTS</Text>
        <Text style={styles.title}>Bookings</Text>

        {error ? <Text style={{ color: colors.red, marginTop: 12 }}>{error}</Text> : null}

        {bookings.length === 0 && !refreshing ? (
          <View style={[styles.center, { paddingTop: 60 }]}>
            <Ionicons name="calendar-outline" size={36} color={colors.muted} />
            <Text style={styles.emptyTitle}>No bookings yet</Text>
            <Text style={styles.emptyBody}>Browse centres and book your first class.</Text>
            <TouchableOpacity testID="browse-link" onPress={() => router.push("/(customer)/browse")} style={styles.loginBtn}>
              <Text style={styles.loginTxt}>Browse Centres</Text>
            </TouchableOpacity>
          </View>
        ) : (
          bookings.map((b) => {
            const st = STATUS[b.status] || STATUS.pending;
            return (
              <TouchableOpacity key={b.id} onPress={() => router.push(`/centre/${b.centre_id}`)} style={styles.card} testID={`booking-${b.id}`}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <Text style={styles.cardName} numberOfLines={1}>{b.centre_name}</Text>
                  <View style={[styles.pill, { backgroundColor: st.bg }]}>
                    <Text style={[styles.pillTxt, { color: st.color }]}>{st.label}</Text>
                  </View>
                </View>
                <Text style={styles.line}><Ionicons name="book-outline" size={11} color={colors.gold} /> {b.subject} • {b.class_level}</Text>
                <Text style={styles.line}><Ionicons name="calendar-outline" size={11} color={colors.gold} /> {new Date(b.date).toDateString()}</Text>
                {b.contact ? <Text style={styles.line}><Ionicons name="call-outline" size={11} color={colors.gold} /> {b.contact}</Text> : null}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 10, letterSpacing: 2, textTransform: "uppercase" },
  title: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 30, marginTop: 4, marginBottom: 16 },
  card: { padding: 14, borderRadius: 14, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, marginBottom: 12 },
  cardName: { fontFamily: fontFamily.sansBold, color: colors.ivory, fontSize: 15, flex: 1, marginRight: 10 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pillTxt: { fontFamily: fontFamily.sansBold, fontSize: 11 },
  line: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 12, marginTop: 6 },
  center: { alignItems: "center", paddingHorizontal: 30, gap: 10 },
  emptyTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 18, marginTop: 6 },
  emptyBody: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 13, textAlign: "center" },
  loginBtn: { marginTop: 12, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 999, backgroundColor: colors.violet },
  loginTxt: { fontFamily: fontFamily.sansBold, color: colors.ivory },
});

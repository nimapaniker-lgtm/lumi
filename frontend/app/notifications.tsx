import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../src/api";
import { useAuth } from "../src/auth";
import { colors, fontFamily } from "../src/theme";

export default function Notifications() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) { setItems([]); setRefreshing(false); return; }
    try {
      const r = await api.notifications();
      setItems(r as any);
    } catch {}
    setRefreshing(false);
  }, [user]);

  useFocusEffect(useCallback(() => { setRefreshing(true); load(); }, [load]));

  const markAll = async () => {
    if (!user) return;
    await api.markAllRead();
    await load();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back} testID="notif-back">
          <Ionicons name="chevron-back" size={20} color={colors.lavender} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>ACTIVITY</Text>
          <Text style={styles.title}>Notifications</Text>
        </View>
        {user && items.length > 0 && (
          <TouchableOpacity onPress={markAll} testID="mark-all-read"><Text style={styles.mark}>Mark all read</Text></TouchableOpacity>
        )}
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.violet} />}
      >
        {!user && (
          <View style={styles.signBox}>
            <Ionicons name="notifications-off" size={28} color={colors.muted} />
            <Text style={styles.signTitle}>Sign in to see notifications</Text>
            <TouchableOpacity onPress={() => router.push("/login")} style={styles.signBtn} testID="notif-signin">
              <Text style={styles.signBtnTxt}>Sign In</Text>
            </TouchableOpacity>
          </View>
        )}

        {user && items.length === 0 && (
          <View style={styles.empty}>
            <Ionicons name="checkmark-done-circle-outline" size={36} color={colors.muted} />
            <Text style={styles.emptyTxt}>You're all caught up.</Text>
          </View>
        )}

        {items.map((n) => (
          <View key={n.id} style={[styles.card, !n.read && styles.unread]} testID={`notif-${n.id}`}>
            {!n.read && <View style={styles.dot} />}
            <View style={styles.icon}>
              <Ionicons name={n.type === "booking" ? "calendar" : "alert-circle"} size={16} color={colors.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{n.title}</Text>
              <Text style={styles.cardBody}>{n.body}</Text>
              <Text style={styles.time}>{new Date(n.created_at).toLocaleString()}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.navy2, alignItems: "center", justifyContent: "center" },
  eyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 10, letterSpacing: 2 },
  title: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 22, marginTop: 2 },
  mark: { color: colors.lavender, fontFamily: fontFamily.sansMed, fontSize: 12 },
  card: { flexDirection: "row", gap: 10, padding: 14, borderRadius: 14, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, marginBottom: 10 },
  unread: { borderColor: colors.violet, shadowColor: colors.violet, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 4 },
  dot: { position: "absolute", top: 8, right: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold },
  icon: { width: 32, height: 32, borderRadius: 10, backgroundColor: "rgba(212,168,67,0.12)", alignItems: "center", justifyContent: "center" },
  cardTitle: { color: colors.ivory, fontFamily: fontFamily.sansBold, fontSize: 14 },
  cardBody: { color: colors.muted2, fontFamily: fontFamily.sans, fontSize: 12, marginTop: 2 },
  time: { color: colors.muted, fontFamily: fontFamily.mono, fontSize: 9, letterSpacing: 1.5, marginTop: 6 },
  signBox: { alignItems: "center", padding: 24, gap: 10, marginTop: 40, borderRadius: 18, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border },
  signTitle: { color: colors.ivory, fontFamily: fontFamily.serif, fontSize: 18 },
  signBtn: { paddingHorizontal: 22, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.violet },
  signBtnTxt: { color: colors.ivory, fontFamily: fontFamily.sansBold },
  empty: { alignItems: "center", paddingVertical: 60, gap: 8 },
  emptyTxt: { color: colors.muted2, fontFamily: fontFamily.sans, fontSize: 14 },
});

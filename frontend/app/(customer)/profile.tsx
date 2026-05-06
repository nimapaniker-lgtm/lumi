import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "../../src/auth";
import { colors, fontFamily } from "../../src/theme";

export default function Profile() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();

  const confirmLogout = () => {
    Alert.alert("Sign out?", "You'll need to sign in again.", [
      { text: "Cancel" },
      { text: "Sign out", style: "destructive", onPress: async () => { await signOut(); router.replace("/"); } },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: 120, paddingHorizontal: 20 }}>
        <Text style={styles.eyebrow}>ACCOUNT</Text>
        <Text style={styles.title}>Profile</Text>

        {user ? (
          <LinearGradient
            colors={[colors.navy3, colors.navy2]}
            style={styles.headerCard}
          >
            <LinearGradient colors={[colors.violet, colors.gold]} style={styles.avatar}>
              <Text style={styles.avatarTxt}>{user.name?.[0]?.toUpperCase() || "U"}</Text>
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{user.name}</Text>
              <Text style={styles.email}>{user.email}</Text>
              <View style={styles.roleBadge}>
                <Ionicons name="shield-checkmark" size={12} color={colors.gold} />
                <Text style={styles.roleTxt}>{user.role.replace("_", " ").toUpperCase()}</Text>
              </View>
            </View>
          </LinearGradient>
        ) : (
          <View style={styles.signInBox}>
            <Text style={styles.signTitle}>You are browsing as a guest</Text>
            <Text style={styles.signBody}>Sign in to book and track your appointments.</Text>
            <TouchableOpacity testID="signin-cta" onPress={() => router.push("/login")} style={styles.signBtn}>
              <Text style={styles.signBtnTxt}>Sign In or Create Account</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ marginTop: 22 }}>
          <Row icon="notifications-outline" label="Notifications" onPress={() => router.push("/notifications")} testID="row-notifications" />
          {user?.role === "centre_admin" && <Row icon="business-outline" label="Centre Dashboard" onPress={() => router.push("/centre-admin")} testID="row-centre-admin" />}
          {user?.role === "super_admin" && <Row icon="shield-checkmark-outline" label="Super Admin Dashboard" onPress={() => router.push("/super-admin")} testID="row-super-admin" />}
          <Row icon="information-circle-outline" label="About Lumiqo" onPress={() => Alert.alert("Lumiqo", "Premium tuition centre discovery & booking platform.")} testID="row-about" />
          <Row icon="document-text-outline" label="Privacy & Terms" onPress={() => Alert.alert("Privacy", "We respect your privacy. Your data is stored securely.")} testID="row-privacy" />
        </View>

        {user && (
          <TouchableOpacity testID="logout-btn" onPress={confirmLogout} style={styles.logout}>
            <Ionicons name="log-out-outline" size={18} color={colors.red} />
            <Text style={styles.logoutTxt}>Sign Out</Text>
          </TouchableOpacity>
        )}

        <Text style={styles.footer}>Lumiqo • v1.0</Text>
      </ScrollView>
    </View>
  );
}

function Row({ icon, label, onPress, testID }: any) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.row} testID={testID}>
      <View style={styles.rowIcon}><Ionicons name={icon} size={18} color={colors.lavender} /></View>
      <Text style={styles.rowTxt}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 10, letterSpacing: 2 },
  title: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 30, marginTop: 4 },
  headerCard: { marginTop: 16, padding: 16, borderRadius: 18, flexDirection: "row", alignItems: "center", gap: 14, borderWidth: 1, borderColor: colors.border },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  avatarTxt: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 22 },
  name: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 18 },
  email: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 12, marginTop: 2 },
  roleBadge: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", marginTop: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: "rgba(212,168,67,0.15)" },
  roleTxt: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 9, letterSpacing: 1 },
  signInBox: { marginTop: 16, padding: 18, borderRadius: 18, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, alignItems: "center" },
  signTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 16 },
  signBody: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 13, textAlign: "center", marginTop: 4 },
  signBtn: { marginTop: 12, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999, backgroundColor: colors.violet },
  signBtnTxt: { fontFamily: fontFamily.sansBold, color: colors.ivory },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, marginBottom: 8 },
  rowIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.navy3, alignItems: "center", justifyContent: "center" },
  rowTxt: { flex: 1, color: colors.ivory, fontFamily: fontFamily.sansMed, fontSize: 14 },
  logout: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 18, paddingVertical: 14, borderRadius: 14, borderWidth: 1, borderColor: "rgba(224,92,92,0.3)" },
  logoutTxt: { color: colors.red, fontFamily: fontFamily.sansBold, fontSize: 14 },
  footer: { color: colors.muted, textAlign: "center", marginTop: 24, fontFamily: fontFamily.mono, fontSize: 10, letterSpacing: 2 },
});

import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform, Image } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { AmbientOrbs } from "../src/AmbientOrbs";
import { Button } from "../src/Button";
import { Field } from "../src/Field";
import { colors, fontFamily, HERO_BG } from "../src/theme";
import { useAuth } from "../src/auth";

type Mode = "login" | "register";

export default function Login() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const insets = useSafeAreaInsets();
  const { signIn, signUp } = useAuth();

  const [mode, setMode] = useState<Mode>(params.mode === "register" ? "register" : "login");
  const [adminTab, setAdminTab] = useState<"super_admin" | "centre_admin" | "customer">("customer");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const useDemo = (kind: "super" | "centre") => {
    if (kind === "super") {
      setEmail("superadmin@lumiqo.com"); setPassword("lumiqo2025");
      setAdminTab("super_admin");
    } else {
      setEmail("centre@lumiqo.com"); setPassword("centre2025");
      setAdminTab("centre_admin");
    }
  };

  const submit = async () => {
    setError("");
    setBusy(true);
    try {
      if (mode === "login") {
        const u = await signIn(email.trim(), password);
        if (u.role === "super_admin") router.replace("/super-admin");
        else if (u.role === "centre_admin") router.replace("/centre-admin");
        else router.replace("/(customer)/browse");
      } else {
        const role = adminTab === "centre_admin" ? "centre_admin" : "customer";
        const u = await signUp({ email: email.trim(), password, name: name.trim() || email.split("@")[0], role });
        if (u.role === "centre_admin") router.replace("/centre-admin");
        else router.replace("/(customer)/browse");
      }
    } catch (e: any) {
      setError(e.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <Image source={{ uri: HERO_BG }} style={StyleSheet.absoluteFillObject} blurRadius={60} />
      <View style={[StyleSheet.absoluteFillObject, { backgroundColor: "rgba(11,15,46,0.92)" }]} />
      <AmbientOrbs count={2} />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
          <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.back}>
            <Ionicons name="chevron-back" size={22} color={colors.lavender} />
          </TouchableOpacity>

          <View style={styles.logoRow}>
            <LinearGradient colors={[colors.violet, colors.gold]} style={styles.logoBox}>
              <Ionicons name="sparkles" size={20} color={colors.ivory} />
            </LinearGradient>
            <Text style={styles.brand}>Lumiqo</Text>
          </View>

          <Text style={styles.eyebrow}>Welcome</Text>
          <Text style={styles.title}>{mode === "login" ? "Sign in" : "Create your account"}</Text>
          <Text style={styles.subtitle}>
            {mode === "login" ? "Continue to your dashboard." : "Start exploring premium tuition centres."}
          </Text>

          <View style={styles.modeTabs}>
            <ModeTab label="Sign In" active={mode === "login"} onPress={() => setMode("login")} testID="tab-login" />
            <ModeTab label="Sign Up" active={mode === "register"} onPress={() => setMode("register")} testID="tab-register" />
          </View>

          {mode === "register" ? (
            <View style={styles.roleTabs}>
              <RoleTab label="Customer" active={adminTab === "customer"} onPress={() => setAdminTab("customer")} testID="role-customer" />
              <RoleTab label="Centre Admin" active={adminTab === "centre_admin"} onPress={() => setAdminTab("centre_admin")} testID="role-centre-admin" />
            </View>
          ) : null}

          <View style={styles.card}>
            {mode === "register" && (
              <Field testID="input-name" label="Full name" value={name} onChangeText={setName} placeholder="Your name" />
            )}
            <Field testID="input-email" label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" />
            <Field testID="input-password" label="Password" value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry />

            {error ? <Text style={styles.errTxt} testID="auth-error">{error}</Text> : null}

            <Button testID="submit-auth" title={mode === "login" ? "Sign In" : "Create Account"} onPress={submit} loading={busy} />

            {mode === "login" && (
              <View style={styles.demoBox}>
                <Text style={styles.demoTitle}>Try Demo</Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TouchableOpacity testID="demo-super" onPress={() => useDemo("super")} style={styles.demoBtn}>
                    <Ionicons name="shield-checkmark" size={14} color={colors.gold} />
                    <Text style={styles.demoBtnTxt}>Super Admin</Text>
                  </TouchableOpacity>
                  <TouchableOpacity testID="demo-centre" onPress={() => useDemo("centre")} style={styles.demoBtn}>
                    <Ionicons name="business" size={14} color={colors.violetL} />
                    <Text style={styles.demoBtnTxt}>Centre Admin</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>

          <TouchableOpacity onPress={() => router.replace("/(customer)/browse")} style={{ marginTop: 24, alignSelf: "center" }} testID="browse-as-student">
            <Text style={styles.browse}>Browse as Student →</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function ModeTab({ label, active, onPress, testID }: { label: string; active: boolean; onPress: () => void; testID: string }) {
  return (
    <TouchableOpacity testID={testID} onPress={onPress} style={[styles.tab, active && styles.tabActive]}>
      <Text style={[styles.tabTxt, active && styles.tabTxtActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function RoleTab({ label, active, onPress, testID }: { label: string; active: boolean; onPress: () => void; testID: string }) {
  return (
    <TouchableOpacity testID={testID} onPress={onPress} style={[styles.roleTab, active && styles.roleTabActive]}>
      <Text style={[styles.roleTabTxt, active && styles.roleTabTxtActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navy },
  scroll: { paddingHorizontal: 24, paddingBottom: 24 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.05)", alignItems: "center", justifyContent: "center", marginBottom: 16 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 18 },
  logoBox: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  brand: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 22 },
  eyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 11, letterSpacing: 3, textTransform: "uppercase", marginBottom: 6 },
  title: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 32, marginBottom: 4 },
  subtitle: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 14, marginBottom: 20 },
  modeTabs: { flexDirection: "row", backgroundColor: colors.navy2, borderRadius: 999, padding: 4, marginBottom: 14, borderWidth: 1, borderColor: colors.border },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 999, alignItems: "center" },
  tabActive: { backgroundColor: colors.violet },
  tabTxt: { fontFamily: fontFamily.sansMed, color: colors.muted2, fontSize: 13 },
  tabTxtActive: { color: colors.ivory },
  roleTabs: { flexDirection: "row", gap: 8, marginBottom: 14 },
  roleTab: { flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: colors.border, backgroundColor: colors.navy2 },
  roleTabActive: { borderColor: colors.gold, backgroundColor: "rgba(212,168,67,0.12)" },
  roleTabTxt: { fontFamily: fontFamily.sansMed, color: colors.muted2, fontSize: 12 },
  roleTabTxtActive: { color: colors.gold },
  card: { backgroundColor: "rgba(19,24,64,0.7)", borderRadius: 20, padding: 20, borderWidth: 1, borderColor: colors.border },
  errTxt: { color: colors.red, fontFamily: fontFamily.sans, fontSize: 13, marginBottom: 8, textAlign: "center" },
  demoBox: { marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  demoTitle: { fontFamily: fontFamily.mono, fontSize: 10, color: colors.muted, textTransform: "uppercase", letterSpacing: 2, marginBottom: 8 },
  demoBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 8, backgroundColor: colors.navy3, borderRadius: 10, borderWidth: 1, borderColor: colors.border },
  demoBtnTxt: { color: colors.lavender, fontFamily: fontFamily.sansMed, fontSize: 12 },
  browse: { color: colors.lavender, fontFamily: fontFamily.sansMed, fontSize: 14 },
});

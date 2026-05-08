import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, Alert, Platform } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Clipboard from "expo-clipboard";
import { colors, fontFamily } from "../src/theme";

const SUPPORT_EMAIL = "lumiqo@gmail.com";

export default function HelpScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const openMail = async () => {
    const url = `mailto:${SUPPORT_EMAIL}?subject=Lumiqo%20Support`;
    const can = await Linking.canOpenURL(url);
    if (can) Linking.openURL(url);
    else copyEmail();
  };

  const copyEmail = async () => {
    await Clipboard.setStringAsync(SUPPORT_EMAIL);
    Alert.alert("Copied!", `${SUPPORT_EMAIL} copied to clipboard.`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.icBtn} testID="help-back">
          <Ionicons name="chevron-back" size={20} color={colors.lavender} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>SUPPORT</Text>
          <Text style={styles.title}>Help &amp; Contact</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        <LinearGradient colors={["rgba(124,92,252,0.18)", "rgba(212,168,67,0.10)"]} style={styles.heroCard}>
          <Ionicons name="heart" size={28} color={colors.gold} />
          <Text style={styles.heroTitle}>We're here to help</Text>
          <Text style={styles.heroSub}>Got a question, bug, or partnership idea? Send us a line — real humans read every email.</Text>
        </LinearGradient>

        <Text style={styles.sectionTitle}>Contact</Text>
        <TouchableOpacity onPress={openMail} style={styles.contactCard} testID="email-cta">
          <View style={styles.contactIcon}>
            <Ionicons name="mail" size={22} color={colors.gold} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.contactLabel}>Email Support</Text>
            <Text style={styles.contactValue}>{SUPPORT_EMAIL}</Text>
            <Text style={styles.contactHint}>Tap to open mail app</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </TouchableOpacity>

        <View style={[styles.contactCard, { marginTop: 10, borderColor: colors.border, gap: 14 }]}>
          <View style={[styles.contactIcon, { backgroundColor: "rgba(124,92,252,0.18)" }]}>
            <Ionicons name="person-circle" size={26} color={colors.lavender} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.contactLabel}>OWNER</Text>
            <Text style={styles.contactValue}>Nima</Text>
            <Text style={styles.contactHint}>Founder, Lumiqo</Text>
          </View>
        </View>

        <TouchableOpacity onPress={copyEmail} style={styles.copyBtn} testID="copy-email">
          <Ionicons name="copy-outline" size={16} color={colors.lavender} />
          <Text style={styles.copyTxt}>Copy email address</Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Quick Help</Text>
        <FAQ q="How do I list my tuition centre?" a="Tuition institutes are onboarded by the Lumiqo team. Email us at lumiqo@gmail.com with your centre name, location, and contact details — we'll set you up within 24 hours." />
        <FAQ q="My parent login isn't working" a="Centre admins issue parent credentials when a student is added. If you've lost yours, ask your centre to tap the refresh icon next to the student's row to reset the password." />
        <FAQ q="How does Lumi the AI assistant help?" a="Tap the 💬 chat icon in the app to ask Lumi anything — homework explanations, study tips, app guidance, or how to find the right tuition centre." />
        <FAQ q="Are fees paid through the app?" a="No. Lumiqo tracks fees offline — your centre admin marks payments as Paid/Pending each month. Lumiqo never processes payments." />
        <FAQ q="Where is my data stored?" a="All data is encrypted at rest and access-restricted by role. We never sell your information. See Privacy & Terms for details." />

        <Text style={styles.footer}>Lumiqo Support • Replies within 24h</Text>
      </ScrollView>
    </View>
  );
}

function FAQ({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <TouchableOpacity onPress={() => setOpen(!open)} activeOpacity={0.8} style={styles.faqCard}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text style={styles.faqQ}>{q}</Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={colors.muted} />
      </View>
      {open && <Text style={styles.faqA}>{a}</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingBottom: 8, gap: 10 },
  eyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 10, letterSpacing: 2 },
  title: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 22, marginTop: 2 },
  icBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.navy2, alignItems: "center", justifyContent: "center" },
  heroCard: { padding: 22, borderRadius: 18, gap: 8, borderWidth: 1, borderColor: colors.border, marginBottom: 18 },
  heroTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 22, marginTop: 4 },
  heroSub: { fontFamily: fontFamily.sans, color: colors.lavender, fontSize: 13, lineHeight: 19 },
  sectionTitle: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 18, marginTop: 18, marginBottom: 10 },
  contactCard: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 14, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.gold },
  contactIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: "rgba(212,168,67,0.18)", alignItems: "center", justifyContent: "center" },
  contactLabel: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 10, letterSpacing: 2 },
  contactValue: { fontFamily: fontFamily.sansBold, color: colors.ivory, fontSize: 16, marginTop: 4 },
  contactHint: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 11, marginTop: 2 },
  copyBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 8, paddingVertical: 10, borderRadius: 10, backgroundColor: "rgba(124,92,252,0.12)", borderWidth: 1, borderColor: colors.border },
  copyTxt: { color: colors.lavender, fontFamily: fontFamily.sansMed, fontSize: 12 },
  faqCard: { padding: 14, borderRadius: 12, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border, marginBottom: 8 },
  faqQ: { flex: 1, color: colors.ivory, fontFamily: fontFamily.sansBold, fontSize: 13 },
  faqA: { color: colors.muted2, fontFamily: fontFamily.sans, fontSize: 12, lineHeight: 18, marginTop: 8 },
  footer: { textAlign: "center", marginTop: 26, color: colors.muted, fontFamily: fontFamily.mono, fontSize: 10, letterSpacing: 2 },
});

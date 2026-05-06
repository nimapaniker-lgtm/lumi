import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { WebView } from "react-native-webview";
import { api } from "../../src/api";
import { colors, fontFamily, PLACEHOLDER_BANNERS } from "../../src/theme";

export default function MapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [centres, setCentres] = useState<any[]>([]);

  useEffect(() => { api.listCentres().then(setCentres).catch(() => {}); }, []);

  // OpenStreetMap embed centred on Mumbai (no API key needed)
  const lat = 19.07; const lon = 72.87;
  const html = `
    <!DOCTYPE html><html><head>
    <meta name="viewport" content="initial-scale=1.0,maximum-scale=1.0">
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
    <style>html,body,#m{margin:0;padding:0;height:100%;background:#0B0F2E}</style>
    </head><body><div id="m"></div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
      const map = L.map('m',{zoomControl:false}).setView([${lat},${lon}],12);
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',{maxZoom:19}).addTo(map);
      const violetIcon = L.divIcon({html:'<div style="background:linear-gradient(135deg,#7C5CFC,#D4A843);width:22px;height:22px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 12px #7C5CFC"></div>',iconSize:[22,22],className:''});
      ${centres.map((c, i) => `L.marker([${19 + (i % 4) * 0.02 - 0.05},${72.85 + (i % 5) * 0.02}], {icon: violetIcon}).addTo(map).bindPopup('<b>${(c.name || "").replace(/'/g, "\\'")}</b><br>${(c.location || "").replace(/'/g, "\\'")}');`).join("\n")}
    </script>
    </body></html>
  `;

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back} testID="map-back">
          <Ionicons name="chevron-back" size={20} color={colors.lavender} />
        </TouchableOpacity>
        <View>
          <Text style={styles.eyebrow}>Locate</Text>
          <Text style={styles.title}>Centres on map</Text>
        </View>
      </View>

      <View style={{ flex: 1, marginHorizontal: 16, borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: colors.border }}>
        <WebView originWhitelist={["*"]} source={{ html }} style={{ backgroundColor: colors.navy }} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip} style={{ paddingBottom: insets.bottom + 90 }}>
        {centres.map((c, i) => (
          <TouchableOpacity key={c.id} onPress={() => router.push(`/centre/${c.id}`)} style={styles.pin} testID={`map-pin-${c.id}`}>
            <Image source={{ uri: c.banner || PLACEHOLDER_BANNERS[i % PLACEHOLDER_BANNERS.length] }} style={styles.pinImg} />
            <View style={{ flex: 1 }}>
              <Text style={styles.pinName} numberOfLines={1}>{c.name}</Text>
              <Text style={styles.pinLoc} numberOfLines={1}>{c.location}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.muted2} />
          </TouchableOpacity>
        ))}
        {centres.length === 0 && (
          <View style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
            <Text style={styles.emptyTxt}>No centres to show on the map yet.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingBottom: 12, flexDirection: "row", alignItems: "center", gap: 12 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.06)", alignItems: "center", justifyContent: "center" },
  eyebrow: { fontFamily: fontFamily.mono, color: colors.gold, fontSize: 10, letterSpacing: 2, textTransform: "uppercase" },
  title: { fontFamily: fontFamily.serif, color: colors.ivory, fontSize: 22 },
  strip: { paddingHorizontal: 16, paddingTop: 14, gap: 10 },
  pin: { width: 280, flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 14, backgroundColor: colors.navy2, borderWidth: 1, borderColor: colors.border },
  pinImg: { width: 44, height: 44, borderRadius: 10 },
  pinName: { fontFamily: fontFamily.sansBold, color: colors.ivory, fontSize: 13 },
  pinLoc: { fontFamily: fontFamily.sans, color: colors.muted2, fontSize: 11, marginTop: 2 },
  emptyTxt: { color: colors.muted2, fontFamily: fontFamily.sans, fontSize: 13 },
});

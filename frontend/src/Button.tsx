import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { colors, fontFamily, radius, shadow } from "./theme";

type Props = {
  title: string;
  onPress: () => void;
  variant?: "primary" | "gold" | "ghost" | "secondary";
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
  icon?: React.ReactNode;
  full?: boolean;
};

export function Button({ title, onPress, variant = "primary", loading, disabled, testID, icon, full = true }: Props) {
  const handle = () => {
    if (disabled || loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onPress();
  };

  if (variant === "primary") {
    return (
      <TouchableOpacity testID={testID} onPress={handle} activeOpacity={0.85} disabled={disabled || loading} style={[full && { alignSelf: "stretch" }]}>
        <LinearGradient
          colors={[colors.violet, colors.violetD]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.btn, shadow.glow, disabled && { opacity: 0.5 }]}
        >
          {loading ? <ActivityIndicator color={colors.ivory} /> : (
            <>
              {icon}
              <Text style={[styles.txt, { color: colors.ivory }]}>{title}</Text>
            </>
          )}
        </LinearGradient>
      </TouchableOpacity>
    );
  }
  if (variant === "gold") {
    return (
      <TouchableOpacity testID={testID} onPress={handle} activeOpacity={0.85} disabled={disabled || loading} style={[full && { alignSelf: "stretch" }]}>
        <LinearGradient
          colors={[colors.goldL, colors.gold]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.btn, shadow.goldGlow, disabled && { opacity: 0.5 }]}
        >
          {loading ? <ActivityIndicator color={colors.navy} /> : (
            <>
              {icon}
              <Text style={[styles.txt, { color: colors.navy }]}>{title}</Text>
            </>
          )}
        </LinearGradient>
      </TouchableOpacity>
    );
  }
  if (variant === "secondary") {
    return (
      <TouchableOpacity testID={testID} onPress={handle} activeOpacity={0.85} disabled={disabled || loading} style={[full && { alignSelf: "stretch" }]}>
        <View style={[styles.btn, { backgroundColor: colors.navy3, borderWidth: 1, borderColor: colors.violet }]}>
          {loading ? <ActivityIndicator color={colors.ivory} /> : (
            <>
              {icon}
              <Text style={[styles.txt, { color: colors.lavender }]}>{title}</Text>
            </>
          )}
        </View>
      </TouchableOpacity>
    );
  }
  return (
    <TouchableOpacity testID={testID} onPress={handle} activeOpacity={0.7} disabled={disabled || loading} style={[full && { alignSelf: "stretch" }]}>
      <View style={[styles.btn, { backgroundColor: "transparent" }]}>
        {icon}
        <Text style={[styles.txt, { color: colors.lavender }]}>{title}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  txt: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    letterSpacing: 0.3,
  },
});

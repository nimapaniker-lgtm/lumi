import React from "react";
import { TextInput, View, Text, StyleSheet, TextInputProps } from "react-native";
import { colors, fontFamily, radius } from "./theme";

type Props = TextInputProps & {
  label?: string;
  testID?: string;
  error?: string;
};

export function Field({ label, testID, error, style, ...rest }: Props) {
  return (
    <View style={{ alignSelf: "stretch", marginBottom: 14 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        testID={testID}
        placeholderTextColor={colors.muted}
        style={[styles.input, error && { borderColor: colors.red }, style]}
        {...rest}
      />
      {error ? <Text style={styles.err}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    color: colors.lavender,
    fontFamily: fontFamily.mono,
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.navy2,
    borderWidth: 1,
    borderColor: colors.border2,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: colors.ivory,
    fontFamily: fontFamily.sans,
    fontSize: 15,
  },
  err: {
    color: colors.red,
    marginTop: 4,
    fontSize: 12,
    fontFamily: fontFamily.sans,
  },
});

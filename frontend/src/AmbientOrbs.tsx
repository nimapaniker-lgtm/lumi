import React, { useEffect, useRef } from "react";
import { View, StyleSheet, Animated, Easing } from "react-native";
import { colors } from "./theme";

// Floating ambient orbs for premium feel — used on splash, login, hero sections
export function AmbientOrbs({ count = 3 }: { count?: number }) {
  const anims = useRef(
    Array.from({ length: count }).map(() => new Animated.Value(0))
  ).current;

  useEffect(() => {
    const loops = anims.map((a, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(a, {
            toValue: 1,
            duration: 6000 + i * 1500,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(a, {
            toValue: 0,
            duration: 6000 + i * 1500,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [anims]);

  const palette = [
    { color: colors.violet, size: 320, x: -60, y: -40 },
    { color: colors.gold, size: 240, x: 220, y: 320 },
    { color: colors.violetL, size: 280, x: 60, y: 580 },
  ];

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {palette.slice(0, count).map((p, i) => {
        const translateY = anims[i].interpolate({ inputRange: [0, 1], outputRange: [0, 40] });
        const opacity = anims[i].interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.55] });
        return (
          <Animated.View
            key={i}
            style={[
              styles.orb,
              {
                width: p.size,
                height: p.size,
                left: p.x,
                top: p.y,
                backgroundColor: p.color,
                opacity,
                transform: [{ translateY }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  orb: {
    position: "absolute",
    borderRadius: 999,
  },
});

import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { colors as darkColors } from "./theme";

const KEY = "lumiqo_theme";

// Light palette mapped to same keys as dark
export const lightColors = {
  navy: "#FAF8F2",       // background
  navy2: "#FFFFFF",      // card
  navy3: "#F4F2FA",      // raised card
  navy4: "#EDE8FF",      // accent surface
  violet: "#5A3ECA",
  violetL: "#7C5CFC",
  violetD: "#3D2A8A",
  lavender: "#5A3ECA",
  lavender2: "#7C5CFC",
  gold: "#B8902F",
  goldL: "#D4A843",
  ivory: "#0B0F2E",       // primary text
  ivory2: "#131840",
  green: "#0F8A5E",
  red: "#C04545",
  orange: "#C46924",
  muted: "#7E7AA8",
  muted2: "#5E5A88",
  border: "rgba(11,15,46,0.12)",
  border2: "rgba(11,15,46,0.20)",
};

type Mode = "dark" | "light";
const Ctx = createContext<{ mode: Mode; toggle: () => void; c: typeof darkColors }>({
  mode: "dark", toggle: () => {}, c: darkColors,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<Mode>("dark");
  useEffect(() => { AsyncStorage.getItem(KEY).then((v) => { if (v === "light" || v === "dark") setMode(v); }); }, []);
  const toggle = () => {
    const next: Mode = mode === "dark" ? "light" : "dark";
    setMode(next);
    AsyncStorage.setItem(KEY, next).catch(() => {});
  };
  const c = mode === "dark" ? darkColors : (lightColors as any);
  return <Ctx.Provider value={{ mode, toggle, c }}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);

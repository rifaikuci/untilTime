import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Appearance, StatusBar, useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Renkler web'deki assets/css/main.css değişkenleriyle aynıdır.
export const ACCENTS = [
  ["#FF6B6B", "Mercan (varsayılan)"], ["#3B82F6", "Okyanus"], ["#8B5CF6", "Lavanta"], ["#10B981", "Zümrüt"],
  ["#F97316", "Turuncu"], ["#EC4899", "Pembe"], ["#14B8A6", "Turkuaz"], ["#EAB308", "Hardal"], ["#64748B", "Grafit"],
];
const DEFAULT_ACCENT = ACCENTS[0][0];
const KEY = "@untiltime/appearance";

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// CSS color-mix(in srgb, a p%, b)
export const mix = (a, p, b) => {
  const x = rgb(a), y = rgb(b);
  return `#${x.map((v, i) => Math.round(v * p + y[i] * (1 - p)).toString(16).padStart(2, "0")).join("")}`;
};
export const alpha = (hex, a) => `rgba(${rgb(hex).join(",")},${a})`;

const LIGHT = {
  bg: "#FFF8F4", surface: "#FFFFFF", surface2: "#FFF1EB", surface3: "#FBE7DF", text: "#1F1A2E", text2: "#6E6574",
  text3: "#A69CA6", border: "#F2E3DC", ringTrack: "#F7E6DF",
};
const DARK = {
  bg: "#0E0E20", surface: "#17172D", surface2: "#1E1E38", surface3: "#272745", text: "#EEEAF4", text2: "#A7A1B5",
  text3: "#6F6A82", border: "#2A2A48", ringTrack: "#24243F",
};

const buildColors = (isDark, accent) => {
  const custom = accent.toUpperCase() !== DEFAULT_ACCENT;
  const c = { ...(isDark ? DARK : LIGHT) };
  if (custom && !isDark) {
    Object.assign(c, {
      bg: mix(accent, 0.04, "#FFFFFF"), surface2: mix(accent, 0.07, "#FFFFFF"), surface3: mix(accent, 0.12, "#FFFFFF"),
      border: mix(accent, 0.11, "#F4F4F6"), ringTrack: mix(accent, 0.12, "#FFFFFF"),
    });
  }
  const primaryLight = custom ? mix(accent, 0.72, "#FFFFFF") : "#FF8E8E";
  const primaryDark = custom ? mix(accent, 0.84, "#000000") : "#E84545";
  return {
    ...c, primary: accent, primaryLight, primaryDark, short: "#12A594", long: "#6366F1", flame: "#F97316",
    success: "#10B981", warning: "#F59E0B", danger: "#EF4444",
    // Henüz yenilenmemiş ekranların kullandığı eski adlar.
    secondary: "#1A535C", secondaryLight: "#2B7A83", accent: "#FFD166", background: c.bg, card: c.surface, cardBorder: c.border,
    textSecondary: c.text2, textTertiary: c.text3, textInverse: "#FFFFFF", divider: c.border, icon: c.text2, iconActive: accent,
    error: "#EF4444", info: "#3B82F6", shadow: "rgba(0,0,0,0.08)", shadowStrong: "rgba(0,0,0,0.15)", timerText: accent,
    timerActive: "#10B981", headerGradientStart: accent, headerGradientEnd: primaryLight, modalOverlay: "rgba(0,0,0,0.5)",
    modalBackground: c.surface, drawerBackground: c.bg, drawerActiveItem: alpha(accent, 0.1), inputBackground: c.surface2,
    inputBorder: c.border, inputFocusBorder: accent, skeleton: c.surface2, skeletonHighlight: c.surface3, tabActive: accent,
    tabInactive: c.text3, badgeBg: alpha("#EF4444", 0.14), badgeText: "#EF4444", chipBg: c.surface2, chipText: c.text2,
    statusBarStyle: isDark ? "light-content" : "dark-content",
  };
};

export const FONT = {
  regular: "PlusJakartaSans-Regular", medium: "PlusJakartaSans-Medium", semibold: "PlusJakartaSans-SemiBold",
  displayLight: "Outfit-Light", display: "Outfit-Regular", displayMedium: "Outfit-Medium", displaySemibold: "Outfit-SemiBold",
};

const ThemeContext = createContext(null);

export const ThemeProvider = ({ children }) => {
  const system = useColorScheme();
  const [pref, setPref] = useState({ mode: "system", accent: DEFAULT_ACCENT });

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      const saved = raw ? JSON.parse(raw) : null;
      if (saved && /^#[0-9a-f]{6}$/i.test(saved.accent)) setPref({ mode: saved.mode || "system", accent: saved.accent });
    }).catch(() => {});
  }, []);

  // Durum çubuğu, uyarılar ve klavye de uygulamanın temasına uysun. Tam ekran her zaman koyudur.
  const [forceDark, setForceDark] = useState(false);
  useEffect(() => { Appearance.setColorScheme(forceDark ? "dark" : pref.mode === "system" ? "unspecified" : pref.mode); }, [forceDark, pref.mode]);

  const update = useCallback((patch) => setPref((prev) => {
    const next = { ...prev, ...patch };
    const saved = AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
    // Pomodoro/rutin bildirimleri rengi kayıttan okur; kayıt bitince tazelenir (döngüsel import olmasın diye çağrı anında alınır).
    if (patch.accent && patch.accent !== prev.accent) {
      saved.then(() => {
        require("../util/pomodoroStore").pomodoroStore.refreshNotification();
        require("../util/timerNotifications").refreshTimerNotifications();
        require("../util/notificationColor").syncLiveActivityAccent();
      });
    }
    return next;
  }), []);

  const isDark = pref.mode === "system" ? system === "dark" : pref.mode === "dark";
  const colors = useMemo(() => buildColors(isDark, pref.accent), [isDark, pref.accent]);
  const value = useMemo(() => ({
    theme: { dark: isDark, colors }, isDark, colors, mode: pref.mode, accent: pref.accent, setForceDark,
    setMode: (mode) => update({ mode }), setAccent: (accent) => update({ accent }),
    toggleTheme: () => update({ mode: isDark ? "light" : "dark" }),
  }), [isDark, colors, pref, update]);

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.bg} />
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within a ThemeProvider");
  return context;
};

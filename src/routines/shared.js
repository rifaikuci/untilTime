import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, View } from "react-native";
import { Icon, T } from "../../components/ui";
import { Tag, alpha } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { routineStore } from "../../util/routineStore";
import { t } from "../../util/i18n";

export const PRIORITIES = [
  ["low", "Düşük", "arrow-down", "#10B981", "#0E9F6E", "#34D399"],
  ["medium", "Orta", "minus", "#F59E0B", "#B7791F", "#FBBF24"],
  ["high", "Yüksek", "arrow-up", "#EF4444", "#DC2626", "#F87171"],
];
export const priorityOf = (key) => PRIORITIES.find(([k]) => k === key) || PRIORITIES[1];
export const colorOf = (r) => (/^#[0-9a-f]{6}$/i.test(r?.color || "") ? r.color : "#FF6B6B");

export const PriorityTag = ({ value, suffix }) => {
  const { isDark } = useTheme();
  const [, label, icon, base, light, dark] = priorityOf(value);
  return <Tag icon={icon} label={suffix ? t("{level} öncelik", { level: t(label) }) : t(label)} bg={alpha(base, 0.14)} color={isDark ? dark : light} />;
};

export const EmojiBox = ({ routine, size = 48 }) => (
  <View style={{ width: size, height: size, borderRadius: size * 0.29, alignItems: "center", justifyContent: "center", backgroundColor: alpha(colorOf(routine), 0.15) }}><T s={size * 0.5}>{routine?.emoji || "⏱️"}</T></View>
);

export const PlayBtn = ({ routine, busy, size = 56 }) => {
  const { colors } = useTheme();
  const c = colorOf(routine);
  const on = routine.active;
  return (
    <Pressable onPress={() => routineStore.toggle(routine.id)} disabled={busy || routine.local} accessibilityRole="button" accessibilityLabel={t(on ? "Durdur: {title}" : "Başlat: {title}", { title: routine.title })}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: on ? colors.surface : c, borderWidth: on ? 2 : 0, borderColor: c, opacity: routine.local ? 0.4 : 1, transform: [{ scale: pressed ? 0.94 : 1 }], shadowColor: c, shadowOpacity: on ? 0 : 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: on ? 0 : 4 })}>
      {busy ? <ActivityIndicator color={on ? c : "#fff"} /> : <Icon name={on ? "stop" : "play"} size={size * 0.5} color={on ? c : "#fff"} />}
    </Pressable>
  );
};

// Çalışan sayaç varken her saniye yeniden çizer.
export const useTick = (active) => {
  const [, set] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => set((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [active]);
};

export const confirmDelete = (r, onDone) => Alert.alert(t("Rutini sil?"), t('"{title}" ve geçmişi listeden kaldırılacak. Bu işlem geri alınamaz.', { title: r.title }), [
  { text: t("Vazgeç"), style: "cancel" },
  { text: t("Sil"), style: "destructive", onPress: async () => { if (await routineStore.remove(r.id)) onDone?.(); } },
]);

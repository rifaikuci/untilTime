import React from "react";
import { Alert, Pressable, View } from "react-native";
import { Icon, T } from "../../components/ui";
import { alpha } from "../../components/ui/extra";
import { DAYS } from "../../components/ui/pickers";
import { useTheme } from "../../constants/ThemeContext";
import { MONTHS_LONG, WEEKDAYS_LONG, addDays, isoDay, parseDay } from "../../util/format";
import { habitStore, isDone, isPlanned } from "../../util/habitStore";
import { t } from "../../util/i18n";

export const PRESETS = [
  ["Bir vakit cemaatle namaz", "🕌", "#10B981", []], ["Kuran okumak", "📖", "#6366F1", []], ["Spor", "🏃", "#F97316", [1, 3, 5]],
  ["Su içmek (2 L)", "💧", "#06B6D4", []], ["Kitap okumak", "📚", "#8B5CF6", []], ["Erken kalkmak", "🌅", "#F59E0B", []],
].map(([title, emoji, color, days]) => ({ title, emoji, color, days }));

export const daysText = (days) => (!days.length || days.length === 7 ? t("Her gün") : DAYS.filter(([k]) => days.includes(k)).map(([, short]) => t(short)).join(" · "));
export const longDate = (iso) => { const d = parseDay(iso); return `${d.getDate()} ${t(MONTHS_LONG[d.getMonth()])} ${t(WEEKDAYS_LONG[d.getDay()])}`; };
export const dayState = (h, iso, now) => t(h.auto.includes(iso) ? "rutinden otomatik yapıldı" : isDone(h, iso) ? "yapıldı" : iso > now ? "gelecek" : isPlanned(h, iso) ? "yapılmadı" : "planlı değil");

export const AutoMark = ({ color, size = 13, style }) => (
  <View pointerEvents="none" style={[{ position: "absolute", width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: "#fff", borderWidth: 1, borderColor: color }, style]}><Icon name="link-variant" size={size * 0.65} color={color} /></View>
);

// Bir ayın takvimi; ardışık yapılan günler birleşik şerit gibi görünür.
export const MonthGrid = React.memo(({ h, year, month, now, size = 36 }) => {
  const { colors } = useTheme();
  const count = new Date(year, month + 1, 0).getDate();
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const small = size < 34;
  return (
    <View style={{ direction: "ltr", gap: small ? 2 : 5 }}>
      <View style={{ flexDirection: "row" }}>{DAYS.map(([k, short]) => <T key={k} w="semibold" s={small ? 10 : 11.5} c="text3" style={{ flex: 1, textAlign: "center" }}>{t(short)}</T>)}</View>
      {Array.from({ length: cells.length / 7 }, (_, row) => (
        <View key={row} style={{ flexDirection: "row" }}>
          {cells.slice(row * 7, row * 7 + 7).map((day, col) => {
            if (!day) return <View key={col} style={{ flex: 1 }} />;
            const iso = isoDay(new Date(year, month, day));
            const done = isDone(h, iso);
            const future = iso > now;
            const planned = isPlanned(h, iso);
            const missed = !done && !future && planned && iso >= h.start && iso !== now;
            const joinL = done && col > 0 && day > 1 && isDone(h, addDays(iso, -1));
            const joinR = done && col < 6 && day < count && isDone(h, addDays(iso, 1));
            const ring = iso === now ? { borderWidth: 2, borderColor: done ? "#fff" : h.color } : missed ? { borderWidth: 1.5, borderColor: alpha(colors.danger, 0.4) } : null;
            return (
              <Pressable key={col} disabled={future} onPress={() => habitStore.toggle(h.id, iso)} accessibilityRole="button" accessibilityElementsHidden={future} importantForAccessibility={future ? "no" : "auto"} accessibilityState={{ selected: done, disabled: future }} accessibilityLabel={`${longDate(iso)} ${year}: ${dayState(h, iso, now)}`}
                style={{ flex: 1, height: size + 4, alignItems: "center", justifyContent: "center" }}>
                {done ? <View style={{ position: "absolute", top: 2, bottom: 2, left: joinL ? 0 : 3, right: joinR ? 0 : 3, backgroundColor: h.color, borderTopLeftRadius: joinL ? 0 : size, borderBottomLeftRadius: joinL ? 0 : size, borderTopRightRadius: joinR ? 0 : size, borderBottomRightRadius: joinR ? 0 : size }} /> : null}
                <View style={[{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", opacity: future ? 0.5 : 1 }, ring]}>
                  <T w={done ? "semibold" : "medium"} s={small ? 11.5 : 13.5} color={done ? "#fff" : future || !planned ? colors.text3 : missed ? colors.text2 : colors.text}>{day}</T>
                </View>
                {h.auto.includes(iso) ? <AutoMark color={h.color} size={small ? 11 : 13} style={{ right: 1, bottom: 0 }} /> : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
});

export const monthDone = (h, year, month) => { const key = isoDay(new Date(year, month, 1)).slice(0, 7); return [...new Set([...h.logs, ...h.auto])].filter((d) => d.startsWith(key)).length; };

export const Legend = ({ h }) => {
  const { colors } = useTheme();
  const items = [["Yapıldı", { backgroundColor: h.color }], ...(h.routine ? [["Rutinden", null]] : []), ["Kaçırıldı", { borderWidth: 1.5, borderColor: alpha(colors.danger, 0.55) }], ["Planlı değil", { backgroundColor: colors.surface3 }]];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 14 }}>
      {items.map(([label, style]) => <View key={label} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>{style ? <View style={[{ width: 12, height: 12, borderRadius: 6 }, style]} /> : <View style={{ width: 14, height: 14 }}><AutoMark color={h.color} style={{ left: 0, top: 0 }} /></View>}<T s={12} c="text2">{t(label)}</T></View>)}
    </View>
  );
};

export const confirmDelete = (h, onDone) => Alert.alert(t("Alışkanlık silinsin mi?"), t("“{title}” ve takvimi listeden kaldırılacak.", { title: h.title }), [
  { text: t("Vazgeç"), style: "cancel" },
  { text: t("Sil"), style: "destructive", onPress: async () => { if (await habitStore.remove(h.id)) onDone?.(); } },
]);

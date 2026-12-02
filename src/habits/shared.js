import React, { useMemo, useRef, useState } from "react";
import { Alert, PanResponder, View } from "react-native";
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
// Dokun: o günü işaretle/kaldır. Basılı tut ve sürükle: aradaki günlerin hepsi ilk günün tersine çevrilir
// (ilk gün boşsa hepsi işaretlenir, doluysa hepsinin işareti kalkar). Sürüklerken sayfa kaydırması durur (onDrag).
const HOLD_MS = 250;
export const MonthGrid = React.memo(({ h, year, month, now, size = 36, onDrag }) => {
  const { colors } = useTheme();
  const count = new Date(year, month + 1, 0).getDate();
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const small = size < 34;
  const isoOf = (day) => isoDay(new Date(year, month, day));

  const [sel, setSel] = useState(null); // { from, to, done }
  const grid = useRef(null);
  const rows = useRef([]);
  const g = useRef({}).current;
  g.live = { h, now, count, lead, onDrag, isoOf };

  const pan = useMemo(() => {
    const dayAt = (pageX, pageY) => {
      const { box, live } = g;
      if (!box) return null;
      const col = Math.floor((pageX - box.x) / (box.w / 7));
      const y = pageY - box.y;
      const row = rows.current.findIndex((r) => r && y >= r.y && y < r.y + r.h);
      if (col < 0 || col > 6 || row < 0) return null;
      const day = row * 7 + col - live.lead + 1;
      return day >= 1 && day <= live.count && live.isoOf(day) <= live.now ? day : null;
    };
    const select = (next) => { g.sel = next; setSel(next); };
    const finish = () => {
      clearTimeout(g.timer);
      if (g.drag) g.live.onDrag?.(false);
      g.drag = false;
      select(null);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      // Basılı tutup sürüklemeye başlamadan önce sayfa kaydırması dokunuşu alabilir.
      onPanResponderTerminationRequest: () => !g.drag,
      onPanResponderGrant: (e) => {
        const { pageX, pageY } = e.nativeEvent;
        g.drag = false; g.moved = false; g.start = null; g.sel = null;
        grid.current?.measure((x, y, w, hh, px, py) => { g.box = { x: px, y: py, w }; g.start = dayAt(pageX, pageY); });
        g.timer = setTimeout(() => {
          if (g.moved || !g.start) return;
          g.drag = true;
          g.live.onDrag?.(true);
          select({ from: g.start, to: g.start, done: !isDone(g.live.h, g.live.isoOf(g.start)) });
        }, HOLD_MS);
      },
      onPanResponderMove: (e, gs) => {
        if (!g.drag) {
          if (Math.abs(gs.dx) + Math.abs(gs.dy) > 8) { g.moved = true; clearTimeout(g.timer); }
          return;
        }
        const day = dayAt(e.nativeEvent.pageX, e.nativeEvent.pageY);
        if (day && g.sel && day !== g.sel.to) select({ ...g.sel, to: day });
      },
      onPanResponderRelease: () => {
        const { live } = g;
        if (g.drag && g.sel) {
          const lo = Math.min(g.sel.from, g.sel.to);
          const hi = Math.max(g.sel.from, g.sel.to);
          habitStore.setDays(live.h.id, Array.from({ length: hi - lo + 1 }, (_, i) => live.isoOf(lo + i)), g.sel.done);
        } else if (!g.moved && g.start) habitStore.toggle(live.h.id, live.isoOf(g.start));
        finish();
      },
      onPanResponderTerminate: finish,
    });
  }, []);

  // Sürüklenirken önizleme: seçili aralık hedef duruma göre gösterilir.
  const lo = sel ? Math.min(sel.from, sel.to) : 0;
  const hi = sel ? Math.max(sel.from, sel.to) : -1;
  const doneOn = (day) => {
    const iso = isoOf(day);
    if (day >= lo && day <= hi && iso <= now && !h.auto.includes(iso)) return sel.done;
    return isDone(h, iso);
  };

  return (
    <View style={{ direction: "ltr", gap: small ? 2 : 5 }}>
      <View style={{ flexDirection: "row" }}>{DAYS.map(([k, short]) => <T key={k} w="semibold" s={small ? 10 : 11.5} c="text3" style={{ flex: 1, textAlign: "center" }}>{t(short)}</T>)}</View>
      <View ref={grid} collapsable={false} style={{ gap: small ? 2 : 5 }} {...pan.panHandlers}>
        {Array.from({ length: cells.length / 7 }, (_, row) => (
          <View key={row} style={{ flexDirection: "row" }} onLayout={(e) => { const { y, height } = e.nativeEvent.layout; rows.current[row] = { y, h: height }; }}>
            {cells.slice(row * 7, row * 7 + 7).map((day, col) => {
              if (!day) return <View key={col} style={{ flex: 1 }} />;
              const iso = isoOf(day);
              const done = doneOn(day);
              const future = iso > now;
              const planned = isPlanned(h, iso);
              const missed = !done && !future && planned && iso >= h.start && iso !== now;
              const joinL = done && col > 0 && day > 1 && doneOn(day - 1);
              const joinR = done && col < 6 && day < count && doneOn(day + 1);
              const ring = iso === now ? { borderWidth: 2, borderColor: done ? "#fff" : h.color } : missed ? { borderWidth: 1.5, borderColor: alpha(colors.danger, 0.4) } : null;
              const picked = day >= lo && day <= hi;
              return (
                <View key={col} accessible={!future} accessibilityRole="button" accessibilityElementsHidden={future} importantForAccessibility={future ? "no" : "auto"} accessibilityState={{ selected: done, disabled: future }} accessibilityLabel={`${longDate(iso)} ${year}: ${dayState(h, iso, now)}`}
                  accessibilityActions={[{ name: "activate" }]} onAccessibilityAction={() => habitStore.toggle(h.id, iso)}
                  style={{ flex: 1, height: size + 4, alignItems: "center", justifyContent: "center" }}>
                  {done ? <View style={{ position: "absolute", top: 2, bottom: 2, left: joinL ? 0 : 3, right: joinR ? 0 : 3, backgroundColor: h.color, opacity: picked ? 0.75 : 1, borderTopLeftRadius: joinL ? 0 : size, borderBottomLeftRadius: joinL ? 0 : size, borderTopRightRadius: joinR ? 0 : size, borderBottomRightRadius: joinR ? 0 : size }} /> : null}
                  <View style={[{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", opacity: future ? 0.5 : 1 }, ring, picked && !done ? { borderWidth: 1.5, borderColor: h.color, borderStyle: "dashed" } : null]}>
                    <T w={done ? "semibold" : "medium"} s={small ? 11.5 : 13.5} color={done ? "#fff" : future || !planned ? colors.text3 : missed ? colors.text2 : colors.text}>{day}</T>
                  </View>
                  {h.auto.includes(iso) ? <AutoMark color={h.color} size={small ? 11 : 13} style={{ right: 1, bottom: 0 }} /> : null}
                </View>
              );
            })}
          </View>
        ))}
      </View>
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

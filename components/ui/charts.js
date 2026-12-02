import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { Icon, T } from "./index";
import { alpha } from "./extra";
import { useTheme } from "../../constants/ThemeContext";
import { duration } from "../../util/format";
import { t } from "../../util/i18n";

// Çubuk grafiğin ölçüleri: süre ya da adet.
const niceMax = (sec) => { const m = sec / 60; return ([5, 10, 15, 30, 60, 90, 120, 180, 240, 360, 480, 720, 1440, 2400, 3000, 6000, 12000, 18000, 24000, 30000, 36000].find((s) => s >= m) || Math.ceil(m / 600) * 600) * 60; };
const axis = (sec) => { const m = Math.round(sec / 60); return m >= 60 ? t("{n}s", { n: +(m / 60).toFixed(1) }) : t("{n}d", { n: m }); };
export const SECONDS = { value: (d) => d.seconds, text: duration, axis, nice: (m) => niceMax(Math.max(60, m)) };
export const COUNT = { value: (d) => d.pomo, text: (v) => t("{n} tur", { n: v }), axis: String, nice: (m) => [2, 4, 6, 8, 10, 20, 30, 40, 50, 100, 150, 200, 300, 400, 500, 1000].find((s) => s >= m) || Math.ceil(m / 1000) * 1000 };

// data: [{ label, tip, isToday, seconds | pomo }]. Çubuğa dokununca değeri üstte görünür.
export const BarChart = ({ data, color, label, kind = SECONDS }) => {
  const { colors } = useTheme();
  const [pick, setPick] = useState(null);
  const max = kind.nice(Math.max(0, ...data.map(kind.value)));
  const sel = pick !== null ? data[pick] : null;
  return (
    <View accessible accessibilityLabel={label}>
      <T s={12.5} c="text2" style={{ minHeight: 20 }}>{sel ? `${sel.tip} · ${kind.text(kind.value(sel))}` : " "}</T>
      <View style={{ height: 190, direction: "ltr" }}>
        {[0, 0.5, 1].map((f) => <View key={f} style={{ position: "absolute", left: 0, right: 0, bottom: 24 + f * 156, borderTopWidth: 1, borderTopColor: colors.border }}><T s={10} c="text3" style={{ position: "absolute", left: 0, top: -14 }}>{kind.axis(max * f)}</T></View>)}
        <View style={{ position: "absolute", left: 28, right: 0, top: 0, bottom: 0, flexDirection: "row", alignItems: "flex-end", gap: data.length > 10 ? 2 : 8 }}>
          {data.map((d, i) => {
            const v = kind.value(d);
            return (
              <Pressable key={i} onPress={() => setPick(i === pick ? null : i)} style={{ flex: 1, height: "100%", justifyContent: "flex-end" }}>
                <View style={{ height: v ? Math.max(3, (v / max) * 156) : 2, borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: !v ? colors.ringTrack : d.isToday || pick === i ? color : alpha(color, 0.5) }} />
                <View style={{ height: 24, alignItems: "center", justifyContent: "center" }}><View style={{ width: 40, alignItems: "center" }}><T s={10.5} c={d.isToday ? "text" : "text3"} numberOfLines={1}>{d.label}</T></View></View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
};

export const ChartTable = ({ data, kind = SECONDS }) => {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const rows = data.filter(kind.value);
  return (
    <View>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 8 }}><T w="medium" s={13} c="text2">{t("Tablo olarak göster")}</T><Icon name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.text3} /></Pressable>
      {!open ? null : rows.length ? rows.map((d, i) => <View key={i} style={{ flexDirection: "row", paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border }}><T s={13} c="text2" style={{ flex: 1 }}>{d.tip}</T><T w="medium" s={13}>{kind.text(kind.value(d))}</T></View>) : <T s={13} c="text3">{t("Kayıt yok")}</T>}
    </View>
  );
};

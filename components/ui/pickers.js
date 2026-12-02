import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { Chip, Icon, T } from "./index";
import { Input, alpha } from "./extra";
import { useTheme } from "../../constants/ThemeContext";
import { t } from "../../util/i18n";

// Formların ortak seçicileri (rutin, alışkanlık).
export const COLORS = ["#FF6B6B", "#6366F1", "#3B82F6", "#10B981", "#F59E0B", "#EC4899", "#8B5CF6", "#14B8A6", "#F97316", "#EF4444", "#06B6D4", "#84CC16"];
export const DAYS = [[1, "Pt", "Pazartesi"], [2, "Sa", "Salı"], [3, "Ça", "Çarşamba"], [4, "Pe", "Perşembe"], [5, "Cu", "Cuma"], [6, "Ct", "Cumartesi"], [0, "Pz", "Pazar"]];

// Yazılan metindeki son simge; harf ve rakam sayılmaz (sunucu en çok 8 karakter saklar).
export const pickEmoji = (text) => {
  const found = String(text).match(/(?:[\u{1F1E6}-\u{1F1FF}]{2}|\p{Extended_Pictographic}(?:️|[\u{1F3FB}-\u{1F3FF}])?(?:‍\p{Extended_Pictographic}(?:️|[\u{1F3FB}-\u{1F3FF}])?)*)/gu);
  const last = found?.[found.length - 1] || "";
  return Array.from(last).length <= 8 ? last : "";
};

export const EmojiPicker = ({ options, value, color, onChange }) => {
  const { colors } = useTheme();
  const [custom, setCustom] = useState(false);
  const cell = (on) => ({ width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: on ? alpha(color, 0.16) : colors.surface2, borderWidth: on ? 2 : 1, borderColor: on ? color : colors.border });
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(options.includes(value) ? options : [...options, value]).map((em) => <Pressable key={em} onPress={() => onChange(em)} accessibilityRole="button" accessibilityLabel={em} accessibilityState={{ selected: value === em }} style={cell(value === em)}><T s={22}>{em}</T></Pressable>)}
        <Pressable onPress={() => setCustom(!custom)} accessibilityRole="button" accessibilityLabel={t("Kendi simgen")} accessibilityState={{ expanded: custom }} style={cell(false)}><Icon name={custom ? "close" : "plus"} size={21} color={colors.text2} /></Pressable>
      </View>
      {custom ? <Input value="" onChangeText={(text) => { const em = pickEmoji(text); if (em) { onChange(em); setCustom(false); } }} autoFocus placeholder={t("Bir emoji yaz ya da yapıştır")} accessibilityLabel={t("Kendi simgen")} autoCorrect={false} /> : null}
    </View>
  );
};

export const ColorPicker = ({ value, onChange }) => {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {COLORS.map((c) => <Pressable key={c} onPress={() => onChange(c)} accessibilityRole="button" accessibilityLabel={t("Renk {hex}", { hex: c })} accessibilityState={{ selected: value === c }} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c, alignItems: "center", justifyContent: "center", borderWidth: value === c ? 3 : 0, borderColor: colors.text }}>{value === c ? <Icon name="check" size={18} color="#fff" /> : null}</Pressable>)}
    </View>
  );
};

// Hızlı seçim: tek tek dokunmak yerine sık kullanılan gün grupları.
const DAY_SETS = [["Her gün", [0, 1, 2, 3, 4, 5, 6]], ["Hafta içi", [1, 2, 3, 4, 5]], ["Hafta sonu", [0, 6]]];

export const DayPicker = ({ value, color, onChange }) => {
  const { colors } = useTheme();
  const same = (list) => list.length === value.length && list.every((d) => value.includes(d));
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {DAYS.map(([key, short, long]) => {
          const on = value.includes(key);
          return <Pressable key={key} onPress={() => onChange(on ? value.filter((d) => d !== key) : [...value, key].sort())} accessibilityRole="button" accessibilityLabel={t(long)} accessibilityState={{ selected: on }} style={{ flex: 1, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: on ? color : colors.surface2, borderWidth: 1, borderColor: on ? color : colors.border }}><T w="medium" s={13} color={on ? "#fff" : colors.text2}>{t(short)}</T></Pressable>;
        })}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {DAY_SETS.map(([label, list]) => <Chip key={label} small color={color} active={same(list)} onPress={() => onChange([...list])}>{t(label)}</Chip>)}
        {value.length ? <Chip small onPress={() => onChange([])}>{t("Temizle")}</Chip> : null}
      </View>
    </View>
  );
};

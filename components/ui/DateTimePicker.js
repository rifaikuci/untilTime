import React, { useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { Chip, Icon, IconBtn, T } from "./index";
import { DAYS } from "./pickers";
import { useTheme } from "../../constants/ThemeContext";
import { MONTHS, MONTHS_LONG, WEEKDAYS_LONG, addDays, isoDay, parseDay } from "../../util/format";
import { t } from "../../util/i18n";

// Web'deki açılır tarih ve saat seçicinin karşılığı (assets/js/datetime-picker.js).
const MIN_YEAR = 1900;
const YEARS = Array.from({ length: 2200 - MIN_YEAR + 1 }, (_, i) => MIN_YEAR + i);
const YEAR_W = 70;
const two = (n) => String(n).padStart(2, "0");
const addMonth = (iso) => { const d = parseDay(iso); const last = new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate(); return isoDay(new Date(d.getFullYear(), d.getMonth() + 1, Math.min(d.getDate(), last))); };

export const PickerButton = ({ icon, text, empty, open, label, onPress, onClear, clearLabel }) => {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${text}`} accessibilityState={{ expanded: open }}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: open ? colors.primary : colors.border, backgroundColor: colors.surface2 }}>
      <Icon name={icon} size={18} color={colors.text2} />
      <T s={15} c={empty ? "text3" : "text"} style={{ flex: 1 }}>{text}</T>
      {onClear && !empty ? <Pressable onPress={onClear} hitSlop={10} accessibilityRole="button" accessibilityLabel={clearLabel}><Icon name="close-circle" size={19} color={colors.text3} /></Pressable> : <Icon name={open ? "chevron-up" : "chevron-down"} size={20} color={colors.text3} />}
    </Pressable>
  );
};

const Panel = ({ children }) => {
  const { colors } = useTheme();
  return <View style={{ padding: 12, gap: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>{children}</View>;
};
const chosen = (on, colors) => ({ alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: on ? colors.primary : colors.surface2 });

export const DatePanel = ({ value, onPick }) => {
  const { colors } = useTheme();
  const today = isoDay(new Date());
  const start = parseDay(value || today);
  const [view, setView] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const [mode, setMode] = useState("days");
  const { y, m } = view;
  const move = (n) => { const d = new Date(y, m + n, 1); if (d.getFullYear() >= MIN_YEAR && d.getFullYear() <= 2200) setView({ y: d.getFullYear(), m: d.getMonth() }); };
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const count = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(lead).fill(0), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(0);
  const title = (key, text) => (
    <Pressable onPress={() => setMode(mode === key ? "days" : key)} accessibilityRole="button" accessibilityState={{ expanded: mode === key }} style={{ flexDirection: "row", alignItems: "center", gap: 3, padding: 6 }}>
      <T w="semibold" s={15.5}>{text}</T><Icon name={mode === key ? "chevron-up" : "chevron-down"} size={17} color={colors.text3} />
    </Pressable>
  );
  return (
    <Panel>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <IconBtn icon="chevron-left" size={36} label={t("Önceki ay")} onPress={() => move(-1)} />
        <View style={{ flex: 1, flexDirection: "row", justifyContent: "center" }}>{title("months", t(MONTHS_LONG[m]))}{title("years", String(y))}</View>
        <IconBtn icon="chevron-right" size={36} label={t("Sonraki ay")} onPress={() => move(1)} />
      </View>
      {mode === "years" ? (
        <FlatList horizontal data={YEARS} keyExtractor={String} showsHorizontalScrollIndicator={false} initialScrollIndex={Math.max(0, y - MIN_YEAR - 2)} getItemLayout={(_, index) => ({ length: YEAR_W, offset: YEAR_W * index, index })}
          renderItem={({ item }) => <View style={{ width: YEAR_W, paddingHorizontal: 3 }}><Pressable onPress={() => { setView({ y: item, m }); setMode("days"); }} accessibilityRole="button" accessibilityState={{ selected: item === y }} style={[chosen(item === y, colors), { height: 42 }]}><T w="medium" color={item === y ? "#fff" : colors.text}>{item}</T></Pressable></View>} />
      ) : null}
      {mode === "months" ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{MONTHS.map((name, i) => <Pressable key={name} onPress={() => { setView({ y, m: i }); setMode("days"); }} accessibilityRole="button" accessibilityLabel={t(MONTHS_LONG[i])} accessibilityState={{ selected: i === m }} style={[chosen(i === m, colors), { width: "23%", flexGrow: 1, height: 42 }]}><T w="medium" color={i === m ? "#fff" : colors.text}>{t(name)}</T></Pressable>)}</View>
      ) : null}
      {mode === "days" ? (
        <View style={{ direction: "ltr", gap: 3 }}>
          <View style={{ flexDirection: "row" }}>{DAYS.map(([k, short]) => <T key={k} w="semibold" s={11.5} c="text3" style={{ flex: 1, textAlign: "center" }}>{t(short)}</T>)}</View>
          {Array.from({ length: cells.length / 7 }, (_, row) => (
            <View key={row} style={{ flexDirection: "row" }}>
              {cells.slice(row * 7, row * 7 + 7).map((day, col) => {
                if (!day) return <View key={col} style={{ flex: 1 }} />;
                const date = new Date(y, m, day);
                const iso = isoDay(date);
                const on = iso === value;
                return (
                  <Pressable key={col} onPress={() => onPick(iso)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${day} ${t(MONTHS_LONG[m])} ${y} ${t(WEEKDAYS_LONG[date.getDay()])}`} style={{ flex: 1, height: 42, alignItems: "center", justifyContent: "center" }}>
                    <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: on ? colors.primary : "transparent", borderWidth: iso === today && !on ? 1.5 : 0, borderColor: colors.primary }}><T w="medium" color={on ? "#fff" : col > 4 ? colors.text2 : colors.text}>{day}</T></View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {[["Bugün", today], ["Yarın", addDays(today, 1)], ["1 hafta sonra", addDays(today, 7)], ["1 ay sonra", addMonth(today)]].map(([label, iso]) => <Chip key={label} small active={iso === value} onPress={() => onPick(iso)}>{t(label)}</Chip>)}
      </View>
    </Panel>
  );
};

export const TimePanel = ({ value, onPick }) => {
  const { colors } = useTheme();
  const [h, min] = value ? value.split(":") : ["", ""];
  const mins = Array.from({ length: 12 }, (_, i) => two(i * 5));
  if (min && !mins.includes(min)) { mins.push(min); mins.sort(); }
  const grid = (list, current, pick, width) => <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5, direction: "ltr" }}>{list.map((x) => <Pressable key={x} onPress={() => pick(x)} accessibilityRole="button" accessibilityState={{ selected: x === current }} style={[chosen(x === current, colors), { width, height: 40 }]}><T w="medium" color={x === current ? "#fff" : colors.text}>{x}</T></Pressable>)}</View>;
  return (
    <Panel>
      <T w="semibold" s={12.5} c="text2">{t("Saat")}</T>
      {grid(Array.from({ length: 24 }, (_, i) => two(i)), h, (x) => onPick(`${x}:${min || "00"}`, false), "11.4%")}
      <T w="semibold" s={12.5} c="text2">{t("Dakika")}</T>
      {grid(mins, min, (x) => onPick(`${h || "09"}:${x}`, !!h), "15.4%")}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {["09:00", "12:00", "18:00", "20:00"].map((x) => <Chip key={x} small active={x === value} onPress={() => onPick(x, true)}>{x}</Chip>)}
        <Chip small onPress={() => onPick("", true)}>{t("Saat yok")}</Chip>
      </View>
    </Panel>
  );
};

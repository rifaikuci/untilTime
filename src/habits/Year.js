import React, { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon, IconBtn, T } from "../../components/ui";
import { alpha } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { MONTHS_LONG } from "../../util/format";
import { habitStore, useHabits, yearStats } from "../../util/habitStore";
import { useToday } from "../../util/useToday";
import { t } from "../../util/i18n";
import { Legend, MonthGrid, daysText, monthDone } from "./shared";

// Bir yılın tüm ayları; geçmiş günler buradan da işaretlenir.
const HabitYear = ({ navigation, route }) => {
  const { colors } = useTheme();
  const { habits } = useHabits();
  const today = useToday();
  const thisYear = Number(today.slice(0, 4));
  const thisMonth = Number(today.slice(5, 7)) - 1;
  const [year, setYear] = useState(route.params?.year || thisYear);
  const scroll = useRef(null);
  const jumped = useRef(false);
  const [dragging, setDragging] = useState(false);
  const h = habits ? habitStore.find(route.params?.id) : null;
  if (!h) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}><IconBtn icon="arrow-left" label={t("Geri")} onPress={() => navigation.goBack()} /></SafeAreaView>;

  // Geçmişi sonradan işlemek için 10 yıl geriye gidilebilir (alışkanlık daha eskiyse oraya kadar).
  const minYear = Math.max(2000, Math.min(Number(h.start.slice(0, 4)), thisYear - 10));
  const s = yearStats(h, year, today);
  const nav = (icon, label, on, next) => <View style={{ opacity: on ? 1 : 0.35 }} pointerEvents={on ? "auto" : "none"}><IconBtn icon={icon} label={label} onPress={() => setYear(next)} /></View>;

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingHorizontal: 16, paddingVertical: 8, gap: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <IconBtn icon="arrow-left" label={t("Geri")} onPress={() => navigation.goBack()} />
          <View style={{ flex: 1 }}><T w="displayMedium" s={18} numberOfLines={1}>{`${h.emoji} ${h.title}`}</T><T s={12.5} c="text2" numberOfLines={1}>{daysText(h.days)}</T></View>
          {nav("chevron-left", t("Önceki yıl"), year > minYear, year - 1)}
          <T w="displaySemibold" s={20}>{year}</T>
          {nav("chevron-right", t("Sonraki yıl"), year < thisYear, year + 1)}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 4, paddingBottom: 4 }}>
          <T w="medium" s={13} c="text2">{t("{n} gün yapıldı", { n: s.done })}</T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}><Icon name="fire" size={14} color={colors.flame} /><T w="medium" s={13} c="text2">{t("{n} gün en uzun seri", { n: s.best })}</T></View>
          <T w="medium" s={13} c="text2">{t("{pct} tamamlama", { pct: `%${s.pct}` })}</T>
        </View>
      </View>
      <ScrollView ref={scroll} scrollEnabled={!dragging} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        {MONTHS_LONG.map((name, m) => {
          const future = year === thisYear && m > thisMonth;
          const isNow = year === thisYear && m === thisMonth;
          return (
            <View key={name} onLayout={(e) => { if (isNow && !jumped.current) { jumped.current = true; scroll.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - 16), animated: false }); } }}
              style={{ padding: 14, gap: 8, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: isNow ? alpha(h.color, 0.55) : colors.border, opacity: future ? 0.55 : 1 }}>
              <View style={{ flexDirection: "row", alignItems: "baseline" }}><T w="semibold" s={15} style={{ flex: 1 }}>{t(name)}</T>{future ? null : <T s={12.5} c="text2">{t("{n} gün", { n: monthDone(h, year, m) })}</T>}</View>
              <MonthGrid h={h} year={year} month={m} now={today} size={30} onDrag={setDragging} />
            </View>
          );
        })}
        <Legend h={h} />
      </ScrollView>
    </SafeAreaView>
  );
};

export default HabitYear;

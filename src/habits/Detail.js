import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Btn, Card, IconBtn, T } from "../../components/ui";
import { Badges, Empty, Stat, Tag, alpha } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { MONTHS_LONG, parseDay } from "../../util/format";
import { habitStats, habitStore, useHabits } from "../../util/habitStore";
import { useToday } from "../../util/useToday";
import { t } from "../../util/i18n";
import { EmojiBox } from "../routines/shared";
import HabitForm from "./Form";
import { Legend, MonthGrid, daysText, monthDone } from "./shared";

const HabitDetail = ({ navigation, route }) => {
  const { colors } = useTheme();
  const { habits } = useHabits();
  const today = useToday();
  const now = parseDay(today);
  const [offset, setOffset] = useState(0); // bu aydan kaç ay geri (0 ya da eksi)
  const [form, setForm] = useState(undefined);
  const [dragging, setDragging] = useState(false); // takvimde sürüklerken kaydırma durur
  const h = habits ? habitStore.find(route.params?.id) : null;
  useEffect(() => { habitStore.load(); }, []);

  const bar = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8 }}>
      <IconBtn icon="arrow-left" label={t("Geri")} onPress={() => navigation.goBack()} />
      <T w="displayMedium" s={18} style={{ flex: 1 }} numberOfLines={1}>{t("Alışkanlıklar")}</T>
      {h ? <IconBtn icon="pencil-outline" label={t("Düzenle: {title}", { title: h.title })} onPress={() => setForm(h)} /> : null}
    </View>
  );
  if (!h) {
    return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>{bar}<View style={{ padding: 16 }}>{habits ? <Empty art="🥀" title={t("Alışkanlık bulunamadı.")}><Btn label={t("Geri")} onPress={() => navigation.goBack()} /></Empty> : null}</View></SafeAreaView>;
  }
  const s = habitStats(h, today);
  const month = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const y = month.getFullYear();
  const m = month.getMonth();

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      {bar}
      <ScrollView scrollEnabled={!dragging} contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 16, paddingBottom: 40 }}>
        <View style={{ borderRadius: 26, padding: 18, gap: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: alpha(h.color, 0.3), overflow: "hidden" }}>
          <View pointerEvents="none" style={{ position: "absolute", inset: 0, backgroundColor: alpha(h.color, 0.07) }} />
          <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
            <EmojiBox routine={h} size={60} />
            <View style={{ flex: 1, gap: 8 }}>
              <T w="displaySemibold" s={22}>{h.title}</T>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <Tag icon="calendar-week" label={daysText(h.days)} /><Tag icon="check-all" label={t("Toplam {days}", { days: t("{n} gün", { n: s.total }) })} />
                {h.routine ? <Tag icon="link-variant" bg={alpha(h.color, 0.14)} color={colors.text} label={t("{emoji} {title} rutininden otomatik", h.routine)} /> : null}
              </View>
            </View>
          </View>
          {h.note ? <T c="text2" style={{ lineHeight: 21 }}>{h.note}</T> : null}
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          <Stat icon="fire" color={colors.flame} value={t("{n} gün", { n: s.current })} label={t("Güncel seri")} />
          <Stat icon="trophy-outline" color={h.color} value={t("{n} gün", { n: s.best })} label={t("En uzun seri")} />
          <Stat icon="calendar-week" color={h.color} value={`${s.weekDone}/${s.plannedWeek}`} label={t("Bu hafta")} />
          <Stat icon="chart-pie" color={h.color} value={`%${s.monthPct}`} label={t("Bu ay tamamlama")} />
        </View>

        <Card>
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <IconBtn icon="chevron-left" label={t("Önceki ay")} onPress={() => setOffset(offset - 1)} />
              <View style={{ flex: 1, alignItems: "center" }}><T w="semibold" s={16}>{`${t(MONTHS_LONG[m])} ${y}`}</T><T s={12.5} c="text2">{t("{n} gün yapıldı", { n: monthDone(h, y, m) })}</T></View>
              <View style={{ opacity: offset ? 1 : 0.35 }} pointerEvents={offset ? "auto" : "none"}><IconBtn icon="chevron-right" label={t("Sonraki ay")} onPress={() => setOffset(Math.min(0, offset + 1))} /></View>
            </View>
            {offset ? <Pressable onPress={() => setOffset(0)} accessibilityRole="button" style={{ alignSelf: "center", padding: 4 }}><T w="medium" s={13} color={colors.primary}>{t("Bu aya dön")}</T></Pressable> : null}
            <MonthGrid h={h} year={y} month={m} now={today} onDrag={setDragging} />
            <T s={12.5} c="text3" style={{ textAlign: "center" }}>{t("Ardışık günler için bir güne basılı tut ve sürükle.")}</T>
            <Legend h={h} />
            <Btn kind="soft" label={t("Tüm ayları gör")} onPress={() => navigation.navigate("HabitYear", { id: route.params?.id, year: y })} />
          </View>
        </Card>

        <Card title={t("Seri rozetleri")} icon="medal-outline"><Badges src={s.badge} title={false} /></Card>
      </ScrollView>
      <HabitForm habit={form} onClose={() => setForm(undefined)} onDeleted={() => navigation.goBack()} />
    </SafeAreaView>
  );
};

export default HabitDetail;

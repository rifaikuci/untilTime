import React, { useCallback, useEffect, useState } from "react";
import { AppState, FlatList, Pressable, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Btn, Chip, Icon, T, TopBar } from "../../components/ui";
import { Empty, alpha, badgeIcon } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { MONTHS_LONG, WEEKDAYS_TINY, addDays, parseDay } from "../../util/format";
import { habitStats, habitStore, isDone, isPlanned, plannedToday, useHabits } from "../../util/habitStore";
import { routineStore } from "../../util/routineStore";
import { useToday } from "../../util/useToday";
import { t } from "../../util/i18n";
import { EmojiBox } from "../routines/shared";
import HabitForm from "./Form";
import Motivation from "./Motivation";
import { AutoMark, PRESETS, dayState, longDate } from "./shared";

const Row = React.memo(({ h, today, onOpen }) => {
  const { colors, isDark } = useTheme();
  const s = habitStats(h, today);
  const done = isDone(h, today);
  const auto = h.auto.includes(today);
  return (
    <View style={{ borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: done ? alpha(h.color, 0.45) : colors.border, overflow: "hidden" }}>
      <View style={{ position: "absolute", top: 0, bottom: 0, start: 0, width: 5, backgroundColor: h.color }} />
      <View style={{ padding: 16, gap: 13 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Pressable onPress={() => onOpen(h.id)} accessibilityRole="button" accessibilityLabel={t("{title}: takvim ve istatistikleri göster", { title: h.title })} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12 }}>
            <EmojiBox routine={h} size={44} />
            <View style={{ flex: 1, gap: 4 }}>
              <T w="medium" s={15.5} c={done ? "text2" : "text"} numberOfLines={2}>{h.title}</T>
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}><Icon name="fire" size={14} color={colors.flame} /><T w="semibold" s={12.5}>{t("{n} gün", { n: s.current })} {badgeIcon(s.badge)}</T></View>
                <T s={12.5} c="text2">{t("Bu hafta {done}/{planned}", { done: s.weekDone, planned: s.plannedWeek })}</T>
                {isPlanned(h, today) ? null : <T s={12.5} c="text3">{t("bugün planlı değil")}</T>}
                {h.routine ? <View accessible accessibilityLabel={t("Rutine bağlı: {title}", { title: h.routine.title })} style={{ flexDirection: "row", alignItems: "center", gap: 2 }}><Icon name="link-variant" size={13} color={h.color} /><T s={12.5}>{h.routine.emoji}</T></View> : null}
                {typeof h.id === "string" ? <T s={12} c="text3">{t("Eşitlenmeyi bekliyor")}</T> : null}
              </View>
            </View>
          </Pressable>
          <Pressable onPress={() => habitStore.toggle(h.id, today)} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={`${h.title}: ${t(auto ? "bugün rutinden otomatik yapıldı" : done ? "bugün yapıldı, işareti kaldır" : "bugün yapıldı olarak işaretle")}`}
            style={({ pressed }) => ({ width: 54, height: 54, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: done ? h.color : alpha(h.color, isDark ? 0.14 : 0.08), borderWidth: 2, borderColor: done ? h.color : alpha(h.color, 0.35), transform: [{ scale: pressed ? 0.93 : 1 }] })}>
            <Icon name="check-bold" size={25} color={done ? "#fff" : alpha(h.color, 0.45)} />
            {auto ? <AutoMark color={h.color} size={18} style={{ right: -2, bottom: -2 }} /> : null}
          </Pressable>
        </View>
        <View style={{ flexDirection: "row", gap: 4, direction: "ltr" }}>
          {[6, 5, 4, 3, 2, 1, 0].map((n) => {
            const iso = addDays(today, -n);
            const d = parseDay(iso);
            const on = isDone(h, iso);
            const off = !isPlanned(h, iso);
            return (
              <Pressable key={iso} onPress={() => habitStore.toggle(h.id, iso)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${longDate(iso)}: ${dayState(h, iso, today)}`} style={{ flex: 1, alignItems: "center", gap: 4 }}>
                <T w={n ? "regular" : "semibold"} s={10.5} color={n ? colors.text3 : h.color}>{t(WEEKDAYS_TINY[d.getDay()])}</T>
                <View style={{ width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center", borderWidth: 1, borderStyle: off && !on ? "dashed" : "solid", borderColor: on ? h.color : colors.border, backgroundColor: on ? h.color : off ? "transparent" : colors.surface2 }}>
                  {on ? <Icon name="check-bold" size={15} color="#fff" /> : <T w="medium" s={12.5} c={off ? "text3" : "text2"}>{d.getDate()}</T>}
                  {h.auto.includes(iso) ? <AutoMark color={h.color} style={{ right: -4, bottom: -4 }} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
});

const Habits = ({ navigation }) => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { habits, error } = useHabits();
  const today = useToday();
  const [form, setForm] = useState(undefined);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(() => Promise.all([habitStore.load(), routineStore.load()]), []);
  useFocusEffect(useCallback(() => { load(); }, [load, user?.id]));
  // Rutin ya da pomodoro başka yerde çalışılmış olabilir (otomatik işaretler).
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") load(); });
    return () => sub.remove();
  }, [load]);
  const openDetail = useCallback((id) => navigation.navigate("HabitDetail", { id }), [navigation]);

  const list = habits || [];
  const planned = plannedToday(list, today);
  const done = planned.filter((h) => isDone(h, today)).length;
  const d = parseDay(today);
  const summary = !list.length ? t("Küçük adımlar, her gün. Yaptıkça işaretle, takvimin boyansın.")
    : !planned.length ? t("Bugün planlı alışkanlık yok. Yine de yaptıklarını işaretleyebilirsin.")
      : done === planned.length ? t("Bugünün tüm alışkanlıkları tamam! 🎉") : t("{n} alışkanlık seni bekliyor.", { n: planned.length - done });

  const header = (
    <View style={{ gap: 14, marginBottom: 2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T w="displaySemibold" s={26}>{`${t("Bugün")} · ${d.getDate()} ${t(MONTHS_LONG[d.getMonth()])}`}</T>
          <T c="text2" s={13.5}>{habits ? summary : ""}</T>
        </View>
        <Pressable onPress={() => setForm(null)} accessibilityRole="button" accessibilityLabel={t("Yeni Alışkanlık")} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 16, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 })}><Icon name="plus" size={26} color="#fff" /></Pressable>
      </View>
      {planned.length ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1, height: 10, borderRadius: 10, backgroundColor: colors.ringTrack, overflow: "hidden" }}><View style={{ height: 10, borderRadius: 10, width: `${Math.round((done / planned.length) * 100)}%`, backgroundColor: colors.success }} /></View>
          <T w="semibold" s={13} c="text2">{t("{done}/{total} tamamlandı", { done, total: planned.length })}</T>
        </View>
      ) : null}
      {list.length ? <Motivation key={user?.id || 0} stamp={`${today}|${done}|${list.length}`} /> : null}
    </View>
  );
  const empty = habits === null
    ? error ? <Empty art="📡" title={t("Alışkanlıklar yüklenemedi")} text={error}><Btn kind="soft" label={t("Tekrar dene")} onPress={load} /></Empty>
      : <View style={{ gap: 12 }}>{[0, 1, 2].map((i) => <View key={i} style={{ height: 136, borderRadius: 22, backgroundColor: colors.surface2 }} />)}</View>
    : (
      <Empty art="🌱" title={t("İlk alışkanlığını ekle")} text={t("Her gün yapmak istediğin bir şey seç. Yaptıkça işaretle, takvimin boyansın, serin büyüsün.")}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>{PRESETS.map((p) => <Chip key={p.title} small onPress={() => setForm({ ...p, title: t(p.title) })}>{`${p.emoji} ${t(p.title)}`}</Chip>)}</View>
      </Empty>
    );

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar />
      <FlatList data={list} keyExtractor={(h) => String(h.ref || h.id)} ListHeaderComponent={header} ListEmptyComponent={empty} contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 12, paddingBottom: 32 }}
        renderItem={({ item }) => <Row h={item} today={today} onOpen={openDetail} />}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />} />
      <HabitForm habit={form} onClose={() => setForm(undefined)} />
    </SafeAreaView>
  );
};

export default Habits;

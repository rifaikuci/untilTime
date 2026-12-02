import React, { useCallback, useMemo, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Btn, Card, Icon, T } from "../../components/ui";
import PageHead from "../../components/ui/PageHead";
import { BarChart, COUNT, ChartTable } from "../../components/ui/charts";
import { Empty, Segmented, Stat } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { post } from "../../util/api";
import { TIERS, bestOf, celebrate } from "../../util/badges";
import { duration } from "../../util/format";
import { fetchPomodoroStats } from "../../util/pomodoroCore";
import { routineStore, useRoutines } from "../../util/routineStore";
import { getOwner } from "../../util/session";
import { VIEWS, compute } from "../../util/stats";
import { useToday } from "../../util/useToday";
import { t } from "../../util/i18n";
import { goTo } from "../../util/navTabs";
import { EmojiBox, colorOf } from "../routines/shared";

const RANGES = [["7", "7 gün"], ["30", "30 gün"], ["90", "3 ay"], ["365", "12 ay"]];

// Geldiği hesapla birlikte tutulur: hesap değişince eski veri görünmez.
const useStats = () => {
  const { user } = useAuth();
  const [state, setState] = useState({ owner: null, history: null, pomo: null, error: null });
  const seq = useRef(0);
  const load = useCallback(async () => {
    const mine = ++seq.current;
    const owner = getOwner();
    const key = `@untiltime/stats_${owner}`;
    let cached = null;
    try { cached = JSON.parse((await AsyncStorage.getItem(key)) || "null"); } catch (e) { console.warn("İstatistik önbelleği okunamadı:", e); }
    if (mine !== seq.current || owner !== getOwner()) return;
    setState((s) => (s.owner === owner ? s : { owner, history: cached?.history || null, pomo: cached?.pomo || null, error: null }));
    try {
      const [res, pomo] = await Promise.all([post("getStatsHistory", { months: 12 }), fetchPomodoroStats()]);
      if (mine !== seq.current || owner !== getOwner()) return;
      if (!res?.success || !res.data) throw new Error(res?.message || t("İstatistikler alınamadı."));
      const next = { owner, history: res.data, pomo: pomo || cached?.pomo || null, error: null };
      setState(next);
      if (pomo) celebrate("pomo", pomo, t("Pomodoro"));
      AsyncStorage.setItem(key, JSON.stringify({ history: next.history, pomo: next.pomo })).catch(() => {});
    } catch (error) {
      if (mine === seq.current) setState((s) => ({ ...s, error: error.message }));
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); routineStore.load(); }, [load, user?.id]));
  return [state, load];
};

const Head = ({ label, value }) => <T s={13} c="text2" style={{ marginTop: -8 }}>{label} <T w="semibold" s={13}>{value}</T></T>;

const BoardRow = ({ emoji, color, title, src, onPress }) => {
  const { colors } = useTheme();
  const best = bestOf(src);
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.surface3 : colors.surface2 })}>
      <EmojiBox routine={{ emoji, color }} size={40} />
      <View style={{ flex: 1, gap: 2 }}>
        <T w="semibold" numberOfLines={1}>{title}</T>
        <T s={12} c="text2" numberOfLines={1}>🔥 {t("{n} gün seri", { n: Number(src?.streakDays) || 0 })} · {t("en uzun {days}", { days: t("{n} gün", { n: best }) })}</T>
      </View>
      <View accessible accessibilityLabel={t("{n}/{total} rozet", { n: TIERS.filter(([d]) => best >= d).length, total: TIERS.length })} style={{ flexDirection: "row", gap: 1 }}>{TIERS.map(([d, , icon]) => <T key={d} s={17} style={{ opacity: best >= d ? 1 : 0.2 }}>{icon}</T>)}</View>
    </Pressable>
  );
};

const Stats = ({ navigation }) => {
  const { colors } = useTheme();
  const { routines } = useRoutines();
  const today = useToday();
  const [{ history, pomo, error }, load] = useStats();
  const [range, setRange] = useState("7");
  const [refreshing, setRefreshing] = useState(false);
  const view = Number(range);
  const v = VIEWS[view];
  const s = useMemo(() => (history ? compute(history, view, today) : null), [history, view, today]);
  const openRoutine = (id) => navigation.navigate("RoutineDetail", { id });
  const none = history && !history.routines?.length && !history.days?.length;
  const board = [...(routines || [])].filter((r) => !r.local).sort((a, b) => bestOf(b) - bestOf(a));
  const badgeCount = [pomo, ...board].filter(Boolean).reduce((n, x) => n + TIERS.filter(([d]) => bestOf(x) >= d).length, 0);

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <PageHead title={t("İstatistikler")} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={async () => { setRefreshing(true); await Promise.all([load(), routineStore.load()]); setRefreshing(false); }} />}>
        <View>
          <T w="displaySemibold" s={26}>{t("Zamanın nereye gitti?")}</T>
          <T c="text2" s={13.5}>{!s || none ? t("Rutinlerine ayırdığın süre günlere, saatlere ve rutinlere göre.") : s.total ? t("{range} {n} gün çalıştın, toplam {time}.", { range: t(v.label), n: s.activeDays, time: duration(s.total) }) : t("{range} kayıt yok. Bir rutinin kronometresini başlat!", { range: t(v.label) })}</T>
        </View>
        {error && history ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Icon name="wifi-off" size={17} color={colors.text3} /><T s={13} c="text2" style={{ flex: 1 }}>{error}</T></View> : null}
        {!history ? (error ? <Empty art="📡" title={t("İstatistikler yüklenemedi.")} text={error}><Btn kind="soft" label={t("Tekrar dene")} onPress={load} /></Empty> : <View style={{ gap: 14 }}>{[90, 260, 200].map((h) => <View key={h} style={{ height: h, borderRadius: 24, backgroundColor: colors.surface2 }} />)}</View>)
          : none ? <Empty art="📊" title={t("Henüz istatistik yok")} text={t("Bir rutin oluşturup kronometreyi başlattığında burada görünecek.")}><Btn label={t("Rutinlere git")} onPress={() => goTo(navigation, "Routines")} /></Empty> : (
            <>
              <Segmented value={range} onChange={setRange} items={RANGES.map(([k, l]) => [k, t(l)])} />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                <Stat icon="history" color={colors.primary} value={duration(s.total)} label={t("Toplam süre")} />
                <Stat icon="speedometer" color={colors.primary} value={duration(s.activeDays ? s.total / s.activeDays : 0)} label={t("Aktif gün ortalaması")} />
                <Stat icon="calendar-check-outline" color={colors.primary} value={`${s.activeDays}/${s.dayCount}`} label={t("Aktif gün")} />
                <Stat icon="fire" color={colors.flame} value={t("{n} gün", { n: s.bestStreak })} label={t("En uzun seri")} />
              </View>
              <Card title={t(v.title)} icon="chart-bar">
                <Head label={t(v.best)} value={s.best.seconds ? `${s.best.tip} · ${duration(s.best.seconds)}` : "–"} />
                <BarChart key={`d${range}`} data={s.chart} color={colors.primary} label={t("{title}, {range} toplam {total}", { title: t(v.title), range: t(v.label), total: duration(s.total) })} />
                <ChartTable key={`dt${range}`} data={s.chart} />
              </Card>
              <Card title={t("Rutin dağılımı")} icon="chart-pie" right={s.perRoutine.length ? <T s={13} c="text2">{t("{n} rutin", { n: s.perRoutine.length })}</T> : null}>
                {s.perRoutine.length ? s.perRoutine.map((r) => (
                  <Pressable key={r.id} onPress={() => openRoutine(r.id)} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 9, opacity: pressed ? 0.7 : 1 })}>
                    <EmojiBox routine={r} size={38} />
                    <View style={{ flex: 1, gap: 6 }}>
                      <View style={{ flexDirection: "row", gap: 8 }}><T w="semibold" numberOfLines={1} style={{ flex: 1 }}>{r.title}</T><T s={13} c="text2">{`${duration(r.total)} · %${Math.round((r.total / s.total) * 100)}`}</T></View>
                      <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surface3, overflow: "hidden" }}><View style={{ height: 8, borderRadius: 4, width: `${Math.max(2, (r.total / s.perRoutine[0].total) * 100)}%`, backgroundColor: colorOf(r) }} /></View>
                    </View>
                  </Pressable>
                )) : <T c="text2" style={{ textAlign: "center", paddingVertical: 16 }}>⏳ {t("Bu aralıkta kayıt yok.")}</T>}
              </Card>
              <Card title={t(v.pomoTitle)} icon="timer-outline">
                <Head label={t(v.pomoBest)} value={s.pomoBest.pomo ? `${s.pomoBest.tip} · ${COUNT.text(s.pomoBest.pomo)}` : "–"} />
                <BarChart key={`p${range}`} data={s.chart} kind={COUNT} color={colors.primary} label={t("{title}, {range} toplam {total}", { title: t(v.pomoTitle), range: t(v.label), total: COUNT.text(s.pomodoros) })} />
                <ChartTable key={`pt${range}`} data={s.chart} kind={COUNT} />
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 8 }}>
                  <Stat icon="white-balance-sunny" color={colors.primary} value={pomo ? Number(pomo.todayCount) || 0 : "–"} label={t("Bugün")} />
                  <Stat icon="calendar-week" color={colors.primary} value={pomo ? Number(pomo.weekCount) || 0 : "–"} label={t("Son 7 gün")} />
                  <Stat icon="fire" color={colors.flame} value={pomo ? t("{n} gün", { n: Number(pomo.streakDays) || 0 }) : "–"} label={t("Seri")} />
                  <Stat icon="trophy-outline" color={colors.primary} value={pomo ? Number(pomo.allTimeCount) || 0 : "–"} label={t("Toplam")} />
                </View>
                <T s={13} c="text2" style={{ marginTop: 12, lineHeight: 19 }}>{t("{range} {n} pomodoro tamamladın.", { range: t(v.label), n: s.pomodoros })} {t("Tamamlanan odak turları. Rutine bağlı turların süresi yukarıdaki grafiklere de yansır.")}</T>
              </Card>
              <Card title={t("Rozet vitrini")} icon="medal-outline" right={<T s={13} c="text2">{t("{n} rozet", { n: badgeCount })}</T>}>
                <T s={13} c="text2" style={{ marginBottom: 12, lineHeight: 19 }}>{t("Rozetler en uzun seriye göre kazanılır: 🥉 3 gün · 🥈 7 gün · 🥇 30 gün · 💎 100 gün. Planlı günleri olan rutinlerde diğer günler seriyi bozmaz.")}</T>
                <View style={{ gap: 8 }}>
                  {pomo ? <BoardRow emoji="🍅" color="#FF6B6B" title={t("Pomodoro")} src={pomo} /> : null}
                  {board.map((r) => <BoardRow key={r.id} emoji={r.emoji || "⏱️"} color={colorOf(r)} title={r.title} src={r} onPress={() => openRoutine(r.id)} />)}
                </View>
              </Card>
              <Card title={t("Günün saatleri")} icon="clock-outline">
                <Head label={t("En çok çalıştığın saat")} value={s.peak.seconds ? s.peak.tip : "–"} />
                <BarChart key={`h${range}`} data={s.hourData} color={colors.primary} label={t("Saatlere göre çalışma süresi grafiği")} />
                <ChartTable key={`ht${range}`} data={s.hourData} />
              </Card>
            </>
          )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default Stats;

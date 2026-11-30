import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, RefreshControl, ScrollView, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import { Btn, Card, Icon, IconBtn, T } from "../../components/ui";
import { Badges, Empty, Segmented, Stat, Tag, alpha } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { post } from "../../util/api";
import { MONTHS, WEEKDAYS, clock, duration, goal, isTruthy, isoDay } from "../../util/format";
import { elapsed, routineStore, useRoutines } from "../../util/routineStore";
import { t } from "../../util/i18n";
import RoutineForm from "./Form";
import { EmojiBox, PlayBtn, PriorityTag, colorOf, useTick } from "./shared";

const RANGES = [["DAILY", "Bugün"], ["LAST_SEVEN_DAY", "7 gün"], ["LAST_THIRTY_DAY", "30 gün"]];
const GC = 2 * Math.PI * 50;

const buckets = (records, range) => {
  const byDate = Object.fromEntries(records.map((r) => [r.date, r]));
  const today = new Date();
  if (range === "DAILY") {
    const hours = Array.from({ length: 24 }, (_, h) => ({ label: h % 6 === 0 ? String(h).padStart(2, "0") : "", tip: `${String(h).padStart(2, "0")}:00`, seconds: 0, isToday: h === today.getHours() }));
    (byDate[isoDay(today)]?.items || []).forEach((it) => { const h = Number(String(it.startDate).slice(0, 2)); if (hours[h]) hours[h].seconds += Number(it.totalSeconds) || 0; });
    return hours;
  }
  const days = range === "LAST_SEVEN_DAY" ? 7 : 30;
  return Array.from({ length: days }, (_, k) => {
    const i = days - 1 - k;
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    return { label: days === 7 ? t(WEEKDAYS[d.getDay()]) : i % 5 === 0 ? String(d.getDate()) : "", tip: `${d.getDate()} ${t(MONTHS[d.getMonth()])} ${t(WEEKDAYS[d.getDay()])}`, seconds: Number(byDate[isoDay(d)]?.totalSeconds) || 0, isToday: i === 0 };
  });
};
const niceMax = (sec) => { const m = sec / 60; return ([5, 10, 15, 30, 60, 90, 120, 180, 240, 360, 480, 720, 1440].find((s) => s >= m) || Math.ceil(m / 60) * 60) * 60; };
const axis = (sec) => { const m = Math.round(sec / 60); return m >= 60 ? t("{n}s", { n: +(m / 60).toFixed(1) }) : t("{n}d", { n: m }); };

const Chart = ({ data, color, total }) => {
  const { colors } = useTheme();
  const [pick, setPick] = useState(null);
  const max = niceMax(Math.max(60, ...data.map((d) => d.seconds)));
  const sel = pick !== null ? data[pick] : null;
  return (
    <View accessible accessibilityLabel={t("Çalışma süresi grafiği, toplam {time}", { time: duration(total) })}>
      <T s={12.5} c="text2" style={{ minHeight: 20 }}>{sel ? `${sel.tip} · ${duration(sel.seconds)}` : " "}</T>
      <View style={{ height: 190, direction: "ltr" }}>
        {[0, 0.5, 1].map((f) => <View key={f} style={{ position: "absolute", left: 0, right: 0, bottom: 24 + f * 156, borderTopWidth: 1, borderTopColor: colors.border }}><T s={10} c="text3" style={{ position: "absolute", left: 0, top: -14 }}>{axis(max * f)}</T></View>)}
        <View style={{ position: "absolute", left: 28, right: 0, top: 0, bottom: 0, flexDirection: "row", alignItems: "flex-end", gap: data.length > 10 ? 2 : 8 }}>
          {data.map((d, i) => (
            <Pressable key={i} onPress={() => setPick(i === pick ? null : i)} style={{ flex: 1, height: "100%", justifyContent: "flex-end" }}>
              <View style={{ height: d.seconds ? Math.max(3, (d.seconds / max) * 156) : 2, borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: !d.seconds ? colors.ringTrack : d.isToday || pick === i ? color : alpha(color, 0.5) }} />
              <View style={{ height: 24, alignItems: "center", justifyContent: "center" }}><View style={{ width: 34, alignItems: "center" }}><T s={10.5} c={d.isToday ? "text" : "text3"} numberOfLines={1}>{d.label}</T></View></View>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
};

const Goal = ({ r, todaySeconds, color }) => {
  const { colors } = useTheme();
  const done = todaySeconds + elapsed(r); // todaySeconds çalışan oturumu içermez
  const ratio = Math.min(1, done / (r.dailyGoalMinutes * 60));
  return (
    <Card title={t("Bugünkü hedef")} icon="bullseye">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
        <Svg width={104} height={104} viewBox="0 0 120 120"><Circle cx="60" cy="60" r="50" fill="none" stroke={colors.ringTrack} strokeWidth="12" /><Circle cx="60" cy="60" r="50" fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${GC}`} strokeDashoffset={GC * (1 - ratio)} transform="rotate(-90 60 60)" /></Svg>
        <View style={{ flex: 1 }}><T w="displayMedium" s={28}>%{Math.round(ratio * 100)}</T><T c="text2">{ratio >= 1 ? t("Hedef tamam! 🎉 {time}", { time: duration(done) }) : `${duration(done)} / ${goal(r.dailyGoalMinutes)}`}</T></View>
      </View>
    </Card>
  );
};

const RoutineDetail = ({ navigation, route }) => {
  const { colors } = useTheme();
  const { routines, pending } = useRoutines();
  const id = Number(route.params?.id);
  const r = (routines || []).find((x) => x.id === id);
  const [range, setRange] = useState("LAST_SEVEN_DAY");
  const [stats, setStats] = useState(null);
  const [times, setTimes] = useState({ records: [], total: 0 });
  const [today, setToday] = useState(0);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(undefined);
  const [refreshing, setRefreshing] = useState(false);
  const seq = useRef(0);
  useTick(!!r?.active);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const [s, day, list] = await Promise.all([post("getRoutineStats", { routineId: id }), post("getRoutineTimes", { routineId: id, timeType: "DAILY" }), post("getRoutineTimes", { routineId: id, timeType: range })]);
      if (mine !== seq.current) return;
      setStats(s?.data || {});
      setToday((day?.records || []).reduce((sum, d) => sum + d.items.filter((i) => !isTruthy(i.active)).reduce((x, i) => x + Number(i.totalSeconds || 0), 0), 0));
      setTimes({ records: list?.records || [], total: Number(list?.totalSeconds) || 0 });
      setError(null);
    } catch (e) { if (mine === seq.current) setError(e.message); }
  }, [id, range]);

  useEffect(() => { load(); }, [load, r?.active]);
  useEffect(() => {
    routineStore.load();
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") { routineStore.load(); load(); } });
    return () => sub.remove();
  }, [load]);

  const bar = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8 }}>
      <IconBtn icon="arrow-left" label={t("Rutinlere dön")} onPress={() => navigation.goBack()} />
      <T w="displayMedium" s={18} style={{ flex: 1 }} numberOfLines={1}>{t("Rutinler")}</T>
      {r ? <IconBtn icon="pencil-outline" label={t("Rutini düzenle")} onPress={async () => setForm(await routineStore.full(id))} /> : null}
    </View>
  );
  if (!r) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>{bar}
        <View style={{ padding: 16 }}>{routines ? <Empty art="🥀" title={t("Rutin bulunamadı")} text={t("Silinmiş ya da bu hesaba ait olmayabilir.")}><Btn label={t("Rutinlere dön")} onPress={() => navigation.goBack()} /></Empty> : null}</View>
      </SafeAreaView>
    );
  }
  const c = colorOf(r);
  const count = times.records.reduce((s, d) => s + d.items.length, 0);

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      {bar}
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={c} onRefresh={async () => { setRefreshing(true); await Promise.all([routineStore.load(), load()]); setRefreshing(false); }} />}>
        <View style={{ borderRadius: 28, padding: 20, gap: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: alpha(c, 0.3), overflow: "hidden" }}>
          <View pointerEvents="none" style={{ position: "absolute", inset: 0, backgroundColor: alpha(c, 0.07) }} />
          <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
            <EmojiBox routine={r} size={68} />
            <View style={{ flex: 1, gap: 8 }}>
              <T w="displaySemibold" s={24}>{r.title}</T>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <PriorityTag value={r.priority} suffix />
                {r.dailyGoalMinutes ? <Tag icon="bullseye" label={t("Günlük {goal}", { goal: goal(r.dailyGoalMinutes) })} /> : null}
                {r.createdAt ? <Tag icon="calendar-blank-outline" label={String(r.createdAt).slice(0, 10)} /> : null}
              </View>
            </View>
          </View>
          {r.note ? <T c="text2" style={{ lineHeight: 21 }}>{r.note}</T> : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>{r.active ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} /> : null}<T w="medium" s={12.5} c="text2">{r.active ? t("Çalışıyor") : t("Kronometre")}</T></View>
              <T w="displayMedium" s={34} style={{ fontVariant: ["tabular-nums"], writingDirection: "ltr" }}>{clock(elapsed(r))}</T>
            </View>
            <PlayBtn routine={r} busy={pending.includes(r.id)} size={62} />
          </View>
        </View>

        {error ? <Card><View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Icon name="wifi-off" size={20} color={colors.text3} /><T c="text2" style={{ flex: 1 }}>{error}</T><Btn kind="soft" label={t("Tekrar dene")} onPress={load} /></View></Card> : null}

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          <Stat icon="history" color={c} value={stats ? duration(stats.totalAllTimeSeconds) : "–"} label={t("Toplam süre")} />
          <Stat icon="fire" color={colors.flame} value={stats ? t("{n} gün", { n: Number(stats.streakDays) || 0 }) : "–"} label={t("Güncel seri")} sub={stats ? t("En uzun: {days}", { days: t("{n} gün", { n: Math.max(Number(stats.streakDays) || 0, Number(stats.bestStreakDays) || 0) }) }) : null} />
          <Stat icon="play-box-multiple-outline" color={c} value={stats ? Number(stats.sessionCount) || 0 : "–"} label={t("Oturum")} />
          <Stat icon="calendar-check-outline" color={c} value={stats ? `${Number(stats.last7DayCount) || 0}/7` : "–"} label={t("Son 7 günde aktif gün")} />
        </View>

        <Card title={t("Çalışma süresi")} icon="chart-bar" right={<T w="semibold" s={14}>{duration(times.total)}</T>}>
          <Segmented value={range} onChange={setRange} items={RANGES.map(([k, l]) => [k, t(l)])} />
          <View style={{ height: 12 }} />
          <Chart key={range} data={buckets(times.records, range)} color={c} total={times.total} />
        </Card>

        {r.dailyGoalMinutes ? <Goal r={r} todaySeconds={today} color={c} /> : null}
        <Card title={t("Seri rozetleri")} icon="medal-outline"><Badges src={stats} title={false} /></Card>

        <Card title={t("Oturumlar")} icon="format-list-bulleted" right={count ? <T s={13} c="text2">{t("{n} kayıt", { n: count })}</T> : null}>
          {!count ? <T c="text2" style={{ textAlign: "center", paddingVertical: 14 }}>⏳ {t("Bu aralıkta oturum yok. Kronometreyi başlat!")}</T> : times.records.slice(0, 14).map((day) => {
            const d = new Date(`${day.date}T00:00:00`);
            return (
              <View key={day.date} style={{ marginBottom: 12, gap: 6 }}>
                <View style={{ flexDirection: "row" }}><T w="semibold" s={13} c="text2" style={{ flex: 1 }}>{day.date === isoDay(new Date()) ? t("Bugün") : `${d.getDate()} ${t(MONTHS[d.getMonth()])} ${t(WEEKDAYS[d.getDay()])}`}</T><T w="semibold" s={13} c="text2">{duration(day.totalSeconds)}</T></View>
                {day.items.map((it, i) => {
                  const live = isTruthy(it.active);
                  return <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 11, borderRadius: 12, backgroundColor: live ? alpha(c, 0.12) : colors.surface2 }}><Icon name={live ? "broadcast" : "timer-outline"} size={17} color={c} /><T style={{ flex: 1 }}>{String(it.startDate).slice(0, 5)}{live ? ` · ${t("şu an")}` : ""}</T><T w="medium">{duration(it.totalSeconds)}</T></View>;
                })}
              </View>
            );
          })}
        </Card>
      </ScrollView>
      <RoutineForm routine={form} onClose={() => setForm(undefined)} onDeleted={() => navigation.goBack()} />
    </SafeAreaView>
  );
};

export default RoutineDetail;

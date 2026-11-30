import React, { useCallback, useEffect, useState } from "react";
import { AppState, DeviceEventEmitter, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Card, Icon, IconBtn, T, TopBar } from "../../components/ui";
import { Badges, Stat } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { fetchMainRoutines, fetchPomodoroStats } from "../../util/pomodoroCore";
import { pomodoroStore, usePomodoro } from "../../util/pomodoroStore";
import { toast } from "../../util/toast";
import { t } from "../../util/i18n";
import FocusCard, { usePhaseColor } from "./FocusCard";
import SettingsSheet from "./SettingsSheet";
import { zenStore } from "../zen/zenStore";

const Pomodoro = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { settings, completed, message } = usePomodoro();
  const phaseColor = usePhaseColor();
  const [routines, setRoutines] = useState([]);
  const [stats, setStats] = useState(null);
  const [sheet, setSheet] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [s, r] = await Promise.all([fetchPomodoroStats(), fetchMainRoutines(), pomodoroStore.refreshSettings()]);
    if (s) setStats(s);
    if (r) setRoutines(r);
  }, []);

  useEffect(() => { setStats(null); setRoutines([]); }, [user?.id]);
  useFocusEffect(useCallback(() => { load(); }, [load, user?.id]));
  useEffect(() => { if (completed) load(); }, [completed, load]);
  useEffect(() => { if (message) toast(message.text, "err", 5000); }, [message]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") load(); });
    const open = DeviceEventEmitter.addListener("openPomodoroSettings", () => setSheet(true));
    return () => { sub.remove(); open.remove(); };
  }, [load]);
  useEffect(() => { zenStore.setRoutines(routines); }, [routines]);

  const today = Number(stats?.todayCount) || 0;
  const current = Number(stats?.streakDays) || 0;
  const best = Math.max(current, Number(stats?.bestStreakDays) || 0);
  const m = (key) => t("{n} dakika", { n: settings[key] });

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar right={<IconBtn icon="tune-variant" label={t("Pomodoro ayarları")} onPress={() => setSheet(true)} />} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 16, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        <FocusCard routines={routines} onSettings={() => setSheet(true)} />

        <Card title={t("Odak istatistiklerin")} icon="chart-bar">
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            <Stat icon="white-balance-sunny" color={phaseColor} value={today} label={t("Bugün")} />
            <Stat icon="calendar-week" color={phaseColor} value={Number(stats?.weekCount) || 0} label={t("Son 7 gün")} />
            <Stat icon="fire" color={colors.flame} value={t("{n} gün", { n: current })} label={t("Günlük seri")} sub={t("En uzun: {days}", { days: t("{n} gün", { n: best }) })} />
            <Stat icon="trophy-outline" color={phaseColor} value={Number(stats?.allTimeCount) || 0} label={t("Tüm zamanlar")} />
          </View>
          <Badges src={stats} />
        </Card>

        <Card title={t("Bugünün pomodoroları")} icon="check-circle-outline">
          {today ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
              {Array.from({ length: Math.min(today, 12) }, (_, i) => <Icon key={i} name="check-circle" size={29} color={colors.primary} />)}
              {today > 12 ? <T w="medium" s={13} c="text2">+{today - 12}</T> : null}
            </View>
          ) : <T c="text2">{t("Henüz tamamlanan pomodoro yok. İlk turunu başlat!")}</T>}
        </Card>

        <Card title={t("Pomodoro nasıl çalışır?")} icon="lightbulb-outline">
          {[t("{work} tek bir işe odaklan.", { work: m("workMinutes") }), t("{short} kısa mola ver, ekrandan uzaklaş.", { short: m("shortBreakMinutes") }),
            t("Her {cycles} turda bir {long} uzun mola hak edersin.", { cycles: settings.sessionsBeforeLongBreak, long: m("longBreakMinutes") }),
            t("Rutine bağlarsan çalıştığın odak süresi rutinine eklenir.")].map((text, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 6 }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surface2, alignItems: "center", justifyContent: "center" }}><T w="semibold" s={12.5} color={colors.primary}>{i + 1}</T></View>
              <T c="text2" style={{ flex: 1, lineHeight: 20 }}>{text}</T>
            </View>
          ))}
        </Card>
      </ScrollView>
      <SettingsSheet visible={sheet} onClose={() => setSheet(false)} />
    </SafeAreaView>
  );
};

export default Pomodoro;

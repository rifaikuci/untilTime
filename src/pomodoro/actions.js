import { Alert } from "react-native";
import { PHASES } from "../../util/pomodoroCore";
import { ensurePomodoroNotificationPermission } from "../../util/pomodoroNotifications";
import { pomodoroStore } from "../../util/pomodoroStore";
import { t } from "../../util/i18n";

// Pomodoro kartı ile tam ekranın ortak düğme davranışları.
export const toggleMain = async () => {
  const { state } = pomodoroStore.getSnapshot();
  if (state && !state.waiting) { if (state.pausedAt) pomodoroStore.resume(); else pomodoroStore.pause(); return; }
  await ensurePomodoroNotificationPermission();
  pomodoroStore.start();
};

export const confirmStop = (routines) => {
  const { state } = pomodoroStore.getSnapshot();
  if (!state) return;
  const activeMs = state.waiting ? 0 : (state.pausedAt || Date.now()) - state.startedAt - (state.pausedMs || 0);
  if (state.phase !== PHASES.WORK || activeMs < 60000) { pomodoroStore.stop(); return; }
  const routine = state.routineId ? routines.find((r) => String(r.id) === String(state.routineId)) : null;
  Alert.alert(t("Odağı bitir?"), routine
    ? t("Bu tur pomodoro sayılmayacak; çalıştığın {time} “{routine}” rutinine eklenecek.", { time: t("{m} dk", { m: Math.floor(activeMs / 60000) }), routine: routine.title })
    : t("Bu tur tamamlanmadan durdurulacak ve pomodoro sayılmayacak."),
  [{ text: t("Vazgeç"), style: "cancel" }, { text: t("Bitir"), style: "destructive", onPress: () => pomodoroStore.stop() }]);
};

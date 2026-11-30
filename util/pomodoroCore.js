import createWebClient from "../webClient";
import { enqueueAction } from "./syncService";

const isNetworkError = (error) => !error?.response;

export const PHASES = {
  IDLE: "IDLE",
  WORK: "WORK",
  SHORT_BREAK: "SHORT_BREAK",
  LONG_BREAK: "LONG_BREAK",
};

export const DEFAULT_POMODORO_SETTINGS = {
  workMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
};

const DURATION_FIELD_BY_PHASE = {
  [PHASES.WORK]: "workMinutes",
  [PHASES.SHORT_BREAK]: "shortBreakMinutes",
  [PHASES.LONG_BREAK]: "longBreakMinutes",
};

export const minutesForPhase = (phase, settings) =>
  Number(settings?.[DURATION_FIELD_BY_PHASE[phase]] ?? DEFAULT_POMODORO_SETTINGS[DURATION_FIELD_BY_PHASE[phase]]);

// Bir faz bitince sıradaki fazın ne olacağına karar veren saf fonksiyon (network/side-effect yok,
// bu yüzden ayrı ve test edilebilir tutuldu). cycleIndex hiç sıfırlanmaz, sadece tamamlanan WORK
// sayısını temsil eder; uzun mola kararı bu sayının sessionsBeforeLongBreak'e bölünebilirliğine bakar.
export const getNextPhase = ({ currentPhase, cycleIndex, sessionsBeforeLongBreak }) => {
  const perCycle = Number(sessionsBeforeLongBreak) || DEFAULT_POMODORO_SETTINGS.sessionsBeforeLongBreak;

  if (currentPhase === PHASES.IDLE || currentPhase === PHASES.SHORT_BREAK || currentPhase === PHASES.LONG_BREAK) {
    const nextCycleIndex = currentPhase === PHASES.IDLE ? 1 : cycleIndex + 1;
    return { phase: PHASES.WORK, cycleIndex: nextCycleIndex };
  }

  // currentPhase === WORK
  const isLongBreakDue = cycleIndex % perCycle === 0;
  return { phase: isLongBreakDue ? PHASES.LONG_BREAK : PHASES.SHORT_BREAK, cycleIndex };
};

// computeElapsed'in (routineTimerCore benzerlerinin) geri sayım karşılığı: her zaman mutlak bir
// hedef zamana (endsAt) göre hesaplanır, arka planda geçen süreden etkilenmez/kaymaz.
export const computeRemainingSeconds = (endsAt) => {
  if (!endsAt) return 0;
  return Math.max(0, Math.round((endsAt - Date.now()) / 1000));
};

// Bir fazı başlatır: anında yerel state güncellensin diye endsAt hemen hesaplanır, ardından
// backend'e bildirilir. Ağ hatasında routineTimerCore/timerActions ile aynı şekilde kuyruğa alınır.
export const startPhaseCore = async ({ deviceId, routineId, sessionType, cycleIndex, settings }) => {
  const clientStartedAt = Date.now();
  const plannedMinutes = minutesForPhase(sessionType, settings);
  let endsAt = clientStartedAt + plannedMinutes * 60000;

  const payload = {
    deviceId,
    routineId: routineId ?? null,
    sessionType,
    cycleIndex,
    clientStartedAt,
  };

  let pomodoroSessionId = null;

  try {
    const webClient = await createWebClient();
    const response = await webClient.post("", { method: "startPomodoroSession", ...payload });
    if (response?.data?.success) {
      pomodoroSessionId = response.data.pomodoroSessionId ?? null;
      if (response.data.plannedSeconds) {
        endsAt = clientStartedAt + Number(response.data.plannedSeconds) * 1000;
      }
    }
  } catch (error) {
    if (isNetworkError(error)) {
      await enqueueAction("startPomodoroSession", payload);
    } else {
      console.error("startPomodoroSession hatası:", error);
    }
  }

  return { pomodoroSessionId, endsAt, clientStartedAt };
};

// Bir fazı bitirir (COMPLETED: normal geçiş, SKIPPED/CANCELLED: kullanıcı elle atladı/durdurdu).
// pomodoroSessionId offline başlatılmışsa henüz bilinmiyor olabilir; backend bu durumda cihazın
// en son açık fazını fallback olarak bulur (finishRoutineTimes'ın routineId fallback'iyle aynı fikir).
export const finishPhaseCore = async ({ deviceId, pomodoroSessionId, status = "COMPLETED" }) => {
  const clientEndedAt = Date.now();
  const payload = {
    deviceId,
    pomodoroSessionId: typeof pomodoroSessionId === "number" ? pomodoroSessionId : 0,
    status,
    clientEndedAt,
  };

  try {
    const webClient = await createWebClient();
    await webClient.post("", { method: "finishPomodoroSession", ...payload });
  } catch (error) {
    if (isNetworkError(error)) {
      await enqueueAction("finishPomodoroSession", payload);
    } else {
      console.error("finishPomodoroSession hatası:", error);
    }
  }
};

export const fetchPomodoroSettings = async (deviceId) => {
  try {
    const webClient = await createWebClient();
    const response = await webClient.post("", { method: "getPomodoroSettings", deviceId });
    if (response?.data?.success) {
      return {
        workMinutes: Number(response.data.workMinutes),
        shortBreakMinutes: Number(response.data.shortBreakMinutes),
        longBreakMinutes: Number(response.data.longBreakMinutes),
        sessionsBeforeLongBreak: Number(response.data.sessionsBeforeLongBreak),
      };
    }
  } catch (error) {
    console.warn("Pomodoro ayarları alınamadı (muhtemelen offline):", error?.message || error);
  }
  return null;
};

export const updatePomodoroSettingsCore = async (deviceId, settings) => {
  const payload = { deviceId, ...settings };
  try {
    const webClient = await createWebClient();
    const response = await webClient.post("", { method: "updatePomodoroSettings", ...payload });
    if (response?.data?.success) return { success: true, isOffline: false };
  } catch (error) {
    if (isNetworkError(error)) {
      await enqueueAction("updatePomodoroSettings", payload);
      return { success: true, isOffline: true };
    }
    console.error("updatePomodoroSettings hatası:", error);
  }
  return { success: false, isOffline: false };
};

export const fetchPomodoroStats = async (deviceId) => {
  try {
    const webClient = await createWebClient();
    const response = await webClient.post("", { method: "getPomodoroStats", deviceId });
    if (response?.data?.success) return response.data.data;
  } catch (error) {
    console.warn("Pomodoro istatistikleri alınamadı (muhtemelen offline):", error?.message || error);
  }
  return null;
};

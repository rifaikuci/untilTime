import { post, send } from "./api";

export const PHASES = { IDLE: "IDLE", WORK: "WORK", SHORT_BREAK: "SHORT_BREAK", LONG_BREAK: "LONG_BREAK" };
export const DEFAULT_POMODORO_SETTINGS = { workMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15, sessionsBeforeLongBreak: 4 };
const FIELD = { WORK: "workMinutes", SHORT_BREAK: "shortBreakMinutes", LONG_BREAK: "longBreakMinutes" };

export const minutesForPhase = (phase, settings) => Number(settings?.[FIELD[phase]] || DEFAULT_POMODORO_SETTINGS[FIELD[phase]]);

// cycleIndex hiç sıfırlanmaz; uzun mola kararı bu sayının sessionsBeforeLongBreak'e bölünmesine bakar.
export const getNextPhase = ({ currentPhase, cycleIndex, sessionsBeforeLongBreak }) => {
  const perCycle = Number(sessionsBeforeLongBreak) || DEFAULT_POMODORO_SETTINGS.sessionsBeforeLongBreak;
  if (currentPhase !== PHASES.WORK) return { phase: PHASES.WORK, cycleIndex: currentPhase === PHASES.IDLE ? 1 : cycleIndex + 1 };
  return { phase: cycleIndex % perCycle === 0 ? PHASES.LONG_BREAK : PHASES.SHORT_BREAK, cycleIndex };
};

// orphanStatus: sunucuda açık kalmış, bu cihazın bilmediği eski tur rutine süre işlemeden kapatılır.
export const startPhaseCore = async ({ routineId, sessionType, cycleIndex, settings, startAt, allowUnlink }) => {
  const clientStartedAt = startAt ?? Date.now();
  const payload = { routineId: routineId ?? null, sessionType, cycleIndex, clientStartedAt };
  let res = await send("startPomodoroSession", payload);
  if (res.code === "routineStopwatchRunning" && allowUnlink) {
    payload.routineId = null;
    res = await send("startPomodoroSession", payload);
  }
  if (res.code === "alreadyRunning") {
    await send("finishPomodoroSession", { pomodoroSessionId: res.pomodoroSessionId, status: "SKIPPED", clientEndedAt: Date.now() });
    res = await send("startPomodoroSession", payload);
  }
  if (!res.success) throw new Error(res.message);
  const seconds = Number(res.plannedSeconds) || minutesForPhase(sessionType, settings) * 60;
  return { pomodoroSessionId: res.pomodoroSessionId ?? null, routineId: payload.routineId, startedAt: clientStartedAt, endsAt: clientStartedAt + seconds * 1000 };
};

// Kimliği bilinmeyen (çevrimdışı başlatılmış) tur için 0 gönderilir: API cihazın açık son turunu kapatır.
export const finishPhaseCore = ({ pomodoroSessionId, status, endedAt }) =>
  send("finishPomodoroSession", { pomodoroSessionId: Number(pomodoroSessionId) || 0, status, clientEndedAt: endedAt })
    .catch((error) => { console.warn("finishPomodoroSession:", error.message); return null; });

export const fetchPomodoroSettings = async () => {
  try {
    const d = await post("getPomodoroSettings");
    if (d?.success) return Object.fromEntries(Object.keys(DEFAULT_POMODORO_SETTINGS).map((k) => [k, Number(d[k])]));
  } catch (error) { /* çevrimdışı: saklanan ayarlar kullanılır */ }
  return null;
};

export const savePomodoroSettings = (settings) => send("updatePomodoroSettings", settings);

export const fetchPomodoroStats = async () => {
  try {
    const d = await post("getPomodoroStats");
    if (d?.success) return d.data;
  } catch (error) { /* çevrimdışı */ }
  return null;
};

export const fetchMainRoutines = async () => {
  try {
    const d = await post("getRoutinesMainPage");
    if (Array.isArray(d)) return d;
  } catch (error) { /* çevrimdışı */ }
  return null;
};

import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_POMODORO_SETTINGS, PHASES, fetchPomodoroSettings, finishPhaseCore, getNextPhase, minutesForPhase, savePomodoroSettings, startPhaseCore } from "./pomodoroCore";
import { readPersistedPomodoroState, writePersistedPomodoroState } from "./pomodoroState";
import { hidePomodoroNotifications, refreshPomodoroCountdown, showPomodoroPhaseNotification } from "./pomodoroNotifications";
import { getOwner, initSession } from "./session";
import { t } from "./i18n";

// Pomodoro'nun tek durumu (web assets/js/pomodoro.js ile aynı kurallar). React dışında da çalışır: bildirim düğmeleri kullanır.
// state: { phase, cycleIndex, startedAt, endsAt, pomodoroSessionId, routineId, linkedRoutineId, settings, pausedAt, pausedMs, waiting, owner }
const PREFS_KEY = "@untiltime/pomodoro_prefs";
const SETTINGS_KEY = "@untiltime/pomodoro_settings";
const CHAIN_MAX_LATE_MS = 2 * 60 * 1000;

let state = null;
let settings = { ...DEFAULT_POMODORO_SETTINGS };
let prefs = { autoStartBreaks: true, autoStartWork: true, tick: false, tickSound: "clock", tickVolume: 0.7, keepAwake: false };
let busy = false;
let selectedRoutineId = null;
let completed = 0; // biten odak turu: ekran istatistikleri tazeler
let message = null;
let snapshot = null;
let timer = null;
let loading = null;
const listeners = new Set();

const emit = () => {
  snapshot = { state, settings, prefs, busy, selectedRoutineId, completed, message };
  listeners.forEach((fn) => fn());
};
const readJson = async (key) => { try { return JSON.parse((await AsyncStorage.getItem(key)) || "null"); } catch (e) { return null; } };
const isTicking = () => !!state && !state.waiting && !state.pausedAt;
export const remainingSeconds = (s) => (!s || s.waiting ? 0 : Math.max(0, Math.round((s.endsAt - (s.pausedAt || Date.now())) / 1000)));

const commit = async (next) => {
  state = next;
  emit();
  await writePersistedPomodoroState(next);
};

const syncNotification = async (first = false) => {
  if (!isTicking()) { await hidePomodoroNotifications(); return; }
  await showPomodoroPhaseNotification({
    phase: state.phase, endsAt: state.endsAt, isFirstPhase: first, pomodoroSessionId: state.pomodoroSessionId, cycleIndex: state.cycleIndex,
    routineId: state.routineId ?? state.linkedRoutineId, sessionsBeforeLongBreak: state.settings?.sessionsBeforeLongBreak,
  });
};

const say = (text) => { message = { text, at: Date.now() }; emit(); };

// Aynı anda tek işlem. Yoğunken gelen dokunuş yok sayılır.
const exclusive = async (fn) => {
  await load();
  if (busy) return;
  busy = true; emit();
  try { await fn(); } catch (error) { say(error.message || t("Bir hata oluştu, lütfen tekrar deneyin.")); } finally { busy = false; emit(); }
};

const beginPhase = async (phase, cycleIndex, linked, startAt, auto) => {
  const s = await startPhaseCore({ sessionType: phase, cycleIndex, routineId: phase === PHASES.WORK ? linked : null, settings, startAt, allowUnlink: auto });
  await commit({ ...s, phase, cycleIndex, linkedRoutineId: linked ?? null, settings: { ...settings }, pausedAt: null, pausedMs: 0, waiting: false, owner: getOwner() });
  await syncNotification(true);
};

const finishCurrent = (status) => {
  // Duraklatılan süre odak süresine sayılmaz: bitiş, duraklama toplamı kadar geri çekilir.
  const end = Math.min(state.pausedAt || Date.now(), state.endsAt);
  return finishPhaseCore({ pomodoroSessionId: state.pomodoroSessionId, status, endedAt: end - (state.pausedMs || 0) });
};

const advance = (status) => exclusive(async () => {
  if (!state || state.waiting) return;
  if (status === "COMPLETED" && remainingSeconds(state) > 0) return;
  const late = Date.now() - state.endsAt;
  const chainFrom = status === "COMPLETED" && late >= 0 && late < CHAIN_MAX_LATE_MS ? state.endsAt : undefined;
  const wasWork = state.phase === PHASES.WORK;
  const next = getNextPhase({ currentPhase: state.phase, cycleIndex: state.cycleIndex, sessionsBeforeLongBreak: (state.settings || settings).sessionsBeforeLongBreak });
  const linked = state.routineId ?? state.linkedRoutineId ?? null;
  await finishCurrent(status);
  // Önce biten faz kapanır; sıradaki başlatılamazsa beklemede kalır (bitmiş durumda kalıp sürekli denenmez).
  await commit({ phase: next.phase, cycleIndex: next.cycleIndex, waiting: true, routineId: null, linkedRoutineId: linked, settings: { ...settings }, owner: getOwner() });
  if (wasWork && status === "COMPLETED") completed += 1;
  if (next.phase === PHASES.WORK ? prefs.autoStartWork : prefs.autoStartBreaks) await beginPhase(next.phase, next.cycleIndex, linked, chainFrom, true);
  else await syncNotification();
});

const check = () => {
  if (isTicking() && !busy && remainingSeconds(state) === 0) advance("COMPLETED");
  else if (isTicking() && remainingSeconds(state) % 10 === 0) refreshPomodoroCountdown(state);
};

const load = () => {
  loading = loading || (async () => {
    await initSession();
    prefs = { ...prefs, ...((await readJson(PREFS_KEY)) || {}) };
    settings = { ...settings, ...((await readJson(SETTINGS_KEY)) || {}) };
    const saved = await readPersistedPomodoroState();
    state = saved?.phase && saved.owner === getOwner() ? saved : null;
    selectedRoutineId = state?.routineId ?? state?.linkedRoutineId ?? null;
    timer = timer || setInterval(check, 1000);
    AppState.addEventListener("change", (s) => { if (s === "active") check(); });
    emit();
  })();
  return loading;
};

export const pomodoroStore = {
  load,
  getSnapshot: () => snapshot,
  subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  selectRoutine: (id) => { selectedRoutineId = id; emit(); },
  start: () => exclusive(async () => {
    if (state && !state.waiting) return;
    if (state) await beginPhase(state.phase, state.cycleIndex, state.linkedRoutineId, undefined, true);
    else await beginPhase(PHASES.WORK, 1, selectedRoutineId, undefined, false);
  }),
  pause: () => exclusive(async () => {
    if (!isTicking()) return;
    await commit({ ...state, pausedAt: Date.now() });
    await syncNotification();
  }),
  resume: () => exclusive(async () => {
    if (!state?.pausedAt) return;
    const pausedFor = Date.now() - state.pausedAt;
    await commit({ ...state, pausedAt: null, pausedMs: (state.pausedMs || 0) + pausedFor, endsAt: state.endsAt + pausedFor });
    await syncNotification(true);
  }),
  skip: async () => {
    await load();
    if (!state) return;
    if (!state.waiting) { await advance("SKIPPED"); return; }
    const next = getNextPhase({ currentPhase: state.phase, cycleIndex: state.cycleIndex, sessionsBeforeLongBreak: (state.settings || settings).sessionsBeforeLongBreak });
    await commit({ ...state, ...next });
  },
  stop: () => exclusive(async () => {
    if (!state) return;
    selectedRoutineId = state.routineId ?? state.linkedRoutineId ?? null;
    if (!state.waiting) await finishCurrent("CANCELLED");
    await commit(null);
    await syncNotification();
  }),
  // Kilit ekranındaki düğme sunucuyu kendisi güncelledi; durum ona uydurulur.
  applyNative: async (payload) => {
    await load();
    if (payload?.action === "stop") { await commit(null); await syncNotification(); return; }
    if (payload?.action !== "skip" || !state) return;
    const endsAt = Number(payload.endsAtMs);
    await commit({
      ...state, phase: payload.phase, cycleIndex: payload.cycleIndex, pomodoroSessionId: payload.pomodoroSessionId, endsAt,
      startedAt: endsAt - minutesForPhase(payload.phase, settings) * 60000, pausedAt: null, pausedMs: 0, waiting: false,
      linkedRoutineId: state.routineId ?? state.linkedRoutineId ?? null, routineId: payload.routineId ? Number(payload.routineId) : null,
    });
    await syncNotification();
  },
  ownerChanged: async () => {
    await load();
    if (state && state.owner !== getOwner()) { await commit(null); await syncNotification(); }
    selectedRoutineId = null;
    emit();
  },
  refreshSettings: async () => {
    await load();
    const remote = await fetchPomodoroSettings();
    if (!remote) return;
    settings = remote;
    AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(remote)).catch(() => {});
    emit();
  },
  saveSettings: async (next) => {
    const res = await savePomodoroSettings(next);
    if (!res.success) throw new Error(res.message || t("Ayarlar kaydedilemedi."));
    settings = { ...next };
    AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)).catch(() => {});
    emit();
  },
  setPref: (key, value) => {
    prefs = { ...prefs, [key]: value };
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs)).catch(() => {});
    emit();
  },
};
emit();

export const usePomodoro = () => useSyncExternalStore(pomodoroStore.subscribe, pomodoroStore.getSnapshot);

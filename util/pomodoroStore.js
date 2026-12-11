import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_POMODORO_SETTINGS, PHASES, fetchPomodoroSettings, finishPhaseCore, getNextPhase, minutesForPhase, savePomodoroSettings, startPhaseCore } from "./pomodoroCore";
import { readPersistedPomodoroState, writePersistedPomodoroState } from "./pomodoroState";
import { hidePomodoroNotifications, refreshPomodoroCountdown, showPomodoroPhaseNotification } from "./pomodoroNotifications";
import { getOwner, initSession } from "./session";
import { post } from "./api";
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

// sync: false yalnızca başka cihazdan gelen durumu yazarken ve hesap değişince (sunucuya geri gönderilmez).
const commit = async (next, sync = true) => {
  state = next;
  emit();
  await writePersistedPomodoroState(next);
  if (sync && liveOn()) { live.dirty = true; pushLive(); }
};

// ── Cihazlar arası eşitleme (API: getPomodoroLive / setPomodoroLive; yalnızca girişli hesap; web pomodoro.js ile aynı kurallar) ──
// Hesabın tek bir canlı pomodorosu sunucuda durur. Uygulama her değişikliği yazar, öndeyken 5 sn'de bir okur;
// webde başlatılan/duraklatılan/bitirilen pomodoro telefonda da görünür (bildirim ve kilit ekranı dahil).
// Zamanlar gönderilirken sunucu saatine, alınırken telefonun saatine çevrilir. Aynı anda iki cihaz yazarsa
// sunucu sonrakini reddeder (conflict) ve güncel durum benimsenir.
const LIVE_KEY = "@untiltime/pomodoro_live";
const LIVE_POLL_MS = 5000;
// Faz başka cihazda başlatıldıysa bitişte önce o cihazın geçmesi beklenir (iki cihaz aynı anda yeni tur açmasın).
const LIVE_GRACE_MS = 6000;
const TIME_FIELDS = ["startedAt", "endsAt", "pausedAt"];
const live = { adopted: 0, version: 0, byMe: true, ackedSession: null, dirty: false, pushing: false, again: false, polling: false, offset: 0, lastDuePoll: 0 };
const liveOn = () => getOwner() !== "guest";
const shiftTimes = (s, delta) => {
  const o = { ...s };
  TIME_FIELDS.forEach((k) => { if (o[k]) o[k] = Math.round(o[k] + delta); });
  return o;
};
const noteClock = (res, sentAt) => {
  const now = Date.now();
  if (res?.serverNow && now - sentAt < 2000) live.offset = Number(res.serverNow) - (sentAt + now) / 2;
};
const setLive = (data) => {
  live.version = Number(data.version) || 0;
  live.byMe = !!data.byMe;
  AsyncStorage.setItem(LIVE_KEY, JSON.stringify({ v: live.version, owner: getOwner() })).catch(() => {});
};
const readLiveVersion = async () => {
  const saved = await readJson(LIVE_KEY);
  live.version = saved?.owner === getOwner() ? Number(saved.v) || 0 : 0;
  live.byMe = true;
  live.ackedSession = state?.pomodoroSessionId ?? null;
};

const pushLive = async () => {
  if (live.pushing) { live.again = true; return; }
  live.pushing = true;
  try {
    do {
      live.again = false;
      const sent = state;
      const forOwner = getOwner();
      const sentAt = Date.now();
      let res = null;
      try {
        const { owner, ...rest } = sent || {};
        res = await post("setPomodoroLive", { state: sent ? shiftTimes(rest, live.offset) : null, baseVersion: live.version });
      } catch (error) { return; } // bağlantı yok: bir sonraki yoklamada yeniden gönderilir
      if (forOwner !== getOwner()) return;
      noteClock(res, sentAt);
      if (res?.disabled) { live.dirty = false; return; }
      if (!res?.data) return;
      setLive(res.data);
      if (res.success) {
        if (!live.again) live.dirty = false;
        live.ackedSession = sent?.pomodoroSessionId ?? null;
      } else if (res.code === "conflict") {
        // Bu cihazda açılıp sunucuya hiç yazılamamış tur, öbür cihazın turuyla çakıştı: sayılmadan kapatılır.
        const mine = Number(sent?.pomodoroSessionId) || 0;
        if (mine && mine !== live.ackedSession && mine !== Number(res.data.state?.pomodoroSessionId)) {
          post("finishPomodoroSession", { pomodoroSessionId: mine, status: "SKIPPED", clientEndedAt: Date.now() }).catch(() => {});
        }
        await adoptRemote(res.data.state);
        return;
      }
    } while (live.again);
  } finally {
    live.pushing = false;
  }
};

// Başka cihazdan gelen durumu uygular.
const adoptRemote = async (remote) => {
  const before = state;
  const next = remote ? { ...shiftTimes(remote, -live.offset), owner: getOwner() } : null;
  live.ackedSession = next?.pomodoroSessionId ?? null;
  live.dirty = false;
  live.adopted += 1; // süren bir işlem (tur başlatma) bunu görünce kendi sonucunu yazmaz
  if (next) selectedRoutineId = next.routineId ?? next.linkedRoutineId ?? selectedRoutineId;
  // Odak turu başka cihazda bitti: ekran istatistikleri tazelensin.
  if (before?.phase === PHASES.WORK && !before.waiting && next?.pomodoroSessionId !== before.pomodoroSessionId) completed += 1;
  await commit(next, false);
  await syncNotification(!!next && next.pomodoroSessionId !== before?.pomodoroSessionId);
};

const pollLive = async () => {
  if (!liveOn() || live.polling || live.pushing || busy) return;
  if (live.dirty) { pushLive(); return; }
  live.polling = true;
  try {
    const forOwner = getOwner();
    const sentAt = Date.now();
    const res = await post("getPomodoroLive").catch(() => null);
    noteClock(res, sentAt);
    if (!res?.success || !res.data || forOwner !== getOwner()) return;
    // Yanıt beklenirken bu cihazda değişiklik olduysa sunucudaki eskidir.
    if (busy || live.dirty || live.pushing) return;
    if (Number(res.data.version) !== live.version) {
      // Sunucuda hiç kayıt yokken bu cihazda süren pomodoro (eşitleme öncesinden kalma) sunucuya yazılır.
      if (Number(res.data.version) === 0 && state) { live.version = 0; live.dirty = true; pushLive(); return; }
      setLive(res.data);
      await adoptRemote(res.data.state);
    } else {
      live.byMe = !!res.data.byMe;
    }
  } finally {
    live.polling = false;
  }
};

// Süresi biten faz ilerletilsin mi? Faz başka cihazdaysa önce kısa bir süre o cihaz beklenir.
const dueToAdvance = () => {
  if (!isTicking() || busy || remainingSeconds(state) > 0) return false;
  if (!liveOn() || live.byMe || Date.now() > state.endsAt + LIVE_GRACE_MS) return true;
  if (Date.now() - live.lastDuePoll > 1500) { live.lastDuePoll = Date.now(); pollLive(); }
  return false;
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

// Sunucudan dönülürken başka cihazın durumu benimsendiyse yeni açılan tur sayılmadan kapatılır (çift tur olmasın).
const superseded = (mark, s) => {
  if (mark === live.adopted) return false;
  if (s?.pomodoroSessionId) post("finishPomodoroSession", { pomodoroSessionId: s.pomodoroSessionId, status: "SKIPPED", clientEndedAt: Date.now() }).catch(() => {});
  return true;
};

const beginPhase = async (phase, cycleIndex, linked, startAt, auto) => {
  const mark = live.adopted;
  const s = await startPhaseCore({ sessionType: phase, cycleIndex, routineId: phase === PHASES.WORK ? linked : null, settings, startAt, allowUnlink: auto });
  if (superseded(mark, s)) return;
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
  const mark = live.adopted;
  await finishCurrent(status);
  if (mark !== live.adopted) return; // bu arada başka cihaz ilerletti
  // Önce biten faz kapanır; sıradaki başlatılamazsa beklemede kalır (bitmiş durumda kalıp sürekli denenmez).
  await commit({ phase: next.phase, cycleIndex: next.cycleIndex, waiting: true, routineId: null, linkedRoutineId: linked, settings: { ...settings }, owner: getOwner() });
  if (wasWork && status === "COMPLETED") completed += 1;
  if (mark !== live.adopted) return;
  if (next.phase === PHASES.WORK ? prefs.autoStartWork : prefs.autoStartBreaks) await beginPhase(next.phase, next.cycleIndex, linked, chainFrom, true);
  else await syncNotification();
});

const check = () => {
  if (dueToAdvance()) advance("COMPLETED");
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
    await readLiveVersion();
    timer = timer || setInterval(check, 1000);
    // Öndeyken başka cihazdaki değişiklikler yoklanır; öne gelince önce sunucuya bakılır, sonra süre kontrol edilir.
    setInterval(() => { if (AppState.currentState === "active") pollLive(); }, LIVE_POLL_MS);
    AppState.addEventListener("change", (s) => { if (s === "active") pollLive().finally(check); });
    emit();
    pollLive();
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
  // Hesap değişti (giriş/çıkış): eski hesabın durumu yeni hesabın sunucu kaydına yazılmaz; yenisinin durumu okunur.
  ownerChanged: async () => {
    await load();
    if (state && state.owner !== getOwner()) { await commit(null, false); await syncNotification(); }
    selectedRoutineId = null;
    live.dirty = false;
    // Hesap değişince eski sürüm numarası unutulur: aynı hesapla yeniden girişte sunucudaki tur (sürüm aynı kalmış
    // olsa da) ilk yoklamada benimsenir. Yoksa yerel durum silinmişken sürüm "güncel" sayılır ve ekran 25:00'da kalır.
    await AsyncStorage.removeItem(LIVE_KEY).catch(() => {});
    await readLiveVersion();
    emit();
    pollLive();
  },
  pollLive,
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

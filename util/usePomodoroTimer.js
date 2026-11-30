import { useCallback, useEffect, useRef, useState } from "react";
import { DeviceEventEmitter } from "react-native";
import {
  DEFAULT_POMODORO_SETTINGS,
  PHASES,
  computeRemainingSeconds,
  fetchPomodoroSettings,
  finishPhaseCore,
  getNextPhase,
  startPhaseCore,
} from "./pomodoroCore";
import {
  ensurePomodoroNotificationPermission,
  hidePomodoroNotifications,
  showPomodoroPhaseNotification,
  updatePomodoroCountdownDisplay,
} from "./pomodoroNotifications";
import {
  POMODORO_STATE_CHANGED_EVENT,
  readPersistedPomodoroState,
  writePersistedPomodoroState,
} from "./pomodoroState";

// Uygulama açılışında/foreground'a dönüşte çağrılır: kayıtlı bir pomodoro fazı varsa ve süresi
// (endsAt) uygulama kapalıyken/arka plandayken zaten dolmuşsa, o fazı bitirip sıradaki fazı(ları)
// başlatarak state'i "yakalar" - computeElapsed'in count-up timer'lar için yaptığı yeniden
// hizalamanın geri sayım karşılığı. Birden fazla faz atlanmış olabileceğinden (uygulama uzun süre
// kapalı kalmışsa) endsAt gelecekte olana kadar döngü devam eder.
export const reconcilePomodoroState = async (deviceId) => {
  let state = await readPersistedPomodoroState();
  if (!state || state.phase === PHASES.IDLE) return null;

  let guard = 0;
  while (state && computeRemainingSeconds(state.endsAt) === 0 && guard < 50) {
    guard += 1;
    await finishPhaseCore({ deviceId, pomodoroSessionId: state.pomodoroSessionId, status: "COMPLETED" });

    const { phase: nextPhase, cycleIndex: nextCycleIndex } = getNextPhase({
      currentPhase: state.phase,
      cycleIndex: state.cycleIndex,
      sessionsBeforeLongBreak: state.settings?.sessionsBeforeLongBreak,
    });

    const routineId = nextPhase === PHASES.WORK ? state.routineId : null;
    const { pomodoroSessionId, endsAt } = await startPhaseCore({
      deviceId,
      routineId,
      sessionType: nextPhase,
      cycleIndex: nextCycleIndex,
      settings: state.settings,
    });

    state = {
      ...state,
      phase: nextPhase,
      cycleIndex: nextCycleIndex,
      routineId,
      pomodoroSessionId,
      endsAt,
    };
    await writePersistedPomodoroState(state);
  }

  if (state) {
    await showPomodoroPhaseNotification({
      phase: state.phase,
      endsAt: state.endsAt,
      isFirstPhase: false,
      deviceId,
      pomodoroSessionId: state.pomodoroSessionId,
      cycleIndex: state.cycleIndex,
      routineId: state.routineId,
      sessionsBeforeLongBreak: state.settings?.sessionsBeforeLongBreak,
    });
  }

  return state;
};

// Pomodoro ekranının kullandığı state machine: rutinden bağımsız (routineId opsiyonel) çalışır,
// faz süresi dolunca otomatik bir sonraki faza geçer (WORK -> SHORT_BREAK/LONG_BREAK -> WORK ...).
export const usePomodoroTimer = (deviceId) => {
  const [phase, setPhase] = useState(PHASES.IDLE);
  const [cycleIndex, setCycleIndex] = useState(0);
  const [endsAt, setEndsAt] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [routineId, setRoutineId] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_POMODORO_SETTINGS);
  const pomodoroSessionIdRef = useRef(null);
  const advancingRef = useRef(false);

  // Sadece deviceId değiştiğinde değil, ekran her odaklandığında (ör. Pomodoro Ayarları'ndan
  // geri dönüldüğünde) da çağrılabilsin diye ayrı bir fonksiyon: Drawer ekranları genelde
  // unmount olmadığı için tek seferlik bir useEffect, ayarlar ekranında yapılan değişikliği
  // (backend'e kaydedilmiş olsa bile) hiç yakalamıyordu - başlangıç önizlemesi eski değerde
  // takılı kalıyor, asıl başlatma ise backend'in güncel plannedSeconds'ını kullandığı için
  // doğru süreden başlıyordu (tutarsızlığın sebebi buydu).
  const refreshSettings = useCallback(async () => {
    if (!deviceId) return;
    const remote = await fetchPomodoroSettings(deviceId);
    if (remote) setSettings(remote);
  }, [deviceId]);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  const applyState = useCallback((state) => {
    if (!state) {
      pomodoroSessionIdRef.current = null;
      setPhase(PHASES.IDLE);
      setCycleIndex(0);
      setEndsAt(null);
      setRoutineId(null);
      return;
    }
    setPhase(state.phase);
    setCycleIndex(state.cycleIndex);
    setEndsAt(state.endsAt);
    setRoutineId(state.routineId ?? null);
    pomodoroSessionIdRef.current = state.pomodoroSessionId;
    if (state.settings) setSettings(state.settings);
  }, []);

  // Ekran açıldığında (veya uygulama foreground'a döndüğünde) kaldığı yerden devam eder;
  // aradan geçen sürede fazlar zaten dolmuşsa reconcilePomodoroState onları otomatik kapatıp
  // güncel faza taşır.
  useEffect(() => {
    if (!deviceId) return;
    reconcilePomodoroState(deviceId).then((state) => {
      if (state) applyState(state);
    });
  }, [deviceId, applyState]);

  // Bildirimdeki "Atla"/"Durdur" aksiyonu (uygulama açıkken App.js'teki onForegroundEvent,
  // kapalıyken/arka plandayken index.js'teki onBackgroundEvent üzerinden) pomodoroNotifications.js
  // içinde component ağacının tamamen dışında ele alınıyor ve AsyncStorage'daki durumu doğrudan
  // günceliyor. Açık kalan bu ekran, aradaki değişikliği bu event ile yakalayıp senkronize olur -
  // Home'un TIMER_STOPPED_FROM_NOTIFICATION_EVENT'i dinlemesiyle aynı fikir.
  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(POMODORO_STATE_CHANGED_EVENT, async () => {
      const state = await readPersistedPomodoroState();
      applyState(state);
    });
    return () => subscription.remove();
  }, [applyState]);

  const advancePhase = useCallback(async () => {
    if (advancingRef.current) return;
    advancingRef.current = true;
    try {
      await finishPhaseCore({ deviceId, pomodoroSessionId: pomodoroSessionIdRef.current, status: "COMPLETED" });

      const { phase: nextPhase, cycleIndex: nextCycleIndex } = getNextPhase({
        currentPhase: phase,
        cycleIndex,
        sessionsBeforeLongBreak: settings.sessionsBeforeLongBreak,
      });
      const nextRoutineId = nextPhase === PHASES.WORK ? routineId : null;

      const { pomodoroSessionId, endsAt: nextEndsAt } = await startPhaseCore({
        deviceId,
        routineId: nextRoutineId,
        sessionType: nextPhase,
        cycleIndex: nextCycleIndex,
        settings,
      });

      pomodoroSessionIdRef.current = pomodoroSessionId;
      setPhase(nextPhase);
      setCycleIndex(nextCycleIndex);
      setEndsAt(nextEndsAt);
      setRoutineId(nextRoutineId);

      await writePersistedPomodoroState({
        phase: nextPhase,
        cycleIndex: nextCycleIndex,
        endsAt: nextEndsAt,
        pomodoroSessionId,
        routineId: nextRoutineId,
        settings,
      });
      await showPomodoroPhaseNotification({
        phase: nextPhase,
        endsAt: nextEndsAt,
        isFirstPhase: false,
        deviceId,
        pomodoroSessionId,
        cycleIndex: nextCycleIndex,
        routineId: nextRoutineId,
        sessionsBeforeLongBreak: settings.sessionsBeforeLongBreak,
      });
    } finally {
      advancingRef.current = false;
    }
  }, [deviceId, phase, cycleIndex, routineId, settings]);

  // Foreground'dayken her saniye ekrandaki geri sayımı günceller; süre dolunca otomatik faz
  // geçişini tetikler. Android bildirimindeki metin de burada, ama saniyede bir değil ~10
  // saniyede bir tazelenir (Android'in yerel "chronometer countdown" özelliği cihazlar arasında
  // tutarsız davrandığı için - bkz. pomodoroNotifications.js'teki formatRemaining yorumu -
  // kalan süreyi burada kendimiz hesaplayıp bildirimi periyodik olarak güncelliyoruz).
  useEffect(() => {
    if (phase === PHASES.IDLE || !endsAt) {
      setRemainingSeconds(0);
      return;
    }

    const tick = () => {
      const remaining = computeRemainingSeconds(endsAt);
      setRemainingSeconds(remaining);
      if (remaining === 0) {
        advancePhase();
        return;
      }
      if (remaining % 10 === 0) {
        updatePomodoroCountdownDisplay({ phase, endsAt });
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [phase, endsAt, advancePhase]);

  const start = useCallback(async (selectedRoutineId) => {
    await ensurePomodoroNotificationPermission();

    const { phase: firstPhase, cycleIndex: firstCycleIndex } = getNextPhase({
      currentPhase: PHASES.IDLE,
      cycleIndex: 0,
      sessionsBeforeLongBreak: settings.sessionsBeforeLongBreak,
    });

    const { pomodoroSessionId, endsAt: firstEndsAt } = await startPhaseCore({
      deviceId,
      routineId: selectedRoutineId ?? null,
      sessionType: firstPhase,
      cycleIndex: firstCycleIndex,
      settings,
    });

    pomodoroSessionIdRef.current = pomodoroSessionId;
    setPhase(firstPhase);
    setCycleIndex(firstCycleIndex);
    setEndsAt(firstEndsAt);
    setRoutineId(selectedRoutineId ?? null);

    await writePersistedPomodoroState({
      phase: firstPhase,
      cycleIndex: firstCycleIndex,
      endsAt: firstEndsAt,
      pomodoroSessionId,
      routineId: selectedRoutineId ?? null,
      settings,
    });
    await showPomodoroPhaseNotification({
      phase: firstPhase,
      endsAt: firstEndsAt,
      isFirstPhase: true,
      deviceId,
      pomodoroSessionId,
      cycleIndex: firstCycleIndex,
      routineId: selectedRoutineId ?? null,
      sessionsBeforeLongBreak: settings.sessionsBeforeLongBreak,
    });
  }, [deviceId, settings]);

  // Kullanıcı elle durdurur (skip değil, tüm döngüyü iptal eder).
  const stop = useCallback(async () => {
    if (phase === PHASES.IDLE) return;
    await finishPhaseCore({ deviceId, pomodoroSessionId: pomodoroSessionIdRef.current, status: "CANCELLED" });
    await hidePomodoroNotifications();
    await writePersistedPomodoroState(null);
    applyState(null);
  }, [deviceId, phase, applyState]);

  // Kullanıcı mevcut fazı (genelde molayı) atlayıp bir sonrakine geçer.
  const skip = useCallback(async () => {
    if (phase === PHASES.IDLE) return;
    await advancePhase();
  }, [phase, advancePhase]);

  return {
    phase,
    cycleIndex,
    remainingSeconds,
    routineId,
    settings,
    isRunning: phase !== PHASES.IDLE,
    start,
    stop,
    skip,
    refreshSettings,
  };
};

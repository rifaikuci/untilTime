import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { PHASES } from "../../util/pomodoroCore";
import { usePomodoro } from "../../util/pomodoroStore";
import { tickPlayer } from "../../util/tickPlayer";

// Odak çalışırken ve tik-tak açıkken sesi native çalara verir; duraklatma, mola, ses/düzey değişimi ve bitişte günceller.
// Uygulama arka plana gidince durur, öne gelince kaldığı saniyeden devam eder (web'de de sekme gizliyken çalmaz).
const TickHost = () => {
  const { state, prefs } = usePomodoro();
  const [active, setActive] = useState(AppState.currentState === "active");

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setActive(s === "active"));
    return () => sub.remove();
  }, []);

  const ticking = active && !!prefs.tick && !!state && !state.waiting && !state.pausedAt && state.phase === PHASES.WORK;
  const endsAt = ticking ? state.endsAt : 0;

  useEffect(() => {
    if (!ticking) { tickPlayer.stop(); return undefined; }
    tickPlayer.start(prefs.tickSound, prefs.tickVolume, endsAt);
    return () => tickPlayer.stop();
  }, [ticking, prefs.tickSound, prefs.tickVolume, endsAt]);

  return null;
};

export default TickHost;

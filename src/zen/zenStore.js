import { useSyncExternalStore } from "react";
import { tickPlayer } from "../../util/tickPlayer";

// Tam ekranın açık/kapalı durumu ve gösterilen içerik: geri sayımlar, bir rutinin kronometresi (routineId) ya da (ikisi de null) pomodoro.
let snap = { open: false, countdown: null, routineId: null, routines: [] };
const listeners = new Set();
const set = (patch) => { snap = { ...snap, ...patch }; listeners.forEach((fn) => fn()); };

export const zenStore = {
  open: () => set({ open: true, countdown: null, routineId: null }),
  openCountdown: (countdown) => set({ open: true, countdown, routineId: null }),
  openRoutine: (routineId) => set({ open: true, countdown: null, routineId }),
  setCountdown: (countdown) => { if (snap.countdown) set({ countdown }); },
  close: () => set({ open: false, countdown: null, routineId: null }),
  // Ses önizlemesi uygulamanın kendi ses sisteminde çalar (util/tickPlayer).
  preview: (sound, volume) => tickPlayer.preview(sound, volume),
  setRoutines: (routines) => set({ routines }),
};
export const useZen = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => snap);

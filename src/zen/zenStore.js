import { useSyncExternalStore } from "react";
import { tickPlayer } from "../../util/tickPlayer";

// Tam ekranın açık/kapalı durumu ve gösterilen geri sayımlar (null: pomodoro).
let snap = { open: false, countdown: null, routines: [] };
const listeners = new Set();
const set = (patch) => { snap = { ...snap, ...patch }; listeners.forEach((fn) => fn()); };

export const zenStore = {
  open: () => set({ open: true, countdown: null }),
  openCountdown: (countdown) => set({ open: true, countdown }),
  setCountdown: (countdown) => { if (snap.countdown) set({ countdown }); },
  close: () => set({ open: false, countdown: null }),
  // Ses önizlemesi uygulamanın kendi ses sisteminde çalar (util/tickPlayer).
  preview: (sound, volume) => tickPlayer.preview(sound, volume),
  setRoutines: (routines) => set({ routines }),
};
export const useZen = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => snap);

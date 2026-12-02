import { useSyncExternalStore } from "react";

// Tam ekranın açık/kapalı durumu, gösterilen geri sayımlar (null: pomodoro) ve ses önizleme isteği.
let snap = { open: false, countdown: null, preview: null, routines: [] };
const listeners = new Set();
const set = (patch) => { snap = { ...snap, ...patch }; listeners.forEach((fn) => fn()); };

export const zenStore = {
  open: () => set({ open: true, countdown: null }),
  openCountdown: (countdown) => set({ open: true, countdown }),
  setCountdown: (countdown) => { if (snap.countdown) set({ countdown }); },
  close: () => set({ open: false, countdown: null }),
  preview: (sound, volume) => set({ preview: { sound, volume, at: Date.now() } }),
  clearPreview: () => set({ preview: null }),
  setRoutines: (routines) => set({ routines }),
};
export const useZen = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => snap);

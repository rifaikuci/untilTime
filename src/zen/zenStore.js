import { useSyncExternalStore } from "react";

// Tam ekranın açık/kapalı durumu ve ses önizleme isteği.
let snap = { open: false, preview: null, routines: [] };
const listeners = new Set();
const set = (patch) => { snap = { ...snap, ...patch }; listeners.forEach((fn) => fn()); };

export const zenStore = {
  open: () => set({ open: true }),
  close: () => set({ open: false }),
  preview: (sound, volume) => set({ preview: { sound, volume, at: Date.now() } }),
  clearPreview: () => set({ preview: null }),
  setRoutines: (routines) => set({ routines }),
};
export const useZen = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => snap);

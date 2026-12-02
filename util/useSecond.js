import { useSyncExternalStore } from "react";

// Saniyede bir değişen ortak saat: kaç sayaç olursa olsun tek zamanlayıcı çalışır.
let second = Math.floor(Date.now() / 1000);
let timer = null;
const listeners = new Set();
const read = () => { const now = Math.floor(Date.now() / 1000); if (now !== second) { second = now; listeners.forEach((fn) => fn()); } };
const subscribe = (fn) => {
  listeners.add(fn);
  timer = timer || setInterval(read, 250);
  return () => {
    listeners.delete(fn);
    if (!listeners.size) { clearInterval(timer); timer = null; }
  };
};
export const useSecond = () => new Date(useSyncExternalStore(subscribe, () => second) * 1000);

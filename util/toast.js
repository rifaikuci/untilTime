let current = null;
const listeners = new Set();
let timer = null;
const set = (v) => { current = v; listeners.forEach((fn) => fn()); };

// Web'deki toast karşılığı. type: ok | err | info
export const toast = (message, type = "ok", ms = 3200) => {
  clearTimeout(timer);
  set({ message, type });
  timer = setTimeout(() => set(null), ms);
};
export const toastStore = { subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); }, get: () => current };

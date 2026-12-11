import { createContext, useContext } from "react";

// Bir ekranın sekme mi yoksa geri oklu sayfa mı olarak açıldığını başlığa bildirir (App.js sarar).
// undefined: sarılmamış (başlık kendi onBack'ini kullanır) · null: sekme, geri oku yok · fonksiyon: geri git.
export const PageBack = createContext(undefined);
export const usePageBack = (fallback) => {
  const ctx = useContext(PageBack);
  return ctx === undefined ? fallback : ctx;
};

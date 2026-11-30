import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { isoDay } from "./format";

// Bugünün tarihi; gece yarısı geçince ve uygulamaya dönünce yenilenir.
export const useToday = () => {
  const [today, setToday] = useState(() => isoDay(new Date()));
  useEffect(() => {
    const check = () => setToday(isoDay(new Date()));
    const id = setInterval(check, 30000);
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") check(); });
    return () => { clearInterval(id); sub.remove(); };
  }, []);
  return today;
};

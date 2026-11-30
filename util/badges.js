import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getOwner } from "./session";

// Seri rozetleri (web assets/js/badges.js): "en uzun seri ≥ eşik". Yalnızca hangisinin kutlandığı telefonda tutulur.
export const TIERS = [[3, "Başlangıç", "🥉"], [7, "Bir hafta", "🥈"], [30, "Bir ay", "🥇"], [100, "Yüz gün", "💎"]];
export const bestOf = (src) => Math.max(Number(src?.streakDays) || 0, Number(src?.bestStreakDays) || 0);
export const topTier = (src) => [...TIERS].reverse().find(([d]) => bestOf(src) >= d) || null;

const KEY = "@untiltime/badges_seen";
let seen = null;
let queue = [];
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());
const loadSeen = async () => {
  if (seen) return;
  let saved = {};
  try { saved = JSON.parse((await AsyncStorage.getItem(KEY)) || "{}"); } catch (error) { console.warn("Rozet kaydı okunamadı:", error); }
  seen = seen || saved;
};

// Bu telefonda ilk kez görülen kayıt sessizce not edilir: yeni girişte eski rozetler peş peşe kutlanmaz.
export const celebrate = async (name, src, subject) => {
  const key = `${getOwner()}:${name}`;
  await loadSeen();
  const tier = topTier(src);
  const days = tier ? tier[0] : 0;
  if (seen[key] !== undefined && seen[key] >= days) return;
  const first = seen[key] === undefined;
  seen[key] = days;
  AsyncStorage.setItem(KEY, JSON.stringify(seen)).catch(() => {});
  if (!first && tier) { queue = [...queue, { tier, subject }]; emit(); }
};
export const closeCelebration = () => { queue = queue.slice(1); emit(); };
export const useCelebration = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => queue[0] || null);

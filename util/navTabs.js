import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Alt menü: kullanıcı en fazla 4 sayfa seçer, "Diğer" her zaman en sağda sabittir.
// Seçilmeyen sayfalar Diğer sekmesinde listelenir. Seçim bu cihazda saklanır.
// label: alt menüdeki kısa ad · title: listelerdeki tam ad.
// Her sayfa iki biçimde kayıtlıdır (App.js): sekme ("Pomodoro") ve geri oklu sayfa ("PomodoroPage").
export const MAX_TABS = 4;
export const PAGES = {
  Pomodoro: { label: "Pomodoro", title: "Pomodoro", icon: "timer-outline" },
  Routines: { label: "Rutinler", title: "Rutinler", icon: "format-list-checks" },
  Habits: { label: "Alışkanlık", title: "Alışkanlıklar", icon: "checkbox-marked-outline" },
  Tasks: { label: "Görevler", title: "Görevler", icon: "clipboard-check-outline" },
  Countdowns: { label: "Geri sayım", title: "Geri sayım", icon: "timer-sand" },
  Stats: { label: "İstatistik", title: "İstatistikler", icon: "chart-bar" },
};
export const PAGE_KEYS = Object.keys(PAGES);
export const DEFAULT_TABS = ["Pomodoro", "Routines", "Habits", "Tasks"];
const KEY = "@untiltime/tabs";

// Bilinmeyen ya da tekrar eden adları ayıklar; boş kalırsa varsayılana döner.
const clean = (list) => {
  const out = [...new Set(Array.isArray(list) ? list : [])].filter((k) => PAGES[k]).slice(0, MAX_TABS);
  return out.length ? out : DEFAULT_TABS;
};

let tabs = DEFAULT_TABS;
const listeners = new Set();

export const navTabs = {
  get: () => tabs,
  subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  load: async () => {
    try {
      const saved = await AsyncStorage.getItem(KEY);
      if (saved) tabs = clean(JSON.parse(saved));
    } catch (error) {
      tabs = DEFAULT_TABS;
    }
  },
  set: (list) => {
    tabs = clean(list);
    AsyncStorage.setItem(KEY, JSON.stringify(tabs)).catch(() => {});
    listeners.forEach((fn) => fn());
  },
};

export const useTabs = () => useSyncExternalStore(navTabs.subscribe, navTabs.get);

// Sayfaya gider: alt menüdeyse o sekmeye geçer, değilse geri oklu sayfa olarak açar.
export const goTo = (navigation, name) => {
  if (tabs.includes(name)) navigation.navigate("Root", { screen: name });
  else navigation.navigate(`${name}Page`);
};

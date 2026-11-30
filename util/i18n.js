import AsyncStorage from "@react-native-async-storage/async-storage";
import en from "../i18n/en.json";
import ar from "../i18n/ar.json";

// Web ile aynı sözlük: anahtar Türkçe metnin kendisidir (kaynak: web i18n/en.php ve ar.php).
const DICTS = { tr: {}, en, ar };
export const LANGS = [["tr", "Türkçe"], ["en", "English"], ["ar", "العربية"]];
const KEY = "@untiltime/lang";

const deviceLang = () => {
  try {
    const code = Intl.DateTimeFormat().resolvedOptions().locale.slice(0, 2);
    return DICTS[code] ? code : "en";
  } catch (error) {
    return "tr";
  }
};

let lang = deviceLang();
const listeners = new Set();

export const getLang = () => lang;
export const subscribeLang = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const loadLang = async () => {
  const saved = await AsyncStorage.getItem(KEY).catch(() => null);
  if (DICTS[saved]) lang = saved;
};
export const setLang = (next) => {
  if (!DICTS[next] || next === lang) return;
  lang = next;
  AsyncStorage.setItem(KEY, next).catch(() => {});
  listeners.forEach((fn) => fn());
};

const pluralForm = (n) => {
  if (lang !== "ar") return n === 1 ? "one" : "other";
  if (n === 0) return "zero";
  if (n === 1) return "one";
  if (n === 2) return "two";
  const r = n % 100;
  return r >= 3 && r <= 10 ? "few" : r >= 11 ? "many" : "other";
};

export const t = (text, vars) => {
  let out = Object.prototype.hasOwnProperty.call(DICTS[lang], text) ? DICTS[lang][text] : text;
  if (out && typeof out === "object") out = out[pluralForm(Number(vars?.n) || 0)] || out.other || text;
  return vars ? String(out).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m)) : out;
};

import { t } from "./i18n";

const two = (n) => String(n).padStart(2, "0");
export const clock = (total) => { const s = Math.max(0, Math.floor(total)); return `${two(Math.floor(s / 3600))}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`; };
export const duration = (total) => {
  const s = Math.max(0, Math.floor(Number(total) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return t("{h} sa {m} dk", { h, m });
  if (m > 0) return t("{m} dk", { m });
  return s > 0 ? t("{s} sn", { s }) : t("{m} dk", { m: 0 });
};
export const goal = (minutes) => {
  const n = Number(minutes) || 0;
  if (!n) return t("Hedef yok");
  const h = Math.floor(n / 60);
  const m = n % 60;
  if (h && m) return t("{h} sa {m} dk", { h, m });
  return h ? t("{n} saat", { n: h }) : t("{m} dk", { m });
};
export const isTruthy = (v) => v === true || v === 1 || v === "1";
export const MONTHS = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
export const WEEKDAYS = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
export const MONTHS_LONG = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export const WEEKDAYS_LONG = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
export const WEEKDAYS_TINY = ["Pz", "Pt", "Sa", "Ça", "Pe", "Cu", "Ct"];
export const parseDay = (s) => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (iso, n) => { const d = parseDay(iso); return isoDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
export const dayDiff = (a, b) => Math.round((parseDay(a) - parseDay(b)) / 86400000);
export const isoDay = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

import { MONTHS, MONTHS_LONG, WEEKDAYS_LONG, isoDay } from "./format";
import { t } from "./i18n";

// Geri sayım kuralları (web assets/js/countdowns.js ile aynı). Tarihler yerel saattir.
const DAY = 86400000;
export const pad = (n) => String(n).padStart(2, "0");
export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const parseStamp = (s) => {
  const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null;
};
export const hasTime = (d) => d.getHours() !== 0 || d.getMinutes() !== 0;
export const timeOf = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const withTime = (d, text) => (hasTime(d) ? `${text}, ${timeOf(d)}` : text);
export const fmtShort = (d) => withTime(d, `${d.getDate()} ${t(MONTHS[d.getMonth()])} ${d.getFullYear()}`);
export const fmtDate = (d) => withTime(d, `${d.getDate()} ${t(MONTHS_LONG[d.getMonth()])} ${d.getFullYear()} ${t(WEEKDAYS_LONG[d.getDay()])}`);

// Her yıl tekrarlayanlarda bugünden itibaren ilk yıl dönümü (29 Şubat, olmayan yıllarda 1 Mart'a kayar).
export const occurrence = (cd, now) => {
  const base = parseStamp(cd.targetDate);
  if (!cd.repeatYearly || base >= startOfDay(now)) return base;
  const inYear = (y) => new Date(y, base.getMonth(), base.getDate(), base.getHours(), base.getMinutes());
  const d = inYear(now.getFullYear());
  return d < startOfDay(now) ? inYear(now.getFullYear() + 1) : d;
};

// upcoming: gelecek, today: bugün ve saati geldi, past: geçti
export const status = (cd, now) => {
  const at = occurrence(cd, now);
  const state = at > now ? "upcoming" : isoDay(at) === isoDay(now) ? "today" : "past";
  const created = parseStamp(cd.createdAt);
  let from = created && created < at ? created : new Date(at - 30 * DAY);
  if (cd.repeatYearly) {
    const prev = new Date(at.getFullYear() - 1, at.getMonth(), at.getDate(), at.getHours(), at.getMinutes());
    if (prev > from) from = prev;
  }
  return { at, from, state, nth: cd.repeatYearly ? at.getFullYear() - parseStamp(cd.targetDate).getFullYear() : 0 };
};
export const progressOf = (st, now) => (st.state === "upcoming" ? Math.min(1, Math.max(0, (now - st.from) / (st.at - st.from))) : 1);
export const partsOf = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
};

// Takvim günü farkı ("Yarın", "3 gün sonra"); saat farkından bağımsız.
export const dayWord = (at, now) => {
  const days = Math.round((startOfDay(at) - startOfDay(now)) / DAY);
  if (days === 0) return t("Bugün");
  if (days === 1) return t("Yarın");
  if (days === -1) return t("Dün");
  const a = Math.abs(days);
  const [n, unit] = a < 14 ? [a, "gün"] : a < 60 ? [Math.round(a / 7), "hafta"] : a < 730 ? [Math.round(a / 30.44), "ay"] : [Math.floor(a / 365.25), "yıl"];
  return t(`{n} ${unit} ${days > 0 ? "sonra" : "önce"}`, { n });
};

// Bugün olanlar en başta, sonra en yakından uzağa; geçmişler en yeniden eskiye.
export const classify = (items, now) => {
  const rows = items.map((cd) => ({ cd, st: status(cd, now) }));
  return {
    live: rows.filter((r) => r.st.state !== "past").sort((a, b) => (b.st.state === "today") - (a.st.state === "today") || a.st.at - b.st.at),
    past: rows.filter((r) => r.st.state === "past").sort((a, b) => b.st.at - a.st.at),
  };
};
// Sıfıra ulaşma ve gün dönümünü yakalayan anahtar.
export const keyOf = (items, now) => `${isoDay(now)}|${items.map((cd) => { const st = status(cd, now); return `${cd.id}:${st.state}:${st.at.getTime()}`; }).join(",")}`;
export const countdownText = (cd, st, now) => {
  if (st.state === "today") return `${cd.title}: ${t("bugün")}`;
  const { d, h, m } = partsOf(st.at - now);
  return `${cd.title}: ${t("{d} gün {h} saat {m} dakika kaldı", { d, h, m })}`;
};

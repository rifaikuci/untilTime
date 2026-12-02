import { MONTHS, MONTHS_LONG, WEEKDAYS, addDays, isoDay, parseDay } from "./format";
import { t } from "./i18n";

// İstatistik hesapları (web assets/js/stats.js ile aynı).
export const VIEWS = {
  7: { unit: "day", title: "Günlük çalışma süresi", best: "En verimli gün", pomoTitle: "Günlük pomodoro", pomoBest: "En çok tur atılan gün", label: "Son 7 günde" },
  30: { unit: "day", title: "Günlük çalışma süresi", best: "En verimli gün", pomoTitle: "Günlük pomodoro", pomoBest: "En çok tur atılan gün", label: "Son 30 günde" },
  90: { unit: "week", title: "Haftalık çalışma süresi", best: "En verimli hafta", pomoTitle: "Haftalık pomodoro", pomoBest: "En çok tur atılan hafta", label: "Son 3 ayda" },
  365: { unit: "month", title: "Aylık çalışma süresi", best: "En verimli ay", pomoTitle: "Aylık pomodoro", pomoBest: "En çok tur atılan ay", label: "Son 12 ayda" },
};
const monday = (iso) => addDays(iso, -((parseDay(iso).getDay() + 6) % 7));
const dayName = (d) => `${d.getDate()} ${t(MONTHS[d.getMonth()])} ${t(WEEKDAYS[d.getDay()])}`;

// Aralıktaki tüm günler (kaydı olmayanlar dahil), eskiden yeniye.
export const rangeDays = (view, today) => {
  let d = addDays(today, -(view - 1));
  if (view === 90) d = addDays(monday(today), -12 * 7);
  else if (view === 365) { const x = parseDay(today); d = isoDay(new Date(x.getFullYear(), x.getMonth() - 11, 1)); }
  const out = [];
  for (; d <= today; d = addDays(d, 1)) out.push(d);
  return out;
};
const bucketKey = (unit, iso) => (unit === "week" ? monday(iso) : unit === "month" ? iso.slice(0, 7) : iso);
const bucketMeta = (view, first, i, count) => {
  const { unit } = VIEWS[view];
  const d = parseDay(first);
  const short = t(MONTHS[d.getMonth()]);
  if (unit === "month") return { label: short, tip: `${t(MONTHS_LONG[d.getMonth()])} ${d.getFullYear()}` };
  if (unit === "week") {
    const last = parseDay(addDays(first, 6));
    const tip = d.getMonth() === last.getMonth() ? `${d.getDate()}–${last.getDate()} ${short}` : `${d.getDate()} ${short} – ${last.getDate()} ${t(MONTHS[last.getMonth()])}`;
    return { label: i % 2 === (count - 1) % 2 ? `${d.getDate()} ${short}` : "", tip };
  }
  return { label: view === 7 ? t(WEEKDAYS[d.getDay()]) : (count - 1 - i) % 5 === 0 ? String(d.getDate()) : "", tip: dayName(d) };
};

// history: getStatsHistory yanıtının data alanı.
export const compute = (history, view, today) => {
  const { unit } = VIEWS[view];
  const days = new Map((history.days || []).map((d) => [d.date, d]));
  const perRoutine = new Map((history.routines || []).map((r) => [Number(r.id), 0]));
  const hours = new Array(24).fill(0);
  const buckets = new Map();
  let total = 0;
  let activeDays = 0;
  let streak = 0;
  let bestStreak = 0;
  let pomodoros = 0;
  const dates = rangeDays(view, today);
  dates.forEach((iso) => {
    const key = bucketKey(unit, iso);
    if (!buckets.has(key)) buckets.set(key, { key, first: iso, seconds: 0, pomo: 0 });
    const b = buckets.get(key);
    const day = days.get(iso);
    const seconds = Number(day?.totalSeconds) || 0;
    const pomo = Number(day?.pomodoroCount) || 0;
    b.seconds += seconds; b.pomo += pomo; total += seconds; pomodoros += pomo;
    if (seconds > 0) { activeDays += 1; streak += 1; bestStreak = Math.max(bestStreak, streak); } else streak = 0;
    Object.entries(day?.hours || {}).forEach(([h, s]) => { hours[Number(h)] += Number(s) || 0; });
    Object.entries(day?.routines || {}).forEach(([id, s]) => { if (perRoutine.has(Number(id))) perRoutine.set(Number(id), perRoutine.get(Number(id)) + (Number(s) || 0)); });
  });
  const list = [...buckets.values()];
  const current = bucketKey(unit, today);
  const hourData = hours.map((seconds, h) => { const hh = String(h).padStart(2, "0"); return { label: h % 3 === 0 ? hh : "", tip: `${hh}:00 – ${hh}:59`, seconds, isToday: false }; });
  const top = (data, field) => data.reduce((a, b) => (b[field] > a[field] ? b : a), data[0]);
  const chart = list.map((b, i) => ({ ...bucketMeta(view, b.first, i, list.length), seconds: b.seconds, pomo: b.pomo, isToday: b.key === current }));
  return {
    total, activeDays, bestStreak, pomodoros, chart, hourData, dayCount: dates.length, best: top(chart, "seconds"), pomoBest: top(chart, "pomo"), peak: top(hourData, "seconds"),
    perRoutine: (history.routines || []).map((r) => ({ id: Number(r.id), title: r.title || t("Rutin"), emoji: r.emoji || "⏱️", color: r.color || "#FF6B6B", total: perRoutine.get(Number(r.id)) || 0 })).filter((r) => r.total > 0).sort((a, b) => b.total - a.total),
  };
};

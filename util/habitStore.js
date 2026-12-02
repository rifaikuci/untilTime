import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { post, send } from "./api";
import { celebrate } from "./badges";
import { addDays, isoDay, parseDay } from "./format";
import { generateLocalId } from "./localId";
import { getOwner, initSession } from "./session";
import { getPendingQueueCount, onRefResolved, resolveRefs, syncPendingData } from "./syncService";
import { toast } from "./toast";
import { t } from "./i18n";

// Alışkanlıklar (web assets/js/habits.js kuralları). Son liste hesap başına saklanır: çevrimdışı da açılır ve işaretlenir.
// alışkanlık: { id, title, emoji, color, days, note, logs, auto, routine, start, saving }; logs: elle, auto: bağlı rutinden gelen günler
const EMPTY = { habits: null, error: null };
let snap = EMPTY;
let owner = null;
let version = 0; // her yerel değişiklikte artar: eski sunucu yanıtı yeni değişikliği ezmez
let inflight = 0;
let reload = false;
const busy = new Set();
const listeners = new Set();
const cacheKey = () => `@untiltime/habits_${getOwner()}`;
const today = () => isoDay(new Date());

const emit = (patch) => { snap = { ...snap, ...patch }; listeners.forEach((fn) => fn()); };
const normalize = (r) => {
  const logs = Array.isArray(r.logs) ? r.logs : [];
  const auto = Array.isArray(r.autoLogs) ? r.autoLogs : [];
  const created = String(r.createdAt || today()).slice(0, 10);
  const first = [...logs, ...auto].sort()[0];
  return {
    id: Number(r.id), title: r.title || t("Alışkanlık"), emoji: r.emoji || "✅", color: /^#[0-9a-f]{6}$/i.test(r.color || "") ? r.color : "#10B981",
    days: (Array.isArray(r.days) ? r.days : []).map(Number), note: r.note || "", logs, auto,
    routine: r.routine?.id ? { id: Number(r.routine.id), title: r.routine.title || t("Rutin"), emoji: r.routine.emoji || "⏱️" } : null,
    start: first && first < created ? first : created,
  };
};
const persist = () => {
  if (owner === getOwner()) AsyncStorage.setItem(cacheKey(), JSON.stringify((snap.habits || []).filter((h) => !h.saving))).catch(() => {});
};
const setHabits = (habits) => { version += 1; emit({ habits }); persist(); };
// ref: çevrimdışı oluşturulurken verilen geçici kimlik; açık ekran gerçek kimlik gelince de kaydı bulur.
const find = (id) => (snap.habits || []).find((h) => h.id === id || (h.ref && h.ref === id));
const patch = (id, changes) => setHabits((snap.habits || []).map((h) => (h.id === id || (h.ref && h.ref === id) ? { ...h, ...changes } : h)));

export const isPlanned = (h, iso) => !h.days.length || h.days.includes(parseDay(iso).getDay());
// Nesne değişmediği sürece hesaplar yinelenmez.
const doneCache = new WeakMap();
export const doneDays = (h) => {
  if (!doneCache.has(h)) doneCache.set(h, new Set([...h.logs, ...h.auto]));
  return doneCache.get(h);
};
export const isDone = (h, iso) => doneDays(h).has(iso);
const statCache = new WeakMap();
// Seri kuralı sunucudaki computeStreaks() ile aynı: yapılan her gün +1; boş geçen planlı gün sıfırlar; planlı olmayan boş gün ve bugün bozmaz.
export const habitStats = (h, now) => {
  const hit = statCache.get(h);
  if (hit?.now === now) return hit.value;
  const done = doneDays(h);
  const first = [...done].filter((d) => d <= now).sort()[0];
  let current = 0;
  let best = 0;
  if (first) {
    for (let d = first; d <= now; d = addDays(d, 1)) {
      if (done.has(d)) { current += 1; best = Math.max(best, current); } else if (d !== now && isPlanned(h, d)) current = 0;
    }
  }
  let weekDone = 0;
  for (let d = addDays(now, -((parseDay(now).getDay() + 6) % 7)); d <= now; d = addDays(d, 1)) if (done.has(d)) weekDone += 1;
  const month = `${now.slice(0, 7)}-01`;
  let planned = 0;
  let hits = 0;
  for (let d = h.start > month ? h.start : month; d <= now; d = addDays(d, 1)) if (isPlanned(h, d)) { planned += 1; if (done.has(d)) hits += 1; }
  const plannedWeek = h.days.length || 7;
  const value = { current, best, weekDone: Math.min(weekDone, plannedWeek), plannedWeek, monthPct: planned ? Math.round((hits / planned) * 100) : 0, total: done.size, badge: { streakDays: current, bestStreakDays: best } };
  statCache.set(h, { now, value });
  return value;
};
export const yearStats = (h, year, now) => {
  const done = doneDays(h);
  const to = `${year}-12-31` < now ? `${year}-12-31` : now;
  let count = 0;
  let planned = 0;
  let hits = 0;
  let run = 0;
  let best = 0;
  for (let d = `${year}-01-01`; d <= to; d = addDays(d, 1)) {
    const on = done.has(d);
    const plan = isPlanned(h, d);
    if (on) { count += 1; run += 1; best = Math.max(best, run); } else if (d !== now && plan) run = 0;
    if (plan && d >= h.start) { planned += 1; if (on) hits += 1; }
  }
  return { done: count, best, pct: planned ? Math.round((hits / planned) * 100) : 0 };
};
export const plannedToday = (habits, now) => habits.filter((h) => isPlanned(h, now));
const allDoneToday = () => { const list = plannedToday(snap.habits || [], today()); return list.length > 0 && list.every((h) => isDone(h, today())); };
const noteBadges = (h) => celebrate(`h${h.id}`, habitStats(h, today()).badge, h.title);

let seq = 0;
const load = async () => {
  await initSession();
  if (owner !== getOwner()) {
    owner = getOwner();
    const forOwner = owner;
    emit({ ...EMPTY });
    const raw = await AsyncStorage.getItem(cacheKey()).catch(() => null);
    if (forOwner !== getOwner()) return;
    let cached = null;
    try { cached = JSON.parse(raw || "null"); } catch (error) { console.warn("Alışkanlık önbelleği okunamadı:", error); }
    if (cached) {
      const { ids } = await resolveRefs({ ids: cached.map((h) => h.id) });
      if (forOwner !== getOwner()) return;
      if (!snap.habits) emit({ habits: cached.map((h, i) => ({ ...h, id: ids[i] })) });
    }
  }
  const mine = ++seq;
  const forOwner = owner;
  try {
    if (await getPendingQueueCount()) await syncPendingData();
    // Gönderilmemiş değişiklik varken sunucu listesi eskidir: ekrandakinin üstüne yazılmaz.
    if (await getPendingQueueCount()) { if (mine === seq && !snap.habits) emit({ error: t("İnternet bağlantınızı kontrol edin.") }); return; }
    if (inflight) { reload = true; return; }
    const before = version;
    const res = await post("getHabits");
    if (mine !== seq || forOwner !== getOwner()) return;
    if (!res.success) throw new Error(res.message || t("Alışkanlıklar alınamadı."));
    if (inflight || before !== version) { reload = true; settle(); return; }
    const old = Object.fromEntries((snap.habits || []).filter((h) => h.ref).map((h) => [h.id, h.ref]));
    const habits = (res.data || []).map(normalize).map((h) => (old[h.id] ? { ...h, ref: old[h.id] } : h));
    emit({ habits: [...habits, ...(snap.habits || []).filter((h) => h.saving)], error: null });
    persist();
    habits.forEach(noteBadges);
  } catch (error) {
    if (mine === seq) emit({ error: snap.habits ? null : error.message });
  }
};
const settle = () => { if (!inflight && reload) { reload = false; load(); } };

const write = async (method, payload, ref) => {
  inflight += 1;
  try {
    const res = await send(method, payload, ref);
    if (!res?.success) throw new Error(res?.message || t("Kaydedilemedi."));
    return res;
  } finally {
    inflight -= 1;
    settle();
  }
};
const said = (res, text) => toast(res.queued ? t("Bağlantı gelince kaydedilecek.") : text, res.queued ? "info" : "ok");
const setLog = (id, date, done) => { const h = find(id); if (h) patch(id, { logs: done ? [...new Set([...h.logs, date])] : h.logs.filter((d) => d !== date) }); };

export const habitStore = {
  load,
  find,
  // Bir günü işaretle / işareti kaldır (önce ekranda, sonra sunucuda).
  toggle: async (id, date) => {
    const h = find(id);
    const key = `${h?.id}|${date}`;
    if (!h || h.saving || busy.has(key) || date > today()) return;
    if (h.auto.includes(date)) { toast(t("Bu gün {title} çalışıldığı için otomatik işaretli.", { title: h.routine?.title || t("bağlı rutin") }), "info"); return; }
    const forOwner = owner;
    const done = !h.logs.includes(date);
    const allBefore = allDoneToday();
    busy.add(key);
    setLog(id, date, done);
    try {
      const res = await write("setHabitLog", { habitId: h.id, date, done: done ? 1 : 0 });
      if (forOwner !== owner) return;
      // Aynı alışkanlıkta süren başka işaret yoksa sunucunun son hali alınır.
      if (Array.isArray(res.data?.logs) && ![...busy].some((k) => k !== key && k.startsWith(`${h.id}|`))) {
        const { logs, auto, routine, start } = normalize(res.data);
        patch(id, { logs, auto, routine, start });
      }
      const now = find(id);
      if (done && now) {
        if (!res.queued) noteBadges(now);
        if (!allBefore && allDoneToday()) toast(t("Bugünün tüm alışkanlıkları tamam! 🎉"), "ok", 4500);
      }
    } catch (error) {
      if (forOwner === owner) setLog(id, date, !done);
      toast(error.message, "err");
    } finally { busy.delete(key); }
  },
  // Takvimde sürüklenen günler: hepsi işaretlenir ya da hepsinin işareti kalkar.
  // Zaten istenen durumda olanlar, gelecek ve rutinden otomatik günler atlanır.
  setDays: (id, dates, done) => {
    const h = find(id);
    if (!h) return;
    dates.filter((d) => d <= today() && !h.auto.includes(d) && h.logs.includes(d) !== done).forEach((d) => habitStore.toggle(id, d));
  },
  // Formun kaydı: hata olursa form açık kalsın diye fırlatır.
  save: async (id, payload, routine) => {
    const forOwner = owner;
    const local = { title: payload.title, emoji: payload.emoji, color: payload.color, days: payload.days, note: payload.note, routine: routine || null };
    if (id) {
      const h = find(id);
      const res = await write("updateHabit", { ...payload, habitId: h?.id ?? id });
      if (forOwner === owner) patch(id, { ...local, ...(res.data ? normalize(res.data) : {}), ...(res.queued && h?.routine?.id !== routine?.id ? { auto: [] } : {}) });
      said(res, t("Alışkanlık güncellendi."));
      return;
    }
    const ref = `h:${generateLocalId()}`;
    const res = await write("saveHabit", payload, ref);
    if (forOwner !== owner) return;
    setHabits([...(snap.habits || []), { logs: [], auto: [], start: today(), ...local, ...(res.data ? normalize(res.data) : { id: ref }), ref }]);
    said(res, t("Alışkanlık eklendi. 🌱"));
  },
  remove: async (id) => {
    const h = find(id);
    if (!h || busy.has(h.id)) return false;
    const forOwner = owner;
    busy.add(h.id);
    try {
      const res = await write("deleteHabit", { habitId: h.id });
      if (forOwner === owner) setHabits((snap.habits || []).filter((x) => x !== find(id)));
      said(res, t("Alışkanlık silindi."));
      return true;
    } catch (error) { toast(error.message, "err"); return false; } finally { busy.delete(h.id); }
  },
};

// Çevrimdışı eklenen alışkanlık sunucuya yazılınca gerçek kimliğini alır.
onRefResolved((ref, id) => { if (find(ref)) patch(ref, { id, ref }); });

export const useHabits = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => snap);

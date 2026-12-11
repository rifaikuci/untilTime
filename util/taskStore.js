import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { post, send } from "./api";
import { addDays, isoDay } from "./format";
import { generateLocalId } from "./localId";
import { getOwner, initSession } from "./session";
import { getPendingQueueCount, onRefResolved, resolveRefs, syncPendingData } from "./syncService";
import { taskReminders } from "./taskReminders";
import { toast } from "./toast";
import { t } from "./i18n";

// Günlük görevler (web assets/js/tasks.js kuralları). Bilinen görevler tek listede durur; gün ve gecikenler ondan süzülür.
// Liste hesap başına saklanır: çevrimdışı da açılır, eklenir, işaretlenir.
// görev: { id, title, date, done, sort, saving } (çevrimdışı eklenenin id'si eşitlenene kadar "t:…")
const KEEP_DAYS = 21;
const EMPTY = { tasks: [], loaded: {}, weeks: {}, error: null, ready: false };
let snap = EMPTY;
let owner = null;
let version = 0; // her yerel değişiklikte artar: eski sunucu yanıtı yeni değişikliği ezmez
let inflight = 0;
let reload = null;
const busyIds = new Set();
const listeners = new Set();
const today = () => isoDay(new Date());
const cacheKey = () => `@untiltime/tasks_${getOwner()}`;

const emit = (patch) => { snap = { ...snap, ...patch }; listeners.forEach((fn) => fn()); };
const normalize = (r) => ({ id: Number(r.id), title: String(r.title || ""), date: r.taskDate, done: !!r.isDone, sort: Number(r.sortOrder) || 0 });
const persist = () => {
  if (owner !== getOwner()) return;
  const from = addDays(today(), -KEEP_DAYS);
  const tasks = snap.tasks.filter((x) => !x.saving && (!x.done || x.date >= from));
  AsyncStorage.setItem(cacheKey(), JSON.stringify({ tasks, loaded: Object.fromEntries(Object.entries(snap.loaded).filter(([d]) => d >= from)) })).catch(() => {});
};
// Görev listesi değişince (ekleme, tikleme, silme) görev hatırlatması kısa süre sonra yeniden düzenlenir.
const setTasks = (tasks) => { version += 1; emit({ tasks }); persist(); taskReminders.syncSoon(); };
const patch = (id, changes) => setTasks(snap.tasks.map((x) => (x.id === id ? { ...x, ...changes } : x)));
const find = (id) => snap.tasks.find((x) => x.id === id);

const bySort = (a, b) => a.sort - b.sort || (Number(a.id) || Infinity) - (Number(b.id) || Infinity) || 0;
export const dayTasks = (tasks, date) => tasks.filter((x) => x.date === date).sort((a, b) => a.done - b.done || bySort(a, b));
export const overdueTasks = (tasks, date) => tasks.filter((x) => !x.done && x.date < date).sort((a, b) => b.date.localeCompare(a.date) || bySort(a, b));
// Bir günün sayısı: açılmış günler yerel listeden, diğerleri sunucunun sayımından (weeks: gün → sayım).
const countOf = ({ tasks, loaded, weeks }, iso) => {
  if (!loaded[iso] && weeks[iso]) return { date: iso, ...weeks[iso] };
  const own = tasks.filter((x) => x.date === iso);
  return { date: iso, total: own.length, done: own.filter((x) => x.done).length };
};
export const weekOf = (data, date) => {
  const [y, m, d] = date.split("-").map(Number);
  const monday = addDays(date, -((new Date(y, m - 1, d).getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => countOf(data, addDays(monday, i)));
};
// month: "YYYY-MM" → ayın her günü için sayım.
export const monthOf = (data, month) => {
  const [y, m] = month.split("-").map(Number);
  return Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => countOf(data, `${month}-${String(i + 1).padStart(2, "0")}`));
};

let seq = 0;
const load = async (date) => {
  await initSession();
  if (owner !== getOwner()) {
    owner = getOwner();
    const mineOwner = owner;
    emit({ ...EMPTY });
    const raw = await AsyncStorage.getItem(cacheKey()).catch(() => null);
    if (mineOwner !== getOwner()) return;
    let cached = null;
    try { cached = JSON.parse(raw || "null"); } catch (error) { console.warn("Görev önbelleği okunamadı:", error); }
    // Okunurken eklenen görev varsa korunur.
    if (cached) {
      const { ids } = await resolveRefs({ ids: cached.tasks.map((x) => x.id) });
      if (mineOwner !== getOwner()) return;
      emit({ tasks: [...cached.tasks.map((x, i) => ({ ...x, id: ids[i] })), ...snap.tasks], loaded: cached.loaded });
    }
  }
  const mine = ++seq;
  const forOwner = owner;
  const isToday = date === today();
  emit({ error: null });
  try {
    if (await getPendingQueueCount()) await syncPendingData();
    // Gönderilmemiş değişiklik varken sunucu listesi eskidir: ekrandakinin üstüne yazılmaz.
    if (await getPendingQueueCount()) { if (mine === seq) emit({ error: t("İnternet bağlantınızı kontrol edin."), ready: true }); return; }
    if (inflight) { reload = date; return; }
    const before = version;
    const res = await post("getTasks", { date, overdue: isToday ? 1 : 0 });
    if (mine !== seq || forOwner !== getOwner()) return;
    if (!res.success) throw new Error(res.message || t("Görevler alınamadı."));
    // İstek sürerken görev değiştiyse yanıt eski olabilir; işlem bitince yeniden istenir.
    if (inflight || before !== version) { reload = date; if (!inflight) settle(); return; }
    const fresh = (res.data || []).map(normalize);
    const late = (res.overdue || []).map(normalize);
    const keep = snap.tasks.filter((x) => x.saving || (typeof x.id === "number" && x.date !== date && !(isToday && !x.done && x.date < date)));
    const weeks = { ...snap.weeks };
    (res.week || []).forEach((w) => { weeks[w.date] = { total: Number(w.total) || 0, done: Number(w.done) || 0 }; });
    emit({ tasks: [...keep, ...late, ...fresh], weeks, loaded: { ...snap.loaded, [date]: true }, error: null, ready: true });
    persist();
    if (isToday) taskReminders.syncSoon();
  } catch (error) {
    if (mine === seq) emit({ error: error.message, ready: true });
  }
};
const settle = () => { if (!inflight && reload) { const date = reload; reload = null; load(date); } };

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

// İyimser güncelleme: önce ekranda, olmazsa geri alınır. Aynı görevde aynı anda tek işlem.
const update = async (id, changes, payload) => {
  const item = find(id);
  if (!item || item.saving || busyIds.has(id)) return false;
  const forOwner = owner;
  busyIds.add(id);
  patch(id, changes);
  try { await write("updateTask", { taskId: id, ...payload }); return true; } catch (error) {
    if (forOwner === owner) patch(id, Object.fromEntries(Object.keys(changes).map((k) => [k, item[k]])));
    toast(error.message, "err");
    return false;
  } finally { busyIds.delete(id); }
};
const clean = (title) => String(title).trim().replace(/\s+/g, " ").slice(0, 200);

export const taskStore = {
  snapshot: () => snap,
  // Aylık takvimin gün sayıları (getTaskMonth). Sunucu bilmiyorsa ya da çevrimdışıysa yalnızca bilinen görevler sayılır.
  loadMonth: async (month) => {
    await initSession();
    const forOwner = getOwner();
    try {
      const res = await post("getTaskMonth", { month });
      if (forOwner !== getOwner() || !res?.success || !Array.isArray(res.data)) return;
      const weeks = { ...snap.weeks };
      const [y, m] = month.split("-").map(Number);
      for (let d = 1; d <= new Date(y, m, 0).getDate(); d += 1) weeks[`${month}-${String(d).padStart(2, "0")}`] = { total: 0, done: 0 };
      res.data.forEach((w) => { weeks[w.date] = { total: Number(w.total) || 0, done: Number(w.done) || 0 }; });
      emit({ weeks });
    } catch (error) { /* çevrimdışı: bilinen görevlerle yetinilir */ }
  },
  load,
  find,
  // Eklenemezse false döner: yazı kutuda kalsın.
  add: async (raw, date) => {
    const title = clean(raw);
    if (!title) return false;
    const ref = `t:${generateLocalId()}`;
    const forOwner = owner;
    const sort = Math.max(0, ...snap.tasks.filter((x) => x.date === date).map((x) => x.sort)) + 1;
    setTasks([...snap.tasks, { id: ref, title, date, done: false, sort, saving: true }]);
    try {
      const res = await write("saveTask", { title, date }, ref);
      if (forOwner !== owner) return true;
      patch(ref, { ...(res.data ? normalize(res.data) : {}), saving: undefined });
      if (res.queued) toast(t("Bağlantı gelince kaydedilecek."), "info");
      return true;
    } catch (error) {
      if (forOwner === owner) setTasks(snap.tasks.filter((x) => x.id !== ref));
      toast(error.message, "err");
      return false;
    }
  },
  toggle: async (id) => {
    const item = find(id);
    if (!item) return;
    const done = !item.done;
    const allDone = () => { const list = dayTasks(snap.tasks, item.date); return list.length > 0 && list.every((x) => x.done); };
    if (await update(id, { done }, { isDone: done ? 1 : 0 }) && done && item.date === today() && allDone()) toast(t("Bugünün görevleri tamam! ✅"), "ok");
  },
  rename: async (id, raw) => {
    const title = clean(raw);
    if (!title) { toast(t("Görev boş olamaz."), "err"); return false; }
    if (title === find(id)?.title) return true;
    return update(id, { title }, { title });
  },
  remove: async (id) => {
    const item = find(id);
    if (!item || item.saving || busyIds.has(id)) return;
    const forOwner = owner;
    busyIds.add(id);
    setTasks(snap.tasks.filter((x) => x.id !== id));
    try { await write("deleteTask", { taskId: id }); toast(t("Görev silindi.")); } catch (error) {
      if (forOwner === owner) setTasks([...snap.tasks, item]);
      toast(error.message, "err");
    } finally { busyIds.delete(id); }
  },
  moveToToday: async (ids) => {
    const moving = snap.tasks.filter((x) => ids.includes(x.id) && !x.saving && !busyIds.has(x.id));
    if (!moving.length) return;
    const date = today();
    const forOwner = owner;
    const list = moving.map((x) => x.id);
    list.forEach((id) => busyIds.add(id));
    setTasks(snap.tasks.map((x) => (list.includes(x.id) ? { ...x, date } : x)));
    try {
      await write("moveTasks", { taskIds: list, date });
      toast(list.length > 1 ? t("{n} görev bugüne taşındı.", { n: list.length }) : t("Görev bugüne taşındı."));
    } catch (error) {
      if (forOwner === owner) setTasks(snap.tasks.map((x) => moving.find((m) => m.id === x.id) || x));
      toast(error.message, "err");
    } finally { list.forEach((id) => busyIds.delete(id)); }
    load(date); // haftadaki eski günlerin sayıları da güncellensin
  },
};

// Çevrimdışı eklenen görev sunucuya yazılınca gerçek kimliğini alır.
onRefResolved((ref, id) => { if (find(ref)) patch(ref, { id, saving: undefined }); });

export const useTasks = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => snap);

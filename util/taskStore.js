import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { post, send } from "./api";
import { isoDay } from "./format";
import { generateLocalId } from "./localId";
import { getOwner, initSession } from "./session";
import { getPendingQueueCount, onRefResolved, resolveRefs, syncPendingData } from "./syncService";
import { taskReminders } from "./taskReminders";
import { toast } from "./toast";
import { t } from "./i18n";

// Görevler: tarihten bağımsız tek liste (web assets/js/tasks.js kuralları). Açık görevler eklenme sırasıyla, tamamlananlar
// en son tamamlanan üstte. Liste hesap başına saklanır: çevrimdışı da açılır, eklenir, işaretlenir.
// görev: { id, title, done, saving } (çevrimdışı eklenenin id'si eşitlenene kadar "t:…")
// doneMore: sunucuda olup listede gösterilmeyen eski tamamlananların sayısı (sunucu son 100'ü gönderir).
const EMPTY = { tasks: [], doneMore: 0, loaded: false, error: null, ready: false };
let snap = EMPTY;
let owner = null;
let version = 0; // her yerel değişiklikte artar: eski sunucu yanıtı yeni değişikliği ezmez
let inflight = 0;
let reload = false;
let loadedAt = 0; // sunucudan son alınan listenin zamanı
const busyIds = new Set();
const listeners = new Set();
const cacheKey = () => `@untiltime/tasks_${getOwner()}`;

const emit = (patch) => { snap = { ...snap, ...patch }; listeners.forEach((fn) => fn()); };
const normalize = (r) => ({ id: Number(r.id), title: String(r.title || ""), done: !!r.isDone });
const persist = () => {
  if (owner !== getOwner()) return;
  AsyncStorage.setItem(cacheKey(), JSON.stringify({ tasks: snap.tasks.filter((x) => !x.saving), doneMore: snap.doneMore, all: snap.loaded })).catch(() => {});
};
// Görev listesi değişince (ekleme, tikleme, silme) görev hatırlatması kısa süre sonra yeniden düzenlenir.
const setTasks = (tasks) => { version += 1; emit({ tasks }); persist(); taskReminders.syncSoon(); };
const patch = (id, changes) => setTasks(snap.tasks.map((x) => (x.id === id ? { ...x, ...changes } : x)));
const find = (id) => snap.tasks.find((x) => x.id === id);

// Çevrimdışı eklenenler (geçici kimlik) sonda, eklenme sırasıyla kalır.
export const openTasks = (tasks) => tasks.filter((x) => !x.done).sort((a, b) => (Number(a.id) || Infinity) - (Number(b.id) || Infinity) || 0);
export const doneTasks = (tasks) => tasks.filter((x) => x.done);

let seq = 0;
const load = async () => {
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
      // 2.0.1 ve öncesinin güne göre saklanan listesi de (all yok) sunucudan yenisi gelene kadar gösterilir.
      emit({ tasks: [...cached.tasks.map((x, i) => ({ id: ids[i], title: x.title, done: !!x.done })), ...snap.tasks], doneMore: Number(cached.doneMore) || 0, loaded: cached.all === true });
    }
  }
  const mine = ++seq;
  const forOwner = owner;
  emit({ error: null });
  try {
    if (await getPendingQueueCount()) await syncPendingData();
    // Gönderilmemiş değişiklik varken sunucu listesi eskidir: ekrandakinin üstüne yazılmaz.
    if (await getPendingQueueCount()) { if (mine === seq) emit({ error: t("İnternet bağlantınızı kontrol edin."), ready: true }); return; }
    if (inflight) { reload = true; return; }
    const before = version;
    const res = await post("getTasks", { all: 1 });
    if (mine !== seq || forOwner !== getOwner()) return;
    if (!res.success) throw new Error(res.message || t("Görevler alınamadı."));
    // İstek sürerken görev değiştiyse yanıt eski olabilir; işlem bitince yeniden istenir.
    if (inflight || before !== version) { reload = true; if (!inflight) settle(); return; }
    const done = (res.done || []).map(normalize);
    emit({ tasks: [...(res.data || []).map(normalize), ...done], doneMore: Math.max(0, (Number(res.doneTotal) || 0) - done.length), loaded: true, error: null, ready: true });
    loadedAt = Date.now();
    persist();
    taskReminders.syncSoon();
  } catch (error) {
    if (mine === seq) emit({ error: error.message, ready: true });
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

// İyimser güncelleme: önce ekranda, olmazsa geri alınır. Aynı görevde aynı anda tek işlem.
const update = async (id, changes, payload) => {
  const item = find(id);
  if (!item || item.saving || busyIds.has(id)) return false;
  const forOwner = owner;
  busyIds.add(id);
  // Tamamlanan görev Tamamlananlar'ın başına geçer.
  if (changes.done) setTasks([{ ...item, ...changes }, ...snap.tasks.filter((x) => x.id !== id)]);
  else patch(id, changes);
  try { await write("updateTask", { taskId: id, ...payload }); return true; } catch (error) {
    if (forOwner === owner) patch(id, Object.fromEntries(Object.keys(changes).map((k) => [k, item[k]])));
    toast(error.message, "err");
    return false;
  } finally { busyIds.delete(id); }
};
const clean = (title) => String(title).trim().replace(/\s+/g, " ").slice(0, 200);

export const taskStore = {
  snapshot: () => snap,
  // Eldeki liste sunucudakinden güncel mi (az önce alındı ya da gönderilmemiş değişiklik var)? Görev hatırlatması buna bakar.
  isCurrent: async () => snap.loaded && owner === getOwner() && (inflight > 0 || Date.now() - loadedAt < 10000 || (await getPendingQueueCount()) > 0),
  load,
  find,
  // Tarih ekranda gösterilmez; sunucu ve 2.0.1 öncesi sürümler için eklenme günü gönderilir.
  // Eklenemezse false döner: yazı kutuda kalsın.
  add: async (raw) => {
    const title = clean(raw);
    if (!title) return false;
    const ref = `t:${generateLocalId()}`;
    const forOwner = owner;
    setTasks([...snap.tasks, { id: ref, title, done: false, saving: true }]);
    try {
      const res = await write("saveTask", { title, date: isoDay(new Date()) }, ref);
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
    if (await update(id, { done }, { isDone: done ? 1 : 0 }) && done && !openTasks(snap.tasks).length) toast(t("Hepsi tamam! ✅"), "ok");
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
    const at = snap.tasks.indexOf(item);
    busyIds.add(id);
    setTasks(snap.tasks.filter((x) => x.id !== id));
    try { await write("deleteTask", { taskId: id }); toast(t("Görev silindi.")); } catch (error) {
      if (forOwner === owner) setTasks([...snap.tasks.slice(0, at), item, ...snap.tasks.slice(at)]);
      toast(error.message, "err");
    } finally { busyIds.delete(id); }
  },
};

// Çevrimdışı eklenen görev sunucuya yazılınca gerçek kimliğini alır.
onRefResolved((ref, id) => { if (find(ref)) patch(ref, { id, saving: undefined }); });

export const useTasks = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => snap);

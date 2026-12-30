import { useSyncExternalStore } from "react";
import { DeviceEventEmitter } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { post, send } from "./api";
import { celebrate } from "./badges";
import { duration, isTruthy } from "./format";
import { stopRoutineCore } from "./routineTimerCore";
import { getDeviceKey, getOwner, initSession } from "./session";
import { routineReminders } from "./routineReminders";
import { generateLocalId } from "./localId";
import { getPendingQueueCount, onRefResolved, syncPendingData } from "./syncService";
import { TIMER_STOPPED_FROM_NOTIFICATION_EVENT, ensureNotificationPermission, hideTimerNotification, reconcileNotifications, showTimerNotification } from "./timerNotifications";
import { routineNotif } from "./routineNotif";
import { toast } from "./toast";
import { t } from "./i18n";

// Rutin listesi ve kronometreler (web assets/js/routines.js kuralları). Son liste hesap başına saklanır: çevrimdışı da açılır.
// Çevrimdışı oluşturulan rutin geçici kimlik ("r:…") alır ve listede kalır (uygulama kapansa da); başlatma/durdurma,
// düzenleme, silme kuyruğa girer, gönderilirken geçici kimlik sunucudaki kimliğe çevrilir (syncService refs).
// local: true → henüz sunucuya yazılmadı (detay ve istatistik açılmaz, kilit ekranı bildirimi gösterilmez).
let snap = { routines: null, error: null, pending: [] };
let owner = null;
// Sıralama: dragging = süren sürükleme; orderRev, yoldaki liste isteğinin sıradan eski olup olmadığını anlamak için.
let dragging = false;
let orderRev = 0;
let savingOrder = false;
let orderDirty = false;
let reloadAfterOrder = false;
const busyIds = new Set();
const listeners = new Set();
const emit = (patch) => { snap = { ...snap, ...patch }; listeners.forEach((fn) => fn()); };
const cacheKey = () => `@untiltime/routines_${getOwner()}`;

const normalize = (r) => {
  const active = isTruthy(r.active);
  return {
    ...r, id: isRef(r.id) ? r.id : Number(r.id), active, isMainPage: isTruthy(r.isMainPage), dailyGoalMinutes: Number(r.dailyGoalMinutes) || 0,
    totalAllTimeSeconds: Number(r.totalAllTimeSeconds) || 0, streakDays: Number(r.streakDays) || 0, bestStreakDays: Number(r.bestStreakDays) || 0,
    routineTimesId: Number(r.routineTimesId) || null,
    // Mutlak başlangıç: arka planda geçen süreden etkilenmez, önbellekten de doğru okunur.
    startedAt: active ? Date.now() - (Number(r.totalSeconds) || 0) * 1000 : null,
  };
};
export const isRef = (id) => typeof id === "string" && id.startsWith("r:");
export const elapsed = (r) => (r?.active ? Math.max(0, (Date.now() - r.startedAt) / 1000) : 0);
const find = (id) => (snap.routines || []).find((r) => String(r.id) === String(id));
const store = (routines, extra = {}) => {
  emit({ routines, error: null, ...extra });
  AsyncStorage.setItem(cacheKey(), JSON.stringify(routines)).catch(() => {});
};
const patch = (id, changes) => store((snap.routines || []).map((r) => (String(r.id) === String(id) ? { ...r, ...changes } : r)));

let seq = 0;
const load = async () => {
  await initSession();
  if (owner !== getOwner()) {
    owner = getOwner();
    emit({ routines: null, error: null });
    const cached = await AsyncStorage.getItem(cacheKey()).catch(() => null);
    if (cached && owner === getOwner()) emit({ routines: JSON.parse(cached) });
  }
  const mine = ++seq;
  const forOwner = owner;
  const rev = orderRev;
  try {
    if (await getPendingQueueCount()) await syncPendingData();
    // Gönderilmemiş değişiklik varken sunucu listesi eskidir: ekrandakinin üstüne yazılmaz.
    if (await getPendingQueueCount()) { if (!snap.routines) emit({ error: t("İnternet bağlantınızı kontrol edin.") }); return; }
    const list = await post("getRoutines");
    if (mine !== seq || forOwner !== getOwner() || busyIds.size) return;
    // İstek yoldayken sıra değiştiyse liste eskidir: sıralama bitince yeniden alınır.
    if (dragging || savingOrder) { reloadAfterOrder = true; return; }
    if (rev !== orderRev) { load(); return; }
    if (!Array.isArray(list)) throw new Error(list?.message || t("Rutinler yüklenemedi"));
    const routines = list.map(normalize);
    store(routines);
    // Hatırlatma bildirimleri sunucudaki gün/saat/açık-kapalı ayarına göre yeniden düzenlenir.
    routineReminders.sync(routines);
    routines.forEach((r) => celebrate(`r${r.id}`, r, r.title));
    // Bildirimi kapatılan rutinler listede olmayınca kartları da kapanır.
    reconcileNotifications(routines.filter((r) => r.active && routineNotif.shows(r.id)).map((r) => ({ id: r.id, deviceId: getDeviceKey(), routineTimesId: r.routineTimesId, title: r.title, emoji: r.emoji, startedAtLocal: r.startedAt })));
  } catch (error) {
    if (mine === seq) emit({ error: snap.routines ? null : error.message });
  }
};

// Aynı rutinde aynı anda tek işlem.
const guarded = async (id, fn) => {
  if (busyIds.has(id)) return false;
  busyIds.add(id); emit({ pending: [...busyIds] });
  try { await fn(); return true; } catch (error) { toast(error.message, "err"); return false; } finally { busyIds.delete(id); emit({ pending: [...busyIds] }); }
};
const ok = (res, fallback) => { if (!res?.success) throw new Error(res?.message || res?.error || fallback); return res; };
const said = (res, text) => toast(res.queued ? t("Bağlantı gelince kaydedilecek.") : text, res.queued ? "info" : "ok");

const sortBy = (ids) => {
  // Listede olmayan (yeni) rutin başta kalır: indexOf -1 döner.
  store([...(snap.routines || [])].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)));
};
const afterOrder = () => { if (reloadAfterOrder && !dragging && !savingOrder) { reloadAfterOrder = false; load(); } };

export const routineStore = {
  load,
  find,
  setSorting: (on) => { dragging = on; afterOrder(); },
  // ids: rutinlerin yeni sırası. Önce ekranda; aynı anda tek kayıt gider, bu sırada sıra yine değişirse son hali ardından gönderilir.
  reorder: async (ids) => {
    const before = (snap.routines || []).map((r) => r.id);
    if (!before.length || ids.join() === before.join()) return;
    sortBy(ids);
    orderRev += 1;
    orderDirty = true;
    if (savingOrder) return;
    savingOrder = true;
    const forOwner = owner;
    let saved = before;
    try {
      while (orderDirty && forOwner === owner) {
        orderDirty = false;
        const routineIds = snap.routines.map((r) => r.id);
        const res = ok(await send("reorderRoutines", { routineIds }), t("Sıralama kaydedilemedi."));
        saved = routineIds;
        if (res.queued && !orderDirty) toast(t("Bağlantı gelince kaydedilecek."), "info");
      }
    } catch (error) {
      if (forOwner === owner) sortBy(saved);
      toast(error.message, "err");
    }
    orderDirty = false;
    savingOrder = false;
    orderRev += 1;
    afterOrder();
  },
  toggle: async (id) => {
    const r = find(id);
    if (!r) return;
    const done = await guarded(r.id, async () => {
      if (!r.active) {
        const startedAt = Date.now();
        const res = ok(await send("startRoutineTimes", { routineId: r.id, clientStartedAt: startedAt }), t("Sayaç başlatılamadı."));
        const routineTimesId = Number(res.routineTimesId) || null;
        patch(r.id, { active: true, startedAt, routineTimesId });
        if (!r.local && routineNotif.shows(r.id)) ensureNotificationPermission().then((granted) => {
          if (granted && find(r.id)?.active && routineNotif.shows(r.id)) showTimerNotification({ routineId: r.id, deviceId: getDeviceKey(), routineTimesId, startedAtMs: startedAt, title: r.title, emoji: r.emoji });
        });
      } else {
        const spent = elapsed(r);
        const res = ok(await stopRoutineCore({ routineId: r.id, routineTimesId: r.routineTimesId }), t("Sayaç durdurulamadı."));
        patch(r.id, { active: false, startedAt: null, routineTimesId: null, totalAllTimeSeconds: r.totalAllTimeSeconds + Math.round(spent) });
        hideTimerNotification(r.id);
        said(res, t("{emoji} {time} kaydedildi.", { emoji: r.emoji || "⏱️", time: duration(spent) }));
      }
    });
    if (done) load();
  },
  toggleMain: (id) => {
    const r = find(id);
    return r && guarded(r.id, async () => {
      const res = await send("updateRoutineMainPage", { routineId: r.id });
      if (res.success === false) throw new Error(res.message);
      patch(r.id, { isMainPage: !r.isMainPage });
      said(res, r.isMainPage ? t("Ana sayfadan kaldırıldı.") : t("Ana sayfaya eklendi."));
    });
  },
  remove: (id) => {
    const r = find(id);
    return r ? guarded(r.id, async () => {
      const res = ok(await send("deleteRoutine", { routineId: r.id }), t("Rutin silinemedi."));
      hideTimerNotification(r.id);
      routineNotif.forget(r.id);
      store(snap.routines.filter((x) => x.id !== r.id));
      said(res, t("Rutin silindi."));
    }) : false;
  },
  // Formun kaydı: hata olursa form açık kalsın diye fırlatır.
  // notify: kronometre bildirimde/kilit ekranında görünsün mü (sunucuya gitmez, bu cihazda saklanır).
  save: async (id, payload, notify = true) => {
    const ref = id ? undefined : `r:${generateLocalId()}`;
    const res = ok(id ? await send("updateRoutine", { ...payload, routineId: id }) : await send("saveRoutines", payload, ref), t("Rutin kaydedilemedi."));
    const savedId = id || (res.queued ? ref : Number(res.routineId));
    if (savedId) routineNotif.set(savedId, notify);
    const local = { ...payload, isMainPage: !!payload.isMainPage };
    if (id) patch(id, local);
    else if (res.queued) store([{ ...normalize({ ...local, id: ref }), local: true }, ...(snap.routines || [])]); // sunucu da yeni rutini başa koyar
    said(res, id ? t("Rutin güncellendi.") : t("Rutin oluşturuldu. 🎉"));
    load();
  },
  full: async (id) => {
    try {
      const d = await post("getRoutineId", { routineId: id });
      return d && !d.error ? { ...find(id), ...d } : find(id);
    } catch (error) { return find(id); }
  },
};

// Çevrimdışı oluşturulan rutin sunucuya yazılınca gerçek kimliğini alır (bildirim tercihi de taşınır).
onRefResolved((ref, id) => {
  if (!isRef(ref) || !find(ref)) return;
  routineNotif.set(id, routineNotif.shows(ref));
  routineNotif.forget(ref);
  patch(ref, { id, local: undefined });
});

// Kilit ekranından/bildirimden durdurulan sayaç.
DeviceEventEmitter.addListener(TIMER_STOPPED_FROM_NOTIFICATION_EVENT, ({ routineId }) => {
  if (find(routineId)) patch(routineId, { active: false, startedAt: null, routineTimesId: null });
  load();
});

export const useRoutines = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => snap);

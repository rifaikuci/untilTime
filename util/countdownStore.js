import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { post, send } from "./api";
import { parseStamp } from "./countdowns";
import { countdownReminders } from "./countdownReminders";
import { generateLocalId } from "./localId";
import { getOwner, initSession } from "./session";
import { getPendingQueueCount, onRefResolved, resolveRefs, syncPendingData } from "./syncService";
import { toast } from "./toast";
import { t } from "./i18n";

// Geri sayımlar. Son liste hesap başına saklanır: çevrimdışı da açılır, eklenir, düzenlenir, silinir.
// öğe: { id, title, emoji, color, targetDate, repeatYearly, reminderEnabled, note, createdAt, ref }
const EMPTY = { items: null, error: null, selectedId: null };
let snap = EMPTY;
let owner = null;
let version = 0; // her yerel değişiklikte artar: eski sunucu yanıtı yeni değişikliği ezmez
let inflight = 0;
let reload = false;
const busy = new Set();
const listeners = new Set();
const cacheKey = () => `@untiltime/countdowns_${getOwner()}`;
const selectedKey = () => `@untiltime/countdown_selected_${getOwner()}`;

// Liste her değişince geri sayım hatırlatmaları yeniden düzenlenir.
const emit = (patch) => { snap = { ...snap, ...patch }; listeners.forEach((fn) => fn()); if (patch.items) countdownReminders.syncSoon(snap.items); };
const normalize = (r) => ({
  id: Number(r.id), title: r.title || t("Etkinlik"), emoji: r.emoji || "📅", color: /^#[0-9a-f]{6}$/i.test(r.color || "") ? r.color : "#6366F1",
  note: r.note || "", repeatYearly: Number(r.repeatYearly) === 1, reminderEnabled: Number(r.reminderEnabled) === 1, targetDate: r.targetDate, createdAt: r.createdAt,
});
const persist = () => { if (owner === getOwner()) AsyncStorage.setItem(cacheKey(), JSON.stringify(snap.items || [])).catch(() => {}); };
const setItems = (items) => { version += 1; emit({ items }); persist(); };
const same = (x, id) => x.id === id || (x.ref && x.ref === id);
const find = (id) => (snap.items || []).find((x) => same(x, id));
const patch = (id, changes) => setItems((snap.items || []).map((x) => (same(x, id) ? { ...x, ...changes } : x)));

let seq = 0;
const load = async () => {
  await initSession();
  if (owner !== getOwner()) {
    owner = getOwner();
    const forOwner = owner;
    emit({ ...EMPTY });
    const [raw, selected] = await Promise.all([AsyncStorage.getItem(cacheKey()), AsyncStorage.getItem(selectedKey())]).catch(() => [null, null]);
    if (forOwner !== getOwner()) return;
    let cached = null;
    try { cached = JSON.parse(raw || "null"); emit({ selectedId: JSON.parse(selected || "null") }); } catch (error) { console.warn("Geri sayım önbelleği okunamadı:", error); }
    if (cached) {
      const { ids } = await resolveRefs({ ids: cached.map((x) => x.id) });
      if (forOwner !== getOwner()) return;
      if (!snap.items) emit({ items: cached.map((x, i) => ({ ...x, id: ids[i] })) });
    }
  }
  const mine = ++seq;
  const forOwner = owner;
  try {
    if (await getPendingQueueCount()) await syncPendingData();
    // Gönderilmemiş değişiklik varken sunucu listesi eskidir: ekrandakinin üstüne yazılmaz.
    if (await getPendingQueueCount()) { if (mine === seq && !snap.items) emit({ error: t("İnternet bağlantınızı kontrol edin.") }); return; }
    if (inflight) { reload = true; return; }
    const before = version;
    const res = await post("getCountdowns");
    if (mine !== seq || forOwner !== getOwner()) return;
    if (!res.success) throw new Error(res.message || t("Geri sayımlar alınamadı."));
    if (inflight || before !== version) { reload = true; settle(); return; }
    const refs = Object.fromEntries((snap.items || []).filter((x) => x.ref).map((x) => [x.id, x.ref]));
    emit({ items: (res.data || []).map(normalize).filter((x) => parseStamp(x.targetDate)).map((x) => (refs[x.id] ? { ...x, ref: refs[x.id] } : x)), error: null });
    persist();
  } catch (error) {
    if (mine === seq) emit({ error: snap.items ? null : error.message });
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

export const countdownStore = {
  load,
  find,
  // Büyük gösterilecek olan; null: en yakını.
  select: (id) => {
    emit({ selectedId: id });
    AsyncStorage.setItem(selectedKey(), JSON.stringify(id)).catch(() => {});
  },
  // Formun kaydı: hata olursa form açık kalsın diye fırlatır.
  save: async (id, payload) => {
    const forOwner = owner;
    const local = { ...payload, repeatYearly: !!payload.repeatYearly, reminderEnabled: !!payload.reminderEnabled };
    if (id) {
      const res = await write("updateCountdown", { ...payload, countdownId: find(id)?.id ?? id });
      if (forOwner === owner) patch(id, { ...local, ...(res.data ? normalize(res.data) : {}) });
      said(res, t("Geri sayım güncellendi."));
      return;
    }
    const ref = `c:${generateLocalId()}`;
    const res = await write("saveCountdown", payload, ref);
    if (forOwner !== owner) return;
    const now = new Date();
    const createdAt = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace("T", " ");
    setItems([...(snap.items || []), { ...local, createdAt, ...(res.data ? normalize(res.data) : { id: ref }), ref }]);
    said(res, t("Geri sayım eklendi. ⏳"));
  },
  remove: async (id) => {
    const item = find(id);
    if (!item || busy.has(item.id)) return false;
    const forOwner = owner;
    busy.add(item.id);
    try {
      const res = await write("deleteCountdown", { countdownId: item.id });
      if (forOwner === owner) setItems((snap.items || []).filter((x) => !same(x, id)));
      said(res, t("Geri sayım silindi."));
      return true;
    } catch (error) { toast(error.message, "err"); return false; } finally { busy.delete(item.id); }
  },
};

// Çevrimdışı eklenen geri sayım sunucuya yazılınca gerçek kimliğini alır.
onRefResolved((ref, id) => {
  if (!find(ref)) return;
  patch(ref, { id, ref });
  if (snap.selectedId === ref) countdownStore.select(id);
});

export const useCountdowns = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => snap);

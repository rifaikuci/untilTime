import AsyncStorage from "@react-native-async-storage/async-storage";
import createWebClient from "../webClient";
import { generateLocalId } from "./localId";
import { getOwner, initSession } from "./session";

const QUEUE_KEY = "@untiltime/pending_actions";

const isNetworkError = (error) => !error?.response;

const isAlreadyAppliedResponse = (data) => {
  if (!data || data.success !== false) return false;
  if (data.code === "notRunning") return true;
  const message = (data.message || "").toLowerCase();
  return (
    message.includes("zaten çalışıyor") ||
    message.includes("zaten durmuş") ||
    message.includes("bulunamadı")
  );
};

const loadQueue = async () => {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (error) {
    console.error("Pending queue okunamadı:", error);
    return [];
  }
};

const persistQueue = async (queue) => {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
};

// Oku-değiştir-yaz adımları sıraya girer: art arda gelen kayıtlar birbirini ezmez.
let queueLock = Promise.resolve();
const editQueue = (fn) => {
  const run = queueLock.then(async () => persistQueue(fn(await loadQueue())));
  queueLock = run.catch(() => {});
  return run;
};

// Çevrimdışı oluşturulan kayıtların geçici kimliği → sunucudaki kimliği.
// Kuyruktaki sonraki işlemler (işaretle, düzenle, sil) gönderilirken gerçek kimliğe çevrilir.
const REFS_KEY = "@untiltime/queue_refs";
const MAX_REFS = 200;
let refs = null;
const refListeners = new Set();
export const onRefResolved = (fn) => { refListeners.add(fn); return () => refListeners.delete(fn); };
const loadRefs = async () => {
  if (!refs) {
    let saved = {};
    try { saved = JSON.parse((await AsyncStorage.getItem(REFS_KEY)) || "{}"); } catch (error) { console.warn("Kayıt eşlemesi okunamadı:", error); }
    refs = refs || saved;
  }
  return refs;
};
const rememberRef = async (ref, id) => {
  await loadRefs();
  refs = Object.fromEntries([...Object.entries(refs), [ref, id]].slice(-MAX_REFS));
  await AsyncStorage.setItem(REFS_KEY, JSON.stringify(refs));
  refListeners.forEach((fn) => fn(ref, id));
};
export const resolveRefs = async (payload) => {
  const map = await loadRefs();
  const real = (v) => (typeof v === "string" && map[v] ? map[v] : Array.isArray(v) ? v.map(real) : v);
  return Object.fromEntries(Object.entries(payload || {}).map(([k, v]) => [k, real(v)]));
};

// ref: bu işlem yeni kayıt oluşturuyorsa kaydın geçici kimliği.
export const enqueueAction = async (method, payload, ref) => {
  await initSession();
  const action = { id: generateLocalId(), owner: getOwner(), method, payload, ref, createdAt: Date.now() };
  await editQueue((queue) => [...queue, action]);
  // Belki bağlantı aslında var ama tek bir istek başarısız oldu - fırsatçı şekilde hemen dene.
  syncPendingData();
};

// Sunucuya ulaşılamadı ya da oturum kapandı: kayıt kuyrukta kalır. Diğer hatalar kalıcıdır.
export const isRetryableError = (error) => !error?.response || error.response.status >= 500 || [401, 429].includes(error.response.status);

// Yalnızca şu anki hesabın kayıtları, sırayla gönderilir.
let running = null;
export const syncPendingData = () => {
  running = running || (async () => {
    let synced = 0;
    try {
      await initSession();
      const webClient = await createWebClient();
      for (;;) {
        const owner = getOwner();
        const action = (await loadQueue()).find((a) => (a.owner || "guest") === owner);
        if (!action) break;
        try {
          const response = await webClient.post("", { method: action.method, ...(await resolveRefs(action.payload)) });
          // Yeni kaydın kimliği: data.id (görev, alışkanlık, geri sayım) ya da routineId (rutin).
          const newId = Number(response?.data?.data?.id || response?.data?.routineId);
          if (action.ref && response?.data?.success && newId) await rememberRef(action.ref, newId);
          if (response?.data?.success === false && !isAlreadyAppliedResponse(response.data)) {
            console.warn("Pending action reddedildi, atlanıyor:", action.method, response.data);
          }
        } catch (error) {
          if (isRetryableError(error)) break;
          console.warn("Pending action hata verdi, atlanıyor:", action.method, error?.message);
        }
        await editQueue((queue) => queue.filter((a) => a.id !== action.id));
        synced += 1;
      }
      return { synced, pending: await getPendingQueueCount() };
    } finally {
      running = null;
    }
  })();
  return running;
};

export const getPendingQueueCount = async () => {
  const owner = getOwner();
  return (await loadQueue()).filter((a) => (a.owner || "guest") === owner).length;
};

const sendRoutineToApi = async (payload) => {
  const webClient = await createWebClient();
  const response = await webClient.post("", {
    method: "saveRoutines",
    ...payload,
  });

  return response?.data || { success: true };
};

export const addRoutineOfflineFirst = async (routinePayload) => {
  try {
    const data = await sendRoutineToApi(routinePayload);
    return { success: !!data?.success, isOffline: false, data, reason: "sent" };
  } catch (error) {
    if (isNetworkError(error)) {
      await enqueueAction("saveRoutines", routinePayload);
      return { success: true, isOffline: true, reason: "offline" };
    }

    throw error;
  }
};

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

export const enqueueAction = async (method, payload) => {
  await initSession();
  const queue = await loadQueue();
  queue.push({ id: generateLocalId(), owner: getOwner(), method, payload, createdAt: Date.now() });
  await persistQueue(queue);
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
          const response = await webClient.post("", { method: action.method, ...action.payload });
          if (response?.data?.success === false && !isAlreadyAppliedResponse(response.data)) {
            console.warn("Pending action reddedildi, atlanıyor:", action.method, response.data);
          }
        } catch (error) {
          if (isRetryableError(error)) break;
          console.warn("Pending action hata verdi, atlanıyor:", action.method, error?.message);
        }
        await persistQueue((await loadQueue()).filter((a) => a.id !== action.id));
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

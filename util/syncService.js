import AsyncStorage from "@react-native-async-storage/async-storage";
import createWebClient from "../webClient";
import { generateLocalId } from "./localId";

const QUEUE_KEY = "@untiltime/pending_actions";

const isNetworkError = (error) => !error?.response;

const isAlreadyAppliedResponse = (data) => {
  if (!data || data.success !== false) return false;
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
  const queue = await loadQueue();
  queue.push({ id: generateLocalId(), method, payload, createdAt: Date.now() });
  await persistQueue(queue);
  // Belki bağlantı aslında var ama tek bir istek başarısız oldu - fırsatçı şekilde hemen dene.
  syncPendingData();
};

let isSyncing = false;

export const syncPendingData = async () => {
  if (isSyncing) return { synced: 0, pending: (await loadQueue()).length };
  isSyncing = true;

  let synced = 0;
  try {
    let queue = await loadQueue();
    const webClient = await createWebClient();

    while (queue.length > 0) {
      const action = queue[0];
      try {
        const response = await webClient.post("", {
          method: action.method,
          ...action.payload,
        });

        if (response?.data?.success === false && !isAlreadyAppliedResponse(response.data)) {
          console.warn("Pending action reddedildi, atlanıyor:", action.method, response.data);
        }

        queue = queue.slice(1);
        await persistQueue(queue);
        synced += 1;
      } catch (error) {
        if (isNetworkError(error)) {
          break; // hâlâ offline, kalanları bir sonraki denemeye bırak
        }
        console.error("Pending action hata verdi, atlanıyor:", action.method, error);
        queue = queue.slice(1);
        await persistQueue(queue);
      }
    }

    return { synced, pending: queue.length };
  } finally {
    isSyncing = false;
  }
};

export const getPendingQueueCount = async () => (await loadQueue()).length;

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

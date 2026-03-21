import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import createWebClient from "../webClient";
import { USE_DUMMY_DATA, DummyAPI } from "./dummyData";

const PENDING_ROUTINES_KEY = "@untiltime/pending_routines";

const createLocalId = () => `local_${Date.now()}_${Math.floor(Math.random() * 100000)}`;

const isNetworkError = (error) => !error?.response;

export const isOnline = async () => {
  try {
    const state = await NetInfo.fetch();
    // iOS simulators may return `isInternetReachable: null` for a short time.
    if (!state?.isConnected) return false;
    return state.isInternetReachable !== false;
  } catch (error) {
    console.warn("NetInfo fetch failed, assuming offline:", error?.message || error);
    return false;
  }
};

const loadPendingRoutines = async () => {
  const raw = await AsyncStorage.getItem(PENDING_ROUTINES_KEY);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const savePendingRoutines = async (queue) => {
  await AsyncStorage.setItem(PENDING_ROUTINES_KEY, JSON.stringify(queue));
};

const queueRoutine = async (routinePayload) => {
  const queue = await loadPendingRoutines();
  const queuedItem = {
    id: createLocalId(),
    payload: routinePayload,
    createdAt: new Date().toISOString(),
  };

  queue.push(queuedItem);
  await savePendingRoutines(queue);

  return queuedItem;
};

const sendRoutineToApi = async (payload) => {
  const webClient = await createWebClient();
  const response = await webClient.post("", {
    method: "addRoutine",
    ...payload,
  });

  return response?.data || { success: true };
};

export const addRoutineOfflineFirst = async (routinePayload) => {
  if (USE_DUMMY_DATA) {
    const result = await DummyAPI.saveRoutine(
      routinePayload.title,
      routinePayload.isMainPage,
      routinePayload,
    );

    return { success: !!result?.success, isOffline: false, data: result };
  }

  const online = await isOnline();

  if (!online) {
    await queueRoutine(routinePayload);
    return { success: true, isOffline: true, queued: true };
  }

  try {
    const data = await sendRoutineToApi(routinePayload);
    return { success: !!data?.success, isOffline: false, data };
  } catch (error) {
    if (isNetworkError(error)) {
      await queueRoutine(routinePayload);
      return { success: true, isOffline: true, queued: true };
    }

    throw error;
  }
};

export const syncPendingData = async () => {
  if (USE_DUMMY_DATA) return { synced: 0, pending: 0 };

  const online = await isOnline();
  if (!online) {
    const pending = await loadPendingRoutines();
    return { synced: 0, pending: pending.length };
  }

  const queue = await loadPendingRoutines();
  if (queue.length === 0) return { synced: 0, pending: 0 };

  const stillPending = [];
  let syncedCount = 0;

  for (const item of queue) {
    try {
      const data = await sendRoutineToApi(item.payload);
      if (data?.success) {
        syncedCount += 1;
      } else {
        stillPending.push(item);
      }
    } catch (error) {
      stillPending.push(item);
    }
  }

  await savePendingRoutines(stillPending);
  return { synced: syncedCount, pending: stillPending.length };
};

export const getPendingQueueCount = async () => {
  const queue = await loadPendingRoutines();
  return queue.length;
};


import createWebClient from "../webClient";

const isNetworkError = (error) => !error?.response;

const sendRoutineToApi = async (payload) => {
  const webClient = await createWebClient();
  debugger;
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
      return { success: false, isOffline: true, reason: "offline" };
    }

    throw error;
  }
};

export const syncPendingData = async () => ({ synced: 0, pending: 0 });

export const getPendingQueueCount = async () => 0;

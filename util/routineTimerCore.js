import createWebClient from "../webClient";
import { enqueueAction } from "./syncService";

const isNetworkError = (error) => !error?.response;

// React'e bağımlı olmayan durdurma çekirdeği: hem useTimerActions.handleSave hem de
// bildirimin "Durdur" aksiyonu (component ağacı dışında, arka planda/uygulama kapalıyken
// tetiklenebilir) aynı network+offline-kuyruk mantığını paylaşsın diye ayrı bir dosyada.
// timerActions.js ve timerNotifications.js birbirini import etmesin diye (circular import)
// bilerek ayrı tutuldu.
export const stopRoutineCore = async ({ routineId, deviceId, routineTimesId }) => {
  const clientEndedAt = Date.now();
  const payload = {
    routineId,
    deviceId,
    routineTimesId: typeof routineTimesId === "number" ? routineTimesId : 0,
    clientEndedAt,
  };

  try {
    const webClient = await createWebClient();
    await webClient.post("", { method: "finishRoutineTimes", ...payload });
  } catch (error) {
    if (isNetworkError(error)) {
      await enqueueAction("finishRoutineTimes", payload);
    } else {
      console.error("finishRoutineTimes hatası:", error);
    }
  }
};

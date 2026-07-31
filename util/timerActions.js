import { useCallback } from "react";
import createWebClient from "../webClient";
import { enqueueAction } from "./syncService";
import { generateLocalId } from "./localId";
import { stopRoutineCore } from "./routineTimerCore";
import { ensureNotificationPermission, showTimerNotification, hideTimerNotification } from "./timerNotifications";

const isNetworkError = (error) => !error?.response;

export { stopRoutineCore };

// Home, FullRoutine ve DetailRoutine ekranlarının ortak start/stop mantığı.
// deviceId: mevcut cihazın backend id'si (fetchData tamamlanınca dolar).
// patchItem: (routineId, patch) => void - ilgili ekranın rutin state'ini günceller.
export const useTimerActions = (deviceId, patchItem) => {
  const handlePlay = useCallback(async (item) => {
    const clientStartedAt = Date.now();

    // Bağlantı olsun olmasın, dokunuşun anında bir etkisi olsun.
    // startedAtLocal sayesinde geçen süre her yerde "şimdi - başlangıç" ile hesaplanır,
    // sunucudan gelecek bir cevaba bağlı kalmaz.
    patchItem(item.id, {
      active: true,
      routineTimesId: item.routineTimesId ?? `local:${generateLocalId()}`,
      totalSeconds: Number(item.totalSeconds || 0),
      startedAtLocal: clientStartedAt,
    });

    // Bildirim izni yoksa/istenmezse zamanlayıcı uygulama içinde normal çalışmaya devam eder,
    // bu adım sessizce atlanır (showTimerNotification kendi hatalarını yutar).
    ensureNotificationPermission().then((granted) => {
      if (!granted) return;
      showTimerNotification({
        routineId: item.id,
        deviceId,
        routineTimesId: item.routineTimesId,
        startedAtMs: clientStartedAt,
        title: item.title,
        emoji: item.emoji,
      });
    });

    const payload = {
      routineId: item.id,
      deviceId,
      clientStartedAt,
    };

    try {
      const webClient = await createWebClient();
      const response = await webClient.post("", { method: "startRoutineTimes", ...payload });

      if (response?.data?.success && response.data.routineTimesId) {
        patchItem(item.id, { routineTimesId: response.data.routineTimesId });
      }
    } catch (error) {
      if (isNetworkError(error)) {
        await enqueueAction("startRoutineTimes", payload);
      } else {
        console.error("startRoutineTimes hatası:", error);
      }
    }
  }, [deviceId, patchItem]);

  const handleSave = useCallback(async (item) => {
    patchItem(item.id, { totalSeconds: 0, active: false, routineTimesId: null, startedAtLocal: null });

    hideTimerNotification(item.id);

    // Henüz sunucuya ulaşmamış (offline başlatılmış) bir sayaç için "local:" id gönderilemez;
    // backend routineId üzerinden açık sayacı zaten fallback olarak buluyor (stopRoutineCore bunu yönetir).
    await stopRoutineCore({ routineId: item.id, deviceId, routineTimesId: item.routineTimesId });
  }, [deviceId, patchItem]);

  return { handlePlay, handleSave };
};

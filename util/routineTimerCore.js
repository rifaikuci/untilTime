import { send } from "./api";

// Sayacı durdurur (ekran ve bildirim düğmesi ortak). Kimliği bilinmeyen (çevrimdışı başlatılmış) sayaç için 0: API açık olanı bulur.
export const stopRoutineCore = ({ routineId, routineTimesId }) =>
  // Çevrimdışı oluşturulan rutinin geçici kimliği ("r:…") olduğu gibi gider: kuyruk gönderirken gerçek kimliğe çevirir.
  send("finishRoutineTimes", { routineId: typeof routineId === "string" && routineId.startsWith("r:") ? routineId : Number(routineId), routineTimesId: Number(routineTimesId) || 0, clientEndedAt: Date.now() });

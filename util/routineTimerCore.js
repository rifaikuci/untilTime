import { send } from "./api";

// Sayacı durdurur (ekran ve bildirim düğmesi ortak). Kimliği bilinmeyen (çevrimdışı başlatılmış) sayaç için 0: API açık olanı bulur.
export const stopRoutineCore = ({ routineId, routineTimesId }) =>
  send("finishRoutineTimes", { routineId: Number(routineId), routineTimesId: Number(routineTimesId) || 0, clientEndedAt: Date.now() });

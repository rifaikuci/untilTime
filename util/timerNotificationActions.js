import { DeviceEventEmitter, Platform } from "react-native";
import { handlePomodoroAction } from "./pomodoroNotifications";
import { handleRoutineAction } from "./timerNotifications";

// Android pomodoro/rutin bildirim düğmeleri (TimerNotificationModule.kt). Uygulama süreci ayaktaysa olay olarak gelir,
// değilse index.js'teki headless görev aynı işleyiciyi çağırır. payload: { kind: "pomodoro"|"routine", action, routineId? }
export const handleTimerNotificationAction = async (payload = {}) => {
  if (payload.kind === "routine") await handleRoutineAction(payload);
  else await handlePomodoroAction(payload);
};

// index.js'te açıkça çağrılır: Metro'nun inlineRequires'ı yüzünden modül seviyesindeki bir dinleyici,
// modülden bir şey kullanılana kadar hiç kaydedilmez (düğmeler bu yüzden çalışmıyordu).
let registered = false;
export const registerTimerNotificationActions = () => {
  if (registered || Platform.OS !== "android") return;
  registered = true;
  DeviceEventEmitter.addListener("TimerNotificationAction", handleTimerNotificationAction);
};

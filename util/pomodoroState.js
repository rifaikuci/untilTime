import AsyncStorage from "@react-native-async-storage/async-storage";

// usePomodoroTimer.js (React hook) ve pomodoroNotifications.js (bildirim aksiyonu, component
// ağacı dışında/arka planda tetiklenebilir) bu persist edilmiş durumu ortak kullanır. Ayrı bir
// dosyada tutulması bilinçli: iki dosya birbirini import ederse (usePomodoroTimer bildirim
// göstermek için pomodoroNotifications'ı, pomodoroNotifications da durumu okumak için
// usePomodoroTimer'ı import etmek zorunda kalırdı) circular import oluşurdu - routineTimerCore.js
// ile timerActions.js/timerNotifications.js arasındaki ayrımın aynısı.
export const POMODORO_STATE_KEY = "@untiltime/pomodoro_state";
export const POMODORO_STATE_CHANGED_EVENT = "pomodoroStateChangedFromNotification";

export const readPersistedPomodoroState = async () => {
  try {
    const raw = await AsyncStorage.getItem(POMODORO_STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.warn("Pomodoro durumu okunamadı:", error);
    return null;
  }
};

export const writePersistedPomodoroState = async (state) => {
  try {
    if (!state) {
      await AsyncStorage.removeItem(POMODORO_STATE_KEY);
    } else {
      await AsyncStorage.setItem(POMODORO_STATE_KEY, JSON.stringify(state));
    }
  } catch (error) {
    console.warn("Pomodoro durumu yazılamadı:", error);
  }
};

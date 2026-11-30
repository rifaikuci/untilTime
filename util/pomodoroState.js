import AsyncStorage from "@react-native-async-storage/async-storage";

export const POMODORO_STATE_KEY = "@untiltime/pomodoro_state";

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

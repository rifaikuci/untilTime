import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeModules, Platform } from "react-native";

// Android pomodoro/rutin bildirimlerindeki sayacın rengi: uygulamada seçili renk (Görünüm → renk, ThemeContext).
export const accentColor = async () => {
  try {
    const accent = JSON.parse((await AsyncStorage.getItem("@untiltime/appearance")) || "null")?.accent;
    if (/^#[0-9a-f]{6}$/i.test(accent || "")) return accent;
  } catch (error) {}
  return "#FF6B6B";
};

// iOS: Live Activity sayacı da aynı renkte (LiveActivityModule.setAccentColor; açık kartlar hemen güncellenir).
export const syncLiveActivityAccent = async () => {
  const module = NativeModules.LiveActivityModule;
  if (Platform.OS !== "ios" || !module?.setAccentColor) return;
  try { await module.setAccentColor(await accentColor()); } catch (error) {}
};

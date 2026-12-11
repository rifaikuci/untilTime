import { NativeModules } from "react-native";

// Tik-tak sesi uygulamanın kendi ses sistemiyle çalar (iOS: ios/untilTime/TickPlayer.swift, Android: TickPlayerModule.kt).
// Sesler web'deki sentezden (assets/js/tick-sounds.js) kaydedildi: scripts/ticks/. Web sayfası ses çalmaz, çünkü
// iOS'ta web sayfalarında ses kapalı olabiliyor (iOS 27.2'de Safari'de bile AudioContext ve <audio> çalışmadı).
// Ses düzeyi web'deki gibi algısaldır: sürgüdeki değerin karesi (native tarafta uygulanır).
const Native = NativeModules.TickPlayer;

export const tickPlayer = {
  // endsAt: odağın bittiği an (ms). Vuruşlar bitişe tam saniye kala çalar; çift saniyede "tik", tekte "tak" (web ile aynı).
  start: (sound, volume, endsAt) => Native?.start(String(sound || "clock"), Number(volume) || 0.6, Number(endsAt) || 0),
  stop: () => Native?.stop(),
  preview: (sound, volume) => Native?.preview(String(sound || "clock"), Number(volume) || 0.6),
};

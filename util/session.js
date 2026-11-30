import { DeviceEventEmitter, NativeModules, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DeviceInfo from "react-native-device-info";
import { API_BASE } from "./config";
import { getLang } from "./i18n";

// Oturumun tek kaynağı: API istemcisi, pomodoro ve kuyruk buradan okur (React ağacının dışında da çalışırlar).
export const AUTH_SESSION_KEY = "@untiltime/auth_session";
export const SESSION_EXPIRED_EVENT = "sessionExpired";
const EPOCH_KEY = "@untiltime/api_epoch";
const EPOCH = "2026-11-own-api";

let session = null;
let deviceKey = "";
let ready = null;

const pushNativeContext = () => {
  if (Platform.OS !== "ios") return;
  NativeModules.LiveActivityModule?.setApiContext?.(API_BASE, deviceKey, session?.token || "", getLang());
};

export const initSession = () => {
  ready = ready || (async () => {
    deviceKey = await DeviceInfo.getUniqueId();
    try {
      // Eski API'ye ait oturum, kuyruk ve sayaçlar yeni API'de başka kayıtlara denk gelebilir: bir kez temizlenir.
      if ((await AsyncStorage.getItem(EPOCH_KEY)) !== EPOCH) {
        await AsyncStorage.multiRemove([
          AUTH_SESSION_KEY, "@untiltime/pending_actions", "@untiltime/pomodoro_state",
          "@untiltime/active_timers", "@untiltime/backend_device_id",
        ]);
        await AsyncStorage.setItem(EPOCH_KEY, EPOCH);
      }
      const parsed = JSON.parse((await AsyncStorage.getItem(AUTH_SESSION_KEY)) || "null");
      if (parsed?.user && parsed?.token) session = parsed;
    } catch (error) {
      session = null;
    }
    pushNativeContext();
  })();
  return ready;
};

export const getSession = () => session;
export const getToken = () => session?.token || "";
export const getDeviceKey = () => deviceKey;
// Kuyruktaki ve sayaçtaki kayıtların sahibi; başka hesaba ya da misafire yazılmasını önler.
export const getOwner = () => (session?.user?.id ? `u${session.user.id}` : "guest");
export const refreshNativeContext = pushNativeContext;

export const setSession = async (next) => {
  session = next?.user && next?.token ? next : null;
  pushNativeContext();
  if (session) await AsyncStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
  else await AsyncStorage.removeItem(AUTH_SESSION_KEY);
};

export const notifySessionExpired = () => DeviceEventEmitter.emit(SESSION_EXPIRED_EVENT);

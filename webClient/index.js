import axios from "axios";
import { Platform } from "react-native";
import DeviceInfo from "react-native-device-info";
import { API_BASE } from "../util/config";
import { getDeviceKey, getToken, initSession, notifySessionExpired } from "../util/session";
import { getLang } from "../util/i18n";

let client = null;

// Veriler hesaba aittir: "auth-token" varsa hesap, yoksa bu cihaz (device-id). İstekteki userId'ye API güvenmez.
const createWebClient = async () => {
  await initSession();
  if (client) return client;

  client = axios.create({ baseURL: API_BASE, timeout: 12000, headers: { "Content-Type": "application/json" } });

  client.interceptors.request.use((config) => {
    const token = getToken();
    config.utToken = token;
    config.headers.set({
      "device-id": getDeviceKey(),
      "device-key": getDeviceKey(),
      "app-version": DeviceInfo.getVersion(),
      platform: Platform.OS,
      "platform-version": DeviceInfo.getSystemVersion(),
      "brand-model": `${DeviceInfo.getBrand()}-${DeviceInfo.getModel()}`,
      "app-language": getLang(),
      "notifications-enabled": "1",
      ...(token ? { "auth-token": token } : {}),
    });
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    (error) => {
      const { response, config } = error;
      // Yalnızca hâlâ geçerli sayılan anahtar için: bu sırada yeniden giriş yapıldıysa yeni oturum kapatılmaz.
      if (response?.status === 401 && response.data?.code === "sessionExpired" && config?.utToken && config.utToken === getToken()) {
        notifySessionExpired();
      }
      return Promise.reject(error);
    }
  );
  return client;
};

export const resetWebClient = () => { client = null; };

export default createWebClient;

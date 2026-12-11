import AsyncStorage from "@react-native-async-storage/async-storage";
import { post } from "./api";

// Uygulama geneli ayarlar (API: getAppConfig, yönetim panelinden değişir). Son bilinen değer saklanır:
// çevrimdışıyken de hatırlatmalar son seçilen tarzla kurulur.
const KEY = "@untiltime/app_config";
const DEFAULTS = { reminderStyle: "fun" };
let config = null;
let fetchedAt = 0;

const load = async () => {
  if (config) return config;
  try { config = { ...DEFAULTS, ...JSON.parse((await AsyncStorage.getItem(KEY)) || "{}") }; } catch (e) { config = { ...DEFAULTS }; }
  return config;
};

export const appConfig = {
  // En fazla 10 dakikada bir sunucudan tazelenir.
  get: async () => {
    await load();
    if (Date.now() - fetchedAt > 10 * 60 * 1000) {
      try {
        const res = await post("getAppConfig");
        if (res?.success && res.data) {
          config = { ...DEFAULTS, ...res.data };
          fetchedAt = Date.now();
          AsyncStorage.setItem(KEY, JSON.stringify(config)).catch(() => {});
        }
      } catch (e) { /* çevrimdışı: son bilinen değer */ }
    }
    return config;
  },
};

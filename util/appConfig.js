import AsyncStorage from "@react-native-async-storage/async-storage";
import { post } from "./api";
import { getLang } from "./i18n";

// Uygulama geneli ayarlar (API: getAppConfig, yönetim panelinden değişir):
//  reminderStyle: "fun" | "standard"
//  messages: hatırlatma cümleleri, türe göre (routine, task_many, task_one, task_overdue, task_overdue_only), messagesLang dilinde
//  release: { latest, force, url, notes } bu platformun en son sürümü (yönetim → Uygulama; bkz. appUpdate)
//  links: Diğer → Bağlantılar kartı [{ type, label, custom, value, url, icon }] (yönetim → Bağlantılar); null: sunucu göndermedi
// Son bilinen değer saklanır: çevrimdışıyken de hatırlatmalar son alınan tarz ve cümlelerle kurulur.
const KEY = "@untiltime/app_config";
const DEFAULTS = { reminderStyle: "fun", messages: null, messagesLang: null, links: null, release: null };
const TTL = 10 * 60 * 1000;
let config = null;
let fetchedAt = 0;
let fetchedLang = null;

const load = async () => {
  if (config) return config;
  try { config = { ...DEFAULTS, ...JSON.parse((await AsyncStorage.getItem(KEY)) || "{}") }; } catch (e) { config = { ...DEFAULTS }; }
  return config;
};

export const appConfig = {
  // Ağa çıkmadan son bilinen değer (ekran hemen açılsın diye).
  cached: () => load(),
  // En fazla 10 dakikada bir (dil değişince hemen) sunucudan tazelenir.
  get: async () => {
    await load();
    const lang = getLang();
    if (Date.now() - fetchedAt > TTL || fetchedLang !== lang) {
      try {
        const res = await post("getAppConfig", { lang });
        if (res?.success && res.data) {
          // Sunucu cümle göndermezse (tablo yok) saklı cümleler bırakılmaz: uygulamadaki liste kullanılır.
          config = { ...DEFAULTS, ...res.data };
          fetchedAt = Date.now();
          fetchedLang = lang;
          AsyncStorage.setItem(KEY, JSON.stringify(config)).catch(() => {});
        }
      } catch (e) { /* çevrimdışı: son bilinen değer */ }
    }
    return config;
  },
};

import { NativeModules, Platform, TurboModuleRegistry } from "react-native";

// Geliştirme sürümü bilgisayardaki yerel API'ye bağlanır (denemeler canlıya kayıt yazmasın), yayın sürümü canlıya.
// Bilgisayarın adresi, uygulamanın kodu Metro'dan indirdiği adresten alınır: simülatörde "localhost",
// gerçek telefonda bilgisayarın ağ adresi (örn. "192.168.1.103"). Telefon ile bilgisayar aynı Wi-Fi'da olmalı.
const fallbackHost = () => (Platform.OS === "android" ? "10.0.2.2" : "localhost");

const devHost = () => {
  try {
    // Kodun indirildiği adres, örn. "http://192.168.1.103:8081/index.bundle?..." (dosyadan yüklendiyse "file://...").
    const source = TurboModuleRegistry.get("SourceCode") || NativeModules.SourceCode;
    const scriptURL = source?.getConstants?.().scriptURL || source?.scriptURL || "";
    const host = scriptURL.match(/^https?:\/\/([^/:]+)/)?.[1];
    // Android'de "localhost" adb reverse ile Metro'ya gider ama Apache'ye gitmez; emülatörde bilgisayar 10.0.2.2'dir.
    if (!host || host === "localhost" || host === "127.0.0.1") return fallbackHost();
    return host;
  } catch (error) {
    return fallbackHost();
  }
};

export const API_BASE = __DEV__
  ? `http://${devHost()}/untiltime/management/api/`
  : "https://untiltime.app/management/api/";

import { Platform } from "react-native";

// Geliştirme sürümü bilgisayardaki yerel API'ye bağlanır (denemeler canlıya kayıt yazmasın), yayın sürümü canlıya.
// Gerçek telefonda denerken LOCAL_HOST'a bilgisayarın ağ adresi yazılır (örn. "192.168.1.43").
const LOCAL_HOST = Platform.OS === "android" ? "10.0.2.2" : "localhost";

export const API_BASE = __DEV__
  ? `http://${LOCAL_HOST}/untiltime/management/api/`
  : "https://untiltime.app/management/api/";

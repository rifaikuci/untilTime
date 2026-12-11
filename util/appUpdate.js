import { useSyncExternalStore } from "react";
import { Linking, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DeviceInfo from "react-native-device-info";
import { appConfig } from "./appConfig";

// Sürüm ve güncelleme (yönetim → Uygulama; getAppConfig → release: { latest, force, url, notes }).
// Karşılaştırma burada, uygulamanın kendi sürümüyle yapılır: saklanan ayar güncellemeden sonra da doğru kalır.
//  force: en son sürümden eskiyse kapatılamayan pencere (internetsiz de, son bilinen ayarla).
//  soft: en son sürümden eskiyse "Sonra" ile kapatılabilen pencere, her yeni sürüm için bir kez.
const DISMISSED_KEY = "@untiltime/update_dismissed";

export const currentVersion = () => DeviceInfo.getVersion();
export const currentBuild = () => DeviceInfo.getBuildNumber();

// "1.10.0" > "1.9.2"; eksik parçalar 0 sayılır.
export const compareVersions = (a, b) => {
  const pa = String(a || "0").split(".").map((n) => parseInt(n, 10) || 0);
  const pb = String(b || "0").split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
};

// release ve bu sürümden durum: none | soft | force.
export const updateState = (release, version = currentVersion()) => {
  const valid = release && typeof release.latest === "string" && /^\d+(\.\d+){0,2}$/.test(release.latest);
  const outdated = valid && compareVersions(version, release.latest) < 0;
  const url = valid && /^https:\/\//i.test(release.url || "") ? release.url : "";
  return {
    version, latest: valid ? release.latest : null, url,
    notes: valid && Array.isArray(release.notes) ? release.notes.filter((n) => typeof n === "string" && n.trim()).slice(0, 10) : [],
    status: !outdated ? "none" : release.force && url ? "force" : "soft",
  };
};

let snap = { ...updateState(null), modal: null }; // modal: null | "soft" | "force"
const listeners = new Set();
const emit = (patch) => { snap = { ...snap, ...patch }; listeners.forEach((fn) => fn()); };

const apply = async (config) => {
  const st = updateState(config?.release);
  let modal = null;
  if (st.status === "force") modal = "force";
  else if (st.status === "soft") {
    const dismissed = await AsyncStorage.getItem(DISMISSED_KEY).catch(() => null);
    if (dismissed !== st.latest && snap.modal !== "soft-closed") modal = "soft";
  }
  emit({ ...st, modal: snap.modal === "soft-closed" && st.status === "soft" ? "soft-closed" : modal });
};

export const appUpdate = {
  // Açılışta ve uygulama öne gelince: önce saklı ayar (internetsiz zorunlu güncelleme için), sonra sunucudaki.
  check: async () => {
    await apply(await appConfig.cached());
    await apply(await appConfig.get());
  },
  later: () => {
    if (snap.status !== "soft") return;
    AsyncStorage.setItem(DISMISSED_KEY, snap.latest || "").catch(() => {});
    emit({ modal: "soft-closed" });
  },
  open: () => { if (snap.url) Linking.openURL(snap.url).catch(() => {}); },
  platform: Platform.OS,
};

export const useAppUpdate = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => snap);

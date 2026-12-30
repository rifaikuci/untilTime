import notifee, { AndroidImportance, EventType } from "react-native-notify-kit";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DeviceEventEmitter, NativeEventEmitter, NativeModules, Platform } from "react-native";
import { stopRoutineCore } from "./routineTimerCore";
import { accentColor, syncLiveActivityAccent } from "./notificationColor";
import { t } from "./i18n";

// iOS: ios/untilTime/LiveActivityModule.swift'in bridge'i. Live Activity'nin "Durdur" butonu
// (ios/TimerWidget/StopTimerIntent.swift) ana uygulama sürecinde çalışır (Apple'ın AppIntents
// davranışı - intent hem widget extension hem ana uygulama bundle'ında tanımlıysa perform()
// uygulama sürecinde çalışır) ve durdurunca NotificationCenter üzerinden LiveActivityModule'e,
// o da "TimerStoppedFromNotification" native event'i olarak JS'e haber verir. Aşağıda bu event
// Android'deki notifee event'iyle aynı DeviceEventEmitter kanalına (TIMER_STOPPED_FROM_NOTIFICATION_EVENT)
// yönlendirilir ki ekranlar (Home/FullRoutine/DetailRoutine) platformdan bağımsız aynı aboneliği kullansın.
// Android: android/.../TimerNotificationModule.kt (logo, rutin adı ve uygulama renginde büyük, ileri sayan sayaç;
// rutinleri ayakta tutan foreground servis de orada).
const { LiveActivityModule, TimerNotification } = NativeModules;

// util/timerActions.js ile paylaşılıyor: App.js buraya backend'in numerik deviceId'sini
// yazar, bu modül React ağacı dışından (bildirim event handler'ı) buradan okur.
export const BACKEND_DEVICE_ID_KEY = "@untiltime/backend_device_id";
const ACTIVE_TIMERS_KEY = "@untiltime/active_timers";
const CHANNEL_ID = "routine-timers";

export const TIMER_STOPPED_FROM_NOTIFICATION_EVENT = "timerStoppedFromNotification";

if (Platform.OS === "ios" && LiveActivityModule) {
  const liveActivityEmitter = new NativeEventEmitter(LiveActivityModule);
  liveActivityEmitter.addListener("TimerStoppedFromNotification", ({ routineId }) => {
    DeviceEventEmitter.emit(TIMER_STOPPED_FROM_NOTIFICATION_EVENT, { routineId });
  });
}

// routineId(string) -> { routineId, deviceId, routineTimesId, startedAtMs, title, emoji, isForegroundPrimary, hidden }
// hidden: kullanıcı bildirimi X ile gizledi; bu çalışma boyunca (rutin durana ya da yeniden başlayana kadar) gösterilmez.
let registry = new Map();
let registryLoaded = false;
let channelReady = false;

// Bildirimden gelen durdurma ve normal handleSave'in aynı anda tetiklenmesi gibi
// yarış durumlarına karşı basit bir sıralı kilit.
let opQueue = Promise.resolve();
const withLock = (fn) => {
  const run = opQueue.then(fn, fn);
  opQueue = run.catch(() => {});
  return run;
};

const notificationIdFor = (routineId) => `timer-${routineId}`;

const persistRegistry = async () => {
  try {
    await AsyncStorage.setItem(ACTIVE_TIMERS_KEY, JSON.stringify(Object.fromEntries(registry)));
  } catch (error) {
    console.warn("Zamanlayıcı bildirim kaydı yazılamadı:", error);
  }
};

const loadRegistry = async () => {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_TIMERS_KEY);
    registry = new Map(Object.entries(raw ? JSON.parse(raw) : {}));
  } catch (error) {
    console.warn("Zamanlayıcı bildirim kaydı okunamadı:", error);
    registry = new Map();
  }
  registryLoaded = true;
};

const ensureRegistryLoaded = async () => {
  if (!registryLoaded) await loadRegistry();
};

const ensureChannel = async () => {
  if (channelReady || Platform.OS !== "android") return;
  await notifee.createChannel({
    id: CHANNEL_ID,
    name: t("Rutinler"),
    importance: AndroidImportance.LOW,
  });
  channelReady = true;
};

export const ensureNotificationPermission = async () => {
  try {
    const settings = await notifee.requestPermission();
    return (settings?.authorizationStatus ?? 0) >= 1;
  } catch (error) {
    console.warn("Bildirim izni istenemedi:", error);
    return false;
  }
};

const displayRoutine = async (entry, foreground) => {
  const key = String(entry.routineId);
  // Eski sürümün notifee bildirimi kaldıysa (güncelleme sonrası) çift görünmesin.
  await notifee.cancelNotification(notificationIdFor(key)).catch(() => {});
  TimerNotification.showRoutine(
    key,
    `${entry.emoji ? entry.emoji + " " : ""}${entry.title || t("Rutin")}`,
    entry.startedAtMs,
    await accentColor(),
    t("Durdur"),
    CHANNEL_ID,
    !!foreground
  );
};

// Gizlenen çalışmayı aynı çalışma sayar (sunucu/yerel saat farkı için toleranslı); yeniden başlatılan rutin yine gösterilir.
const HIDDEN_SAME_RUN_MS = 2 * 60 * 1000;

// Foreground-service'e bağlı ("primary") rutin durunca ya da gizlenince, görünen başka aktif rutin varsa
// en eskisini primary yapıp servisi ayakta tutar; hiç kalmadıysa servisi durdurur.
const promotePrimaryIfNeeded = async () => {
  const remaining = [...registry.values()].filter((entry) => !entry.hidden);
  if (remaining.length === 0) {
    TimerNotification.stopRoutineService();
    return;
  }

  if (remaining.some((entry) => entry.isForegroundPrimary)) return;

  const next = remaining.sort((a, b) => a.startedAtMs - b.startedAtMs)[0];
  next.isForegroundPrimary = true;
  registry.set(String(next.routineId), next);
  await displayRoutine(next, true);
  await persistRegistry();
};

export const showTimerNotification = async ({ routineId, deviceId, routineTimesId, startedAtMs, title, emoji }) => {
  if (Platform.OS === "ios") {
    if (!LiveActivityModule) return;
    await syncLiveActivityAccent();
    try {
      await LiveActivityModule.startActivity(
        String(routineId),
        deviceId != null ? String(deviceId) : "",
        routineTimesId != null ? String(routineTimesId) : "",
        startedAtMs,
        title || t("Rutin"),
        emoji || ""
      );
    } catch (error) {
      console.warn("Live Activity başlatılamadı:", error);
    }
    return;
  }
  if (Platform.OS !== "android") return;
  await ensureRegistryLoaded();
  await ensureChannel();

  const key = String(routineId);
  const previous = registry.get(key);
  const hidden = !!previous?.hidden && Math.abs((previous.startedAtMs || 0) - (startedAtMs || 0)) < HIDDEN_SAME_RUN_MS;
  if (hidden) return;
  const hasPrimary = [...registry.values()].some((entry) => entry.isForegroundPrimary && !entry.hidden);
  const entry = {
    routineId: key,
    deviceId,
    routineTimesId: routineTimesId ?? null,
    startedAtMs,
    title,
    emoji,
    isForegroundPrimary: (!previous?.hidden && previous?.isForegroundPrimary) || !hasPrimary,
  };
  registry.set(key, entry);
  await persistRegistry();

  try {
    await displayRoutine(entry, entry.isForegroundPrimary);
  } catch (error) {
    console.warn("Zamanlayıcı bildirimi gösterilemedi:", error);
  }
};

export const hideTimerNotification = async (routineId) => {
  if (Platform.OS === "ios") {
    if (!LiveActivityModule) return;
    try {
      await LiveActivityModule.endActivity(String(routineId));
    } catch (error) {
      console.warn("Live Activity bitirilemedi:", error);
    }
    return;
  }
  if (Platform.OS !== "android") return;
  await ensureRegistryLoaded();

  const key = String(routineId);
  const entry = registry.get(key);
  if (!entry) return;

  registry.delete(key);
  await persistRegistry();
  TimerNotification.hideRoutine(key);
  await notifee.cancelNotification(notificationIdFor(key)).catch(() => {});

  if (entry.isForegroundPrimary) {
    await promotePrimaryIfNeeded();
  }
};

// X: yalnızca bildirim kalkar, rutin sürer. Servise bağlıysa sıradaki görünen rutine devredilir.
const dismissRoutine = async (routineId) => {
  await ensureRegistryLoaded();
  const key = String(routineId);
  const entry = registry.get(key);
  if (!entry) return;
  const wasPrimary = entry.isForegroundPrimary;
  registry.set(key, { ...entry, hidden: true, isForegroundPrimary: false });
  await persistRegistry();
  TimerNotification.hideRoutine(key);
  if (wasPrimary) await promotePrimaryIfNeeded();
};

// Android bildirimindeki "Durdur" ve "X" (TimerNotificationModule.kt → util/timerNotificationActions.js).
export const handleRoutineAction = async ({ action, routineId } = {}) => {
  if (action === "dismiss" && routineId) { await withLock(() => dismissRoutine(routineId)); return; }
  if (action !== "stop" || !routineId) return;
  await withLock(async () => {
    await ensureRegistryLoaded();
    const entry = registry.get(String(routineId));
    const deviceId = entry?.deviceId ?? (await AsyncStorage.getItem(BACKEND_DEVICE_ID_KEY));

    await stopRoutineCore({ routineId, deviceId, routineTimesId: entry?.routineTimesId });
    await hideTimerNotification(routineId);
    DeviceEventEmitter.emit(TIMER_STOPPED_FROM_NOTIFICATION_EVENT, { routineId });
  });
};

// Eski sürümün notifee bildiriminde kalan "Durdur" (güncelleme anında açık olan bildirim). Hem
// notifee.onBackgroundEvent (index.js) hem notifee.onForegroundEvent (App.js) bunu çağırır.
export const handleNotificationEvent = async ({ type, detail }) => {
  if (type !== EventType.ACTION_PRESS || detail?.pressAction?.id !== "stop") return;
  await handleRoutineAction({ action: "stop", routineId: detail?.notification?.data?.routineId });
};

// Uygulama rengi değişti: Android rutin bildirimlerindeki sayaç yeni renge geçsin.
export const refreshTimerNotifications = async () => {
  if (Platform.OS !== "android") return;
  await ensureRegistryLoaded();
  for (const entry of registry.values()) {
    if (!entry.hidden) await displayRoutine(entry, entry.isForegroundPrimary).catch(() => {});
  }
};

// Uygulama açılışında çağrılır: persistlenmiş kayıt ile backend'in güncel aktif rutin
// listesini karşılaştırıp eksik bildirimleri geri getirir, artık aktif olmayanları temizler.
// activeRoutinesFromBackend: [{ id, deviceId, routineTimesId, title, emoji, startedAtLocal }]
export const reconcileNotifications = async (activeRoutinesFromBackend) => {
  if (Platform.OS === "ios") {
    if (!LiveActivityModule) return;
    try {
      const activeIds = new Set((activeRoutinesFromBackend || []).map((routine) => String(routine.id)));
      const currentIds = await LiveActivityModule.activeRoutineIds();

      for (const id of currentIds || []) {
        if (!activeIds.has(String(id)) && /^\d+$/.test(String(id))) { // "pomodoro" kartı rutin değildir
          await hideTimerNotification(id);
        }
      }

      for (const routine of activeRoutinesFromBackend || []) {
        await showTimerNotification({
          routineId: routine.id,
          deviceId: routine.deviceId,
          routineTimesId: routine.routineTimesId,
          startedAtMs: routine.startedAtLocal || Date.now(),
          title: routine.title,
          emoji: routine.emoji,
        });
      }
    } catch (error) {
      console.warn("iOS Live Activity reconciliation başarısız:", error);
    }
    return;
  }
  if (Platform.OS !== "android") return;
  await ensureRegistryLoaded();

  const activeIds = new Set((activeRoutinesFromBackend || []).map((routine) => String(routine.id)));

  for (const key of [...registry.keys()]) {
    if (!activeIds.has(key)) {
      await hideTimerNotification(key);
    }
  }

  // Kayıtta olanlar da yeniden gösterilir: süreç yeniden başladıysa bildirim ve servis gitmiştir (aynı id, tekrar zararsız).
  for (const routine of activeRoutinesFromBackend || []) {
    await showTimerNotification({
      routineId: routine.id,
      deviceId: routine.deviceId,
      routineTimesId: routine.routineTimesId,
      startedAtMs: routine.startedAtLocal || Date.now(),
      title: routine.title,
      emoji: routine.emoji,
    });
  }
};

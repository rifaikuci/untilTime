import notifee, {
  AndroidImportance,
  AndroidVisibility,
  EventType,
  TriggerType,
} from "react-native-notify-kit";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DeviceEventEmitter, NativeEventEmitter, NativeModules, Platform } from "react-native";
import { PHASES, finishPhaseCore, getNextPhase, startPhaseCore } from "./pomodoroCore";
import {
  POMODORO_STATE_CHANGED_EVENT,
  readPersistedPomodoroState,
  writePersistedPomodoroState,
} from "./pomodoroState";
import { BACKEND_DEVICE_ID_KEY } from "./timerNotifications";

// util/timerNotifications.js'ten kasıtlı olarak ayrı bir dosya: rutin zamanlayıcılarının
// (registry/foreground-service) az önce stabilize olmuş kodu hiç değişmeden kalsın, pomodoro
// kendi ayrı bildirim id/namespace'ini kullansın diye. BACKEND_DEVICE_ID_KEY dışında o dosyadan
// hiçbir şey kullanılmıyor (o da salt-okunur bir sabit), bu yüzden circular import riski yok.
const { LiveActivityModule } = NativeModules;

const CHANNEL_ID = "pomodoro-timer";
const ONGOING_NOTIFICATION_ID = "pomodoro-ongoing";
const ALERT_NOTIFICATION_ID = "pomodoro-alert";
// iOS Live Activity'de rutin zamanlayıcıları gerçek routineId'yi attributes.routineId olarak
// kullanıyor; bağımsız pomodoro seansları rutine bağlı olmadığı için sabit bir anahtar kullanılır
// (routine id'leri sayısal string olduğundan çakışma riski yok).
export const POMODORO_LIVE_ACTIVITY_KEY = "pomodoro";

const PHASE_LABELS = {
  WORK: "Odaklanma",
  SHORT_BREAK: "Kısa Mola",
  LONG_BREAK: "Uzun Mola",
};

// iOS'ta Live Activity'nin "Atla"/"Durdur" butonları (PomodoroSkipIntent/PomodoroStopIntent,
// ios/TimerWidget/) React ağacının tamamen dışında, doğrudan backend'e karşı çalışır (bkz. o
// dosyalardaki yorumlar - RoutineStopService'teki kabul edilen v1 sınırının aynısı). Buradaki
// dinleyici sadece "iyi ihtimalle" JS/AsyncStorage'ı senkronize eder: uygulama süreci hâlâ
// ayaktaysa (arka planda da olsa) LiveActivityModule bu event'i JS'e iletir, açık kalan bir
// Pomodoro ekranı varsa POMODORO_STATE_CHANGED_EVENT ile anında güncellenir. Uygulama tamamen
// kapatılmışsa bu senkronizasyon gerçekleşmez - native taraf backend'i zaten doğru güncellemiş
// olur, sadece yerel AsyncStorage önbelleği bir sonraki açılışa kadar bayat kalabilir.
if (Platform.OS === "ios" && LiveActivityModule) {
  const liveActivityEmitter = new NativeEventEmitter(LiveActivityModule);
  liveActivityEmitter.addListener("PomodoroActionFromNotification", async (payload) => {
    const previous = await readPersistedPomodoroState();

    if (payload?.action === "stop") {
      await writePersistedPomodoroState(null);
      DeviceEventEmitter.emit(POMODORO_STATE_CHANGED_EVENT);
      return;
    }

    if (payload?.action === "skip") {
      await writePersistedPomodoroState({
        ...(previous || {}),
        phase: payload.phase,
        cycleIndex: payload.cycleIndex,
        pomodoroSessionId: payload.pomodoroSessionId,
        endsAt: payload.endsAtMs,
        routineId: payload.routineId || null,
      });
      DeviceEventEmitter.emit(POMODORO_STATE_CHANGED_EVENT);
    }
  });
}

// Android'in "chronometerDirection: down" özelliği (Notification.Builder.setChronometerCountDown)
// kod tarafında doğru bağlanmış olsa da, gerçek cihazlarda tutarsız davranıyor - bazı Android
// sürümleri/OEM arayüzleri bu bayrağı yok sayıp normal SAYAÇ GİBİ 0'dan yukarı doğru saymaya
// devam ediyor (bildirilen hata: "geri gitmek yerine ileri gidiyor, 0'dan başlıyor"). Bu yüzden
// canlı geri sayımı işletim sistemine bırakmak yerine kalan süreyi kendimiz hesaplayıp metne
// yazıyoruz ve bildirimi periyodik olarak (saniyede bir değil, updatePomodoroCountdownDisplay
// çağrıldıkça) yeniliyoruz - platform bağımsız, her zaman doğru.
const formatRemaining = (endsAt) => {
  const totalSeconds = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")} kaldı`;
};

const displayPomodoroOngoingNotification = async ({ label, endsAt }) => {
  await ensureChannel();
  try {
    await notifee.displayNotification({
      id: ONGOING_NOTIFICATION_ID,
      title: `🍅 ${label}`,
      body: formatRemaining(endsAt),
      data: { kind: "pomodoro" },
      android: {
        channelId: CHANNEL_ID,
        ongoing: true,
        autoCancel: false,
        onlyAlertOnce: true,
        smallIcon: "ic_notification",
        visibility: AndroidVisibility.PUBLIC,
        actions: [
          { title: "Atla", pressAction: { id: "pomodoro-skip" } },
          { title: "Durdur", pressAction: { id: "pomodoro-stop" } },
        ],
        pressAction: { id: "default" },
      },
    });
  } catch (error) {
    console.warn("Pomodoro bildirimi gösterilemedi:", error);
  }
};

// usePomodoroTimer.js'in her saniye çalışan geri sayım döngüsünden periyodik olarak (saniyede bir
// değil) çağrılır, bildirimdeki "kalan süre" metnini tazeler. Faz/etiket değişmediği için sadece
// endsAt'e göre yeniden hesaplanan metinle aynı bildirim id'si güncellenir.
export const updatePomodoroCountdownDisplay = async ({ phase, endsAt }) => {
  if (Platform.OS !== "android") return;
  const label = PHASE_LABELS[phase] || "Pomodoro";
  await displayPomodoroOngoingNotification({ label, endsAt });
};

let channelReady = false;
const ensureChannel = async () => {
  if (channelReady || Platform.OS !== "android") return;
  await notifee.createChannel({
    id: CHANNEL_ID,
    name: "Pomodoro",
    importance: AndroidImportance.HIGH,
  });
  channelReady = true;
};

export const ensurePomodoroNotificationPermission = async () => {
  try {
    const settings = await notifee.requestPermission();
    return (settings?.authorizationStatus ?? 0) >= 1;
  } catch (error) {
    console.warn("Pomodoro bildirim izni istenemedi:", error);
    return false;
  }
};

// Bir faz başladığında (veya otomatik geçişte) çağrılır: Android'de canlı geri sayım gösteren
// kalıcı bir bildirim + fazın bittiği anda çalacak zamanlanmış bir uyarı bildirimi oluşturur;
// iOS'te Live Activity'yi başlatır/günceller. Uyarı bildirimi (trigger) her iki platformda da
// notifee üzerinden zamanlanır - Live Activity kendi başına ses/titreşimle uyarmaz.
// deviceId/pomodoroSessionId/cycleIndex/routineId/sessionsBeforeLongBreak: sadece iOS Live
// Activity'nin "Atla"/"Durdur" butonlarının (PomodoroSkipIntent/PomodoroStopIntent) ihtiyaç
// duyduğu bağlamı taşımak için - Android'in kendi bildirim aksiyonları bunları JS tarafında
// zaten AsyncStorage'dan okuduğu için kullanmaz.
export const showPomodoroPhaseNotification = async ({
  phase,
  endsAt,
  isFirstPhase,
  deviceId,
  pomodoroSessionId,
  cycleIndex,
  routineId,
  sessionsBeforeLongBreak,
}) => {
  const label = PHASE_LABELS[phase] || "Pomodoro";

  if (Platform.OS === "ios" && LiveActivityModule) {
    try {
      if (isFirstPhase || !LiveActivityModule.updateActivityPhase) {
        await LiveActivityModule.startActivity(
          POMODORO_LIVE_ACTIVITY_KEY,
          deviceId != null ? String(deviceId) : "",
          "",
          Date.now(),
          label,
          "🍅"
        );
      }
      if (LiveActivityModule.updateActivityPhase) {
        await LiveActivityModule.updateActivityPhase(POMODORO_LIVE_ACTIVITY_KEY, endsAt, phase, {
          pomodoroSessionId: pomodoroSessionId != null ? String(pomodoroSessionId) : "",
          cycleIndex: cycleIndex ?? 1,
          linkedRoutineId: routineId != null ? String(routineId) : "",
          sessionsBeforeLongBreak: sessionsBeforeLongBreak ?? 4,
        });
      }
    } catch (error) {
      console.warn("Pomodoro Live Activity güncellenemedi:", error);
    }
  }

  if (Platform.OS === "android") {
    await displayPomodoroOngoingNotification({ label, endsAt });
  }

  // Fazın bittiği anı haber veren tek seferlik alarm - uygulama arka planda/kapalıyken de tetiklenir.
  try {
    await notifee.cancelTriggerNotification(ALERT_NOTIFICATION_ID);
    await notifee.createTriggerNotification(
      {
        id: ALERT_NOTIFICATION_ID,
        title: `${label} tamamlandı 🍅`,
        body: "Sıradaki faz otomatik başlıyor.",
        data: { kind: "pomodoro" },
        android: {
          channelId: CHANNEL_ID,
          smallIcon: "ic_notification",
          visibility: AndroidVisibility.PUBLIC,
          pressAction: { id: "default" },
        },
        ios: {
          sound: "default",
        },
      },
      { type: TriggerType.TIMESTAMP, timestamp: endsAt }
    );
  } catch (error) {
    console.warn("Pomodoro alarm bildirimi zamanlanamadı:", error);
  }
};

export const hidePomodoroNotifications = async () => {
  if (Platform.OS === "ios" && LiveActivityModule) {
    try {
      await LiveActivityModule.endActivity(POMODORO_LIVE_ACTIVITY_KEY);
    } catch (error) {
      console.warn("Pomodoro Live Activity bitirilemedi:", error);
    }
  }

  if (Platform.OS === "android") {
    await notifee.cancelNotification(ONGOING_NOTIFICATION_ID).catch(() => {});
  }

  await notifee.cancelTriggerNotification(ALERT_NOTIFICATION_ID).catch(() => {});
};

// Bildirimden gelen "Atla"/"Durdur" basması ile uygulama içindeki normal skip/stop'un aynı anda
// tetiklenmesi gibi yarış durumlarına karşı basit bir sıralı kilit (timerNotifications.js'teki
// opQueue ile aynı fikir).
let opQueue = Promise.resolve();
const withLock = (fn) => {
  const run = opQueue.then(fn, fn);
  opQueue = run.catch(() => {});
  return run;
};

// Android bildirimindeki "Atla"/"Durdur" aksiyonu için: hem notifee.onBackgroundEvent (index.js,
// uygulama arka planda/kapalıyken) hem de notifee.onForegroundEvent (App.js, uygulama açıkken)
// bu işleyiciyi çağırır. usePomodoroTimer hook'u o an mount olmamış/o ekranda olunmayabilir diye
// state doğrudan AsyncStorage üzerinden okunup/yazılıyor; açık kalan bir Pomodoro ekranı varsa
// POMODORO_STATE_CHANGED_EVENT ile senkronize olur. (iOS'ta aynı aksiyonlar Live Activity
// butonlarından PomodoroStopIntent/PomodoroSkipIntent ile native tarafta ele alınır, bu fonksiyon
// sadece Android sistem bildirimi için kullanılır.)
export const handlePomodoroNotificationEvent = async ({ type, detail }) => {
  if (type !== EventType.ACTION_PRESS) return;
  const pressId = detail?.pressAction?.id;
  if (pressId !== "pomodoro-stop" && pressId !== "pomodoro-skip") return;

  await withLock(async () => {
    const state = await readPersistedPomodoroState();
    if (!state || state.phase === PHASES.IDLE) return;

    const deviceId = await AsyncStorage.getItem(BACKEND_DEVICE_ID_KEY);

    if (pressId === "pomodoro-stop") {
      await finishPhaseCore({ deviceId, pomodoroSessionId: state.pomodoroSessionId, status: "CANCELLED" });
      await hidePomodoroNotifications();
      await writePersistedPomodoroState(null);
      DeviceEventEmitter.emit(POMODORO_STATE_CHANGED_EVENT);
      return;
    }

    // pomodoro-skip: mevcut fazı normal bitmiş say, sıradaki faza otomatik geç (uygulama
    // içindeki "Atla" butonuyla birebir aynı davranış).
    await finishPhaseCore({ deviceId, pomodoroSessionId: state.pomodoroSessionId, status: "COMPLETED" });

    const { phase: nextPhase, cycleIndex: nextCycleIndex } = getNextPhase({
      currentPhase: state.phase,
      cycleIndex: state.cycleIndex,
      sessionsBeforeLongBreak: state.settings?.sessionsBeforeLongBreak,
    });
    const nextRoutineId = nextPhase === PHASES.WORK ? state.routineId : null;

    const { pomodoroSessionId, endsAt } = await startPhaseCore({
      deviceId,
      routineId: nextRoutineId,
      sessionType: nextPhase,
      cycleIndex: nextCycleIndex,
      settings: state.settings,
    });

    await writePersistedPomodoroState({
      ...state,
      phase: nextPhase,
      cycleIndex: nextCycleIndex,
      routineId: nextRoutineId,
      pomodoroSessionId,
      endsAt,
    });
    await showPomodoroPhaseNotification({
      phase: nextPhase,
      endsAt,
      isFirstPhase: false,
      deviceId,
      pomodoroSessionId,
      cycleIndex: nextCycleIndex,
      routineId: nextRoutineId,
      sessionsBeforeLongBreak: state.settings?.sessionsBeforeLongBreak,
    });
    DeviceEventEmitter.emit(POMODORO_STATE_CHANGED_EVENT);
  });
};

import notifee, {
  AndroidImportance,
  AndroidVisibility,
  EventType,
  TriggerType,
} from "react-native-notify-kit";
import { NativeEventEmitter, NativeModules, Platform } from "react-native";
import { accentColor, syncLiveActivityAccent } from "./notificationColor";
import { getDeviceKey } from "./session";
import { t } from "./i18n";

// util/timerNotifications.js'ten kasıtlı olarak ayrı bir dosya: rutin zamanlayıcılarının
// (registry/foreground-service) az önce stabilize olmuş kodu hiç değişmeden kalsın, pomodoro
// kendi ayrı bildirim id/namespace'ini kullansın diye.
const { LiveActivityModule, TimerNotification } = NativeModules;

const CHANNEL_ID = "pomodoro-timer";
const ONGOING_NOTIFICATION_ID = "pomodoro-ongoing";
const ALERT_NOTIFICATION_ID = "pomodoro-alert";
// iOS Live Activity'de rutin zamanlayıcıları gerçek routineId'yi attributes.routineId olarak
// kullanıyor; bağımsız pomodoro seansları rutine bağlı olmadığı için sabit bir anahtar kullanılır
// (routine id'leri sayısal string olduğundan çakışma riski yok).
export const POMODORO_LIVE_ACTIVITY_KEY = "pomodoro";

const phaseLabel = (phase) => t({ WORK: "Odaklanma", SHORT_BREAK: "Kısa Mola", LONG_BREAK: "Uzun Mola" }[phase] || "Pomodoro");
// Döngüsel import olmasın diye çağrı anında alınır.
const store = () => require("./pomodoroStore").pomodoroStore;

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
  liveActivityEmitter.addListener("PomodoroActionFromNotification", (payload) => store().applyNative(payload));
}

// Kilit ekranındaki Duraklat/Devam et (PomodoroPauseIntent/PomodoroResumeIntent) native tarafta sıraya yazılır;
// JS kapalıyken basılsa da açılışta buradan alınıp uygulanır.
export const takePendingPomodoroActions = async () => {
  if (Platform.OS !== "ios" || !LiveActivityModule?.takePendingPomodoroActions) return [];
  try { return (await LiveActivityModule.takePendingPomodoroActions()) || []; } catch (error) { return []; }
};

// Android'de süren fazın bildirimi kendi görünümümüzle (TimerNotificationModule.kt): faz adı ve
// uygulamanın seçili renginde büyük bir geri sayım. Sayaç Android'in Chronometer'ı, JS arka planda dondurulsa da akar.
// Süre dolunca bildirim kendiliğinden kalkar (yerine "Süre doldu" uyarısı gelir); uygulama öne gelince
// sıradaki faz için yenisi gösterilir.
const displayPomodoroOngoingNotification = async ({ label, endsAt, pausedAt = 0 }) => {
  await ensureChannel();
  try {
    TimerNotification.showPomodoro(
      pausedAt ? `${label} · ${t("Duraklatıldı")}` : label,
      endsAt,
      pausedAt || 0,
      await accentColor(),
      pausedAt ? t("Devam et") : t("Durdur"),
      t("Atla"),
      t("Bitir"),
      CHANNEL_ID
    );
    // Eski sürümün notifee bildirimi kaldıysa (güncelleme sonrası) çift görünmesin.
    await notifee.cancelNotification(ONGOING_NOTIFICATION_ID).catch(() => {});
  } catch (error) {
    console.warn("Pomodoro bildirimi gösterilemedi:", error);
  }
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
  pomodoroSessionId,
  cycleIndex,
  routineId,
  sessionsBeforeLongBreak,
}) => {
  const label = phaseLabel(phase);

  if (Platform.OS === "ios" && LiveActivityModule) {
    await syncLiveActivityAccent();
    try {
      if (isFirstPhase || !LiveActivityModule.updateActivityPhase) {
        await LiveActivityModule.startActivity(
          POMODORO_LIVE_ACTIVITY_KEY,
          getDeviceKey(),
          "",
          Date.now(),
          label,
          "" // Pomodoro kartında emoji yerine logo gösterilir (TimerWidgetLiveActivity.swift).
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
        title: label,
        body: t("Süre doldu."),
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

// Duraklatılan faz: bildirim/kart kalır, sayaç donar ve "Devam et" düğmesi çıkar (Android: kendi bildirimi;
// iOS: Live Activity, gizlenmişse yeniden açılmaz). "Süre doldu" uyarısı iptal edilir; devam edilince yeni bitişe göre yeniden kurulur.
export const showPomodoroPausedNotification = async ({ phase, endsAt, pausedAt, pomodoroSessionId, cycleIndex, routineId, linkedRoutineId, settings }) => {
  if (Platform.OS === "android") await displayPomodoroOngoingNotification({ label: phaseLabel(phase), endsAt, pausedAt });
  if (Platform.OS === "ios" && LiveActivityModule?.updateActivityPhase) {
    const linked = routineId ?? linkedRoutineId;
    try {
      await LiveActivityModule.updateActivityPhase(POMODORO_LIVE_ACTIVITY_KEY, endsAt, phase, {
        pomodoroSessionId: pomodoroSessionId != null ? String(pomodoroSessionId) : "",
        cycleIndex: cycleIndex ?? 1,
        linkedRoutineId: linked != null ? String(linked) : "",
        sessionsBeforeLongBreak: settings?.sessionsBeforeLongBreak ?? 4,
        pausedAtMs: pausedAt,
      });
    } catch (error) {
      console.warn("Pomodoro Live Activity güncellenemedi:", error);
    }
  }
  await notifee.cancelTriggerNotification(ALERT_NOTIFICATION_ID).catch(() => {});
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
    try { TimerNotification.hidePomodoro(); } catch (error) {}
    await notifee.cancelNotification(ONGOING_NOTIFICATION_ID).catch(() => {});
  }

  await notifee.cancelTriggerNotification(ALERT_NOTIFICATION_ID).catch(() => {});
};

// Android bildirimindeki "Durdur"/"Devam et"/"Atla"/"Bitir" (TimerNotificationModule.kt → util/timerNotificationActions.js; iOS'ta
// Live Activity düğmeleri native tarafta çalışır).
export const handlePomodoroAction = async ({ action } = {}) => {
  if (action === "stop") await store().stop();
  if (action === "skip") await store().skip();
  if (action === "pause") await store().pause();
  if (action === "resume") await store().resume();
};

// Eski sürümün notifee bildiriminde kalan düğmeler (güncelleme anında açık olan bildirim).
export const handlePomodoroNotificationEvent = async ({ type, detail }) => {
  if (type !== EventType.ACTION_PRESS) return;
  const id = detail?.pressAction?.id;
  if (id === "pomodoro-stop") await store().stop();
  if (id === "pomodoro-skip") await store().skip();
};

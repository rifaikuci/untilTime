import notifee, {
  AndroidImportance,
  AndroidVisibility,
  EventType,
  TriggerType,
} from "react-native-notify-kit";
import { NativeEventEmitter, NativeModules, Platform } from "react-native";
import { getDeviceKey } from "./session";
import { t } from "./i18n";

// util/timerNotifications.js'ten kasıtlı olarak ayrı bir dosya: rutin zamanlayıcılarının
// (registry/foreground-service) az önce stabilize olmuş kodu hiç değişmeden kalsın, pomodoro
// kendi ayrı bildirim id/namespace'ini kullansın diye.
const { LiveActivityModule } = NativeModules;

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
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

const displayPomodoroOngoingNotification = async ({ label, endsAt }) => {
  await ensureChannel();
  try {
    await notifee.displayNotification({
      id: ONGOING_NOTIFICATION_ID,
      title: label,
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
          { title: t("Atla"), pressAction: { id: "pomodoro-skip" } },
          { title: t("Bitir"), pressAction: { id: "pomodoro-stop" } },
        ],
        pressAction: { id: "default" },
      },
    });
  } catch (error) {
    console.warn("Pomodoro bildirimi gösterilemedi:", error);
  }
};

// Android bildirimindeki kalan süre metnini tazeler (saniyede bir değil, ~10 saniyede bir).
export const refreshPomodoroCountdown = async ({ phase, endsAt }) => {
  if (Platform.OS !== "android") return;
  await displayPomodoroOngoingNotification({ label: phaseLabel(phase), endsAt });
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

// Android bildirimindeki "Atla"/"Bitir" (iOS'ta Live Activity düğmeleri native tarafta çalışır).
export const handlePomodoroNotificationEvent = async ({ type, detail }) => {
  if (type !== EventType.ACTION_PRESS) return;
  const id = detail?.pressAction?.id;
  if (id === "pomodoro-stop") await store().stop();
  if (id === "pomodoro-skip") await store().skip();
};

import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import notifee, { AndroidImportance, AndroidVisibility, AuthorizationStatus, TriggerType } from "react-native-notify-kit";
import { hasTime, occurrence } from "./countdowns";
import { getLang, t } from "./i18n";
import { getOwner, getSession } from "./session";

// Geri sayım hatırlatması: formda "Bildirim gönder" seçili geri sayımlar için telefonun kurduğu tek seferlik bildirim.
// Saatli geri sayımda hedeften 12 saat önce, saatsizde o günün 00:00'ında. Mesaj sabit (yönetimden düzenlenmez).
// Her yıl tekrarlayanlarda bir sonraki yıl dönümüne kurulur. Liste her değiştiğinde (açılış, ekle/düzenle/sil) yeniden düzenlenir.
// Hesabın genel ayarı users.countdownReminders (misafirde bu cihazda); kapalıysa hiçbiri kurulmaz.
const CHANNEL_ID = "countdown-reminders";
const PREFIX = "countdown-reminder-";
const BEFORE = 12 * 3600000;
// iOS en fazla 64 bekleyen bildirim tutar (rutin 40 + görev 7 + pomodoro); en yakın 5 geri sayım kurulur, gerisi yaklaşınca.
const MAX = 5;
const SIG_KEY = "@untiltime/countdown_reminders_sig";
const GUEST_OFF_KEY = "@untiltime/countdown_reminders_off";

let guestOff = null;
let running = Promise.resolve();
let timer = null;
let latest = null;
let channelReady = false;

const loadGuestOff = async () => {
  if (guestOff === null) guestOff = (await AsyncStorage.getItem(GUEST_OFF_KEY).catch(() => null)) === "1";
  return guestOff;
};

const globallyOn = async () => {
  const user = getSession()?.user;
  if (user?.id) return user.countdownReminders !== false;
  return !(await loadGuestOff());
};

const ensureChannel = async () => {
  if (channelReady || Platform.OS !== "android") return;
  await notifee.createChannel({ id: CHANNEL_ID, name: t("Geri sayım hatırlatması"), importance: AndroidImportance.HIGH });
  channelReady = true;
};

// Bildirim anı: saatliyse hedef - 12 saat, saatsizse hedef günün 00:00'ı. Geçmişse (tekrarlıda) sonraki yıla bakılır.
export const reminderAt = (cd, now = new Date()) => {
  let at = occurrence(cd, now);
  if (!at) return null;
  const when = (d) => (hasTime(d) ? d.getTime() - BEFORE : d.getTime());
  if (when(at) <= now.getTime() && cd.repeatYearly) at = occurrence(cd, new Date(at.getFullYear(), at.getMonth(), at.getDate() + 1));
  const ms = when(at);
  return ms > now.getTime() ? { ms, timed: hasTime(at) } : null;
};

export const plan = (items, now = new Date()) => (items || [])
  .filter((cd) => cd.reminderEnabled && cd.id != null)
  .map((cd) => ({ cd, at: reminderAt(cd, now) }))
  .filter((x) => x.at)
  .sort((a, b) => a.at.ms - b.at.ms)
  .slice(0, MAX)
  .map(({ cd, at }) => ({ key: `${PREFIX}${String(cd.id).replace(/[^\w-]/g, "_")}`, id: cd.id, when: at.ms, timed: at.timed, title: cd.title || "", emoji: cd.emoji || "📅" }));

const ourIds = async () => (await notifee.getTriggerNotificationIds().catch(() => [])).filter((id) => String(id).startsWith(PREFIX));

const cancelAll = async () => {
  const ids = await ourIds();
  if (ids.length) await notifee.cancelTriggerNotifications(ids).catch(() => {});
  await AsyncStorage.removeItem(SIG_KEY).catch(() => {});
};

const doSync = async (items) => {
  if (!Array.isArray(items)) return;
  if (!(await globallyOn())) { await cancelAll(); return; }
  const want = plan(items);
  const settings = await notifee.getNotificationSettings().catch(() => null);
  if (want.length && settings && settings.authorizationStatus < AuthorizationStatus.AUTHORIZED) { await cancelAll(); return; }

  const sig = JSON.stringify([getOwner(), getLang(), want.map((p) => [p.key, p.when, p.title, p.emoji])]);
  const have = await ourIds();
  const same = (await AsyncStorage.getItem(SIG_KEY).catch(() => null)) === sig && have.length === want.length && want.every((p) => have.includes(p.key));
  if (same) return;

  const keep = new Set(want.map((p) => p.key));
  const stale = have.filter((id) => !keep.has(id));
  if (stale.length) await notifee.cancelTriggerNotifications(stale).catch(() => {});
  await ensureChannel();
  for (const p of want) {
    try {
      await notifee.createTriggerNotification({
        id: p.key,
        title: `${p.timed ? "⏳" : "🎉"} ${p.emoji} ${p.title}`.trim(),
        body: p.timed ? t("12 saat kaldı!") : t("Beklenen gün geldi, bugün!"),
        data: { kind: "countdown-reminder", countdownId: String(p.id) },
        android: { channelId: CHANNEL_ID, smallIcon: "ic_notification", visibility: AndroidVisibility.PUBLIC, pressAction: { id: "default" } },
        ios: { sound: "default" },
      }, { type: TriggerType.TIMESTAMP, timestamp: p.when });
    } catch (error) {
      console.warn("Geri sayım hatırlatması kurulamadı:", error?.message);
    }
  }
  await AsyncStorage.setItem(SIG_KEY, sig).catch(() => {});
};

export const countdownReminders = {
  // Sırayla çalışır; liste art arda değişirse kısa bir bekleyişten sonra bir kez düzenlenir.
  sync: (items) => { if (items) latest = items; running = running.then(() => doSync(latest)).catch(() => {}); return running; },
  syncSoon: (items) => { latest = items; clearTimeout(timer); timer = setTimeout(() => countdownReminders.sync(), 800); },
  // Çıkışta/hesap değişince: tümü silinir (yeni hesabın listesi yüklenince yeniden kurulur).
  clear: () => { clearTimeout(timer); latest = null; running = running.then(cancelAll).catch(() => {}); return running; },
  guestOn: async () => !(await loadGuestOff()),
  setGuestOn: async (on) => {
    guestOff = !on;
    await AsyncStorage.setItem(GUEST_OFF_KEY, on ? "0" : "1").catch(() => {});
  },
  isReminder: (notification) => notification?.data?.kind === "countdown-reminder",
  pendingOpen: null,
};

import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import notifee, { AndroidImportance, AndroidVisibility, AuthorizationStatus, RepeatFrequency, TriggerType } from "react-native-notify-kit";
import { getOwner, getSession } from "./session";
import { goal, isTruthy } from "./format";
import { getLang, t } from "./i18n";
import { appConfig } from "./appConfig";
import { routineText, weekKey } from "./reminderMessages";

// Rutin hatırlatmaları: rutinin seçili günlerinde, seçtiği saatte telefonun kendi kurduğu haftalık bildirim.
// Ayarlar sunucuda (routines.reminderTime / reminderEnabled, hesabın genel ayarı users.routineReminders);
// rutinler her yüklendiğinde kurulu bildirimler bu ayarlara göre yeniden düzenlenir (webde yapılan değişiklik
// uygulama açılınca telefona geçer). Sunucudan bildirim gönderilmez, internet olmasa da zamanında gelir.
// Sınır: "bugün zaten çalıştın" diye o günün bildirimi atlanmaz (haftalık tekrar o günü bilemez).
const CHANNEL_ID = "routine-reminders";
const PREFIX = "routine-reminder-";
// iOS bir uygulamaya en fazla 64 bekleyen bildirim verir. Pay: rutin 40 + görev 7 + geri sayım 5 = 52;
// kalan 12 pomodoro bildirimlerine. En yakın 40'ı kurulur, gerisi yaklaştıkça (uygulama açılınca).
const MAX = 40;
const SIG_KEY = "@untiltime/routine_reminders_sig";
// Misafirin (hesapsız) genel ayarı yalnızca bu cihazda; hesapta sunucuda (users.routineReminders).
const GUEST_OFF_KEY = "@untiltime/routine_reminders_off";

let guestOff = null;
let running = Promise.resolve();
let channelReady = false;

const loadGuestOff = async () => {
  if (guestOff === null) guestOff = (await AsyncStorage.getItem(GUEST_OFF_KEY).catch(() => null)) === "1";
  return guestOff;
};

// Hesabın (ya da misafirin) genel açık/kapalı ayarı.
const globallyOn = async () => {
  const user = getSession()?.user;
  if (user?.id) return user.routineReminders !== false;
  return !(await loadGuestOff());
};

const ensureChannel = async () => {
  if (channelReady || Platform.OS !== "android") return;
  await notifee.createChannel({ id: CHANNEL_ID, name: t("Rutin hatırlatmaları"), importance: AndroidImportance.HIGH });
  channelReady = true;
};

const validTime = (v) => /^([01]\d|2[0-3]):[0-5]\d/.test(String(v || ""));

// Haftanın günü (0=Pazar) ve "SS:DD" için bundan sonraki ilk an (ms).
export const nextAt = (day, time, now = new Date()) => {
  const [h, m] = String(time).split(":").map(Number);
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
  let add = (day - d.getDay() + 7) % 7;
  if (add === 0 && d.getTime() <= now.getTime()) add = 7;
  d.setDate(d.getDate() + add);
  return d.getTime();
};

// Kurulacak bildirimler (en yakın MAX tanesi).
export const plan = (routines, now = new Date()) => {
  const out = [];
  (routines || []).forEach((r) => {
    const id = Number(r.id);
    if (!(id > 0) || r.local) return;
    if (r.reminderEnabled != null && !isTruthy(r.reminderEnabled)) return; // alan yoksa (eski önbellek) açık sayılır
    if (!validTime(r.reminderTime)) return;
    const days = [...new Set((Array.isArray(r.reminderDays) ? r.reminderDays : []).map(Number).filter((d) => d >= 0 && d <= 6))];
    const time = String(r.reminderTime).slice(0, 5);
    const streak = Number(r.streakDays) || 0;
    days.forEach((day) => out.push({ key: `${PREFIX}${id}-${day}`, routineId: id, day, time, at: nextAt(day, time, now), title: r.title || "", emoji: r.emoji || "⏱️", goal: Number(r.dailyGoalMinutes) || 0, streak: streak >= 2 ? streak : 0 }));
  });
  return out.sort((a, b) => a.at - b.at).slice(0, MAX);
};

// Metin: yönetimden seçilen tarza göre (esprili havuz ya da düz metin); cümle her hafta değişir.
const content = (p, config, name, week) => ({
  id: p.key,
  title: `${p.emoji} ${p.title}`.trim(),
  body: routineText(config, { rutin: p.title, ad: name || null, hedef: p.goal ? goal(p.goal) : null, seri: p.streak || null }, `${p.key}|${week}`),
  data: { kind: "routine-reminder", routineId: String(p.routineId) },
  android: { channelId: CHANNEL_ID, smallIcon: "ic_notification", visibility: AndroidVisibility.PUBLIC, pressAction: { id: "default" } },
  ios: { sound: "default" },
});

const ourIds = async () => (await notifee.getTriggerNotificationIds().catch(() => [])).filter((id) => String(id).startsWith(PREFIX));

const cancelAll = async () => {
  const ids = await ourIds();
  if (ids.length) await notifee.cancelTriggerNotifications(ids).catch(() => {});
  await AsyncStorage.removeItem(SIG_KEY).catch(() => {});
};

// Kurulu bildirimleri rutin listesine göre düzenler. Değişiklik yoksa (aynı imza, aynı bildirimler kurulu) dokunmaz.
const doSync = async (routines) => {
  if (!Array.isArray(routines)) return;
  if (!(await globallyOn())) { await cancelAll(); return; }
  const want = plan(routines);
  const settings = await notifee.getNotificationSettings().catch(() => null);
  if (want.length && settings && settings.authorizationStatus < AuthorizationStatus.AUTHORIZED) { await cancelAll(); return; }

  // Bir sonraki an her gün değişir; imzada ayar (gün, saat, başlık, hedef, seri), dil, tarz, ad ve hafta yer alır
  // (haftada bir, uygulama açılınca cümleler yenilenir).
  const config = await appConfig.get();
  const name = String(getSession()?.user?.firstName || "").trim();
  const week = weekKey();
  const sig = JSON.stringify([getOwner(), getLang(), config.reminderStyle, config.messages, name, week, want.map((p) => [p.key, p.time, p.title, p.emoji, p.goal, p.streak])]);
  const have = await ourIds();
  const same = (await AsyncStorage.getItem(SIG_KEY).catch(() => null)) === sig && have.length === want.length && want.every((p) => have.includes(p.key));
  if (same) return;

  const keep = new Set(want.map((p) => p.key));
  const stale = have.filter((id) => !keep.has(id));
  if (stale.length) await notifee.cancelTriggerNotifications(stale).catch(() => {});
  await ensureChannel();
  for (const p of want) {
    try {
      await notifee.createTriggerNotification(content(p, config, name, week), { type: TriggerType.TIMESTAMP, timestamp: p.at, repeatFrequency: RepeatFrequency.WEEKLY });
    } catch (error) {
      console.warn("Rutin hatırlatması kurulamadı:", error?.message);
    }
  }
  await AsyncStorage.setItem(SIG_KEY, sig).catch(() => {});
};

export const routineReminders = {
  // Sırayla çalışır: üst üste gelen çağrılar birbirini ezmez.
  sync: (routines) => { running = running.then(() => doSync(routines)).catch(() => {}); return running; },
  // Çıkışta/hesap değişince: bu cihazdaki tüm rutin hatırlatmaları silinir (yeni hesabın rutinleri yüklenince yeniden kurulur).
  clear: () => { running = running.then(cancelAll).catch(() => {}); return running; },
  // İzin: hatırlatma açık bir rutin kaydedilirken istenir. true → izin var.
  ensurePermission: async () => {
    try {
      const settings = await notifee.requestPermission();
      return (settings?.authorizationStatus ?? 0) >= AuthorizationStatus.AUTHORIZED;
    } catch (error) {
      return false;
    }
  },
  // Misafirin genel ayarı (hesapta AuthContext üzerinden sunucuya yazılır).
  guestOn: async () => !(await loadGuestOff()),
  setGuestOn: async (on) => {
    guestOff = !on;
    await AsyncStorage.setItem(GUEST_OFF_KEY, on ? "0" : "1").catch(() => {});
  },
  isReminder: (notification) => notification?.data?.kind === "routine-reminder",
  // Android'de uygulama arka plandayken dokunulan hatırlatma (index.js onBackgroundEvent): uygulama öne gelince açılır.
  pendingOpen: null,
};

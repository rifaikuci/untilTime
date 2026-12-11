import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import notifee, { AndroidImportance, AndroidVisibility, AuthorizationStatus, TriggerType } from "react-native-notify-kit";
import { post } from "./api";
import { appConfig } from "./appConfig";
import { addDays, isoDay, parseDay } from "./format";
import { getLang, t } from "./i18n";
import { taskText } from "./reminderMessages";
import { getOwner, getSession } from "./session";

// Görev hatırlatması: hesabın seçtiği saatte (varsayılan 22:00, görev başına değil) o gün tiklenmemiş görev varsa bildirim.
// Bugün için önceki günlerden kalan (geciken) görevler de sayılır. Telefon bugünün ve önümüzdeki 6 günün görev sayılarına
// bakıp her gün için tek seferlik bildirim kurar; uygulama açıldıkça ve görevler değiştikçe yeniden düzenlenir.
// Sınır: görevler webde tiklenirse telefon bunu uygulama açılana kadar bilmez (bildirim eski sayıyla gelir).
const CHANNEL_ID = "task-reminders";
const PREFIX = "task-reminder-";
const DAYS = 7;
const DEFAULT_TIME = "22:00";
const SIG_KEY = "@untiltime/task_reminders_sig";
// Misafirin ayarı yalnızca bu cihazda: { on, time }.
const GUEST_KEY = "@untiltime/task_reminders_guest";

let guest = null;
let running = Promise.resolve();
let timer = null;
let channelReady = false;
// Döngüsel import olmasın diye çağrı anında alınır.
const store = () => require("./taskStore");

const validTime = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || ""));

const loadGuest = async () => {
  if (guest) return guest;
  try { guest = { on: true, time: DEFAULT_TIME, ...JSON.parse((await AsyncStorage.getItem(GUEST_KEY)) || "{}") }; } catch (e) { guest = { on: true, time: DEFAULT_TIME }; }
  return guest;
};

// Geçerli ayar: hesapta sunucudan gelen (users.taskReminders / taskReminderTime), misafirde bu cihazdaki.
export const taskReminderPrefs = async () => {
  const user = getSession()?.user;
  if (user?.id) return { on: user.taskReminders !== false, time: validTime(user.taskReminderTime) ? user.taskReminderTime : DEFAULT_TIME };
  const g = await loadGuest();
  return { on: g.on !== false, time: validTime(g.time) ? g.time : DEFAULT_TIME };
};

const ensureChannel = async () => {
  if (channelReady || Platform.OS !== "android") return;
  await notifee.createChannel({ id: CHANNEL_ID, name: t("Görev hatırlatması"), importance: AndroidImportance.HIGH });
  channelReady = true;
};

const at = (date, time) => {
  const d = parseDay(date);
  const [h, m] = time.split(":").map(Number);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, 0, 0).getTime();
};

// Gün başına tiklenmemiş görev sayıları: sunucudan (bu hafta + gerekirse gelecek hafta), bugün için telefondaki güncel liste
// (yeni tiklenen, çevrimdışı eklenen) öncelikli.
const counts = async () => {
  const day = isoDay(new Date());
  const res = await post("getTasks", { date: day, overdue: 1 });
  if (!res?.success) throw new Error("getTasks");
  const open = {};
  (res.week || []).forEach((w) => { open[w.date] = Math.max(0, (Number(w.total) || 0) - (Number(w.done) || 0)); });
  let overdue = (res.overdue || []).length;
  const last = addDays(day, DAYS - 1);
  if (!(last in open)) {
    const next = await post("getTasks", { date: last }).catch(() => null);
    (next?.week || []).forEach((w) => { open[w.date] = Math.max(0, (Number(w.total) || 0) - (Number(w.done) || 0)); });
  }
  const { taskStore, dayTasks, overdueTasks } = store();
  const snap = taskStore.snapshot?.();
  if (snap?.loaded?.[day]) {
    open[day] = dayTasks(snap.tasks, day).filter((x) => !x.done).length;
    overdue = overdueTasks(snap.tasks, day).length;
  }
  return { day, open, overdue };
};

const ourIds = async () => (await notifee.getTriggerNotificationIds().catch(() => [])).filter((id) => String(id).startsWith(PREFIX));

const cancelAll = async () => {
  const ids = await ourIds();
  if (ids.length) await notifee.cancelTriggerNotifications(ids).catch(() => {});
  await AsyncStorage.removeItem(SIG_KEY).catch(() => {});
};

const doSync = async () => {
  const prefs = await taskReminderPrefs();
  if (!prefs.on) { await cancelAll(); return; }
  const settings = await notifee.getNotificationSettings().catch(() => null);
  if (settings && settings.authorizationStatus < AuthorizationStatus.AUTHORIZED) { await cancelAll(); return; }
  let data;
  try { data = await counts(); } catch (e) { return; } // çevrimdışı: kurulu bildirimler olduğu gibi kalır

  const now = Date.now();
  const want = [];
  for (let i = 0; i < DAYS; i++) {
    const date = addDays(data.day, i);
    const when = at(date, prefs.time);
    if (when <= now) continue;
    const n = data.open[date] || 0;
    const eski = i === 0 ? data.overdue : 0;
    if (n || eski) want.push({ key: `${PREFIX}${date}`, date, when, n, eski });
  }
  const config = await appConfig.get();
  const name = String(getSession()?.user?.firstName || "").trim();
  const sig = JSON.stringify([getOwner(), getLang(), config.reminderStyle, config.messages, name, prefs.time, want.map((p) => [p.key, p.n, p.eski])]);
  const have = await ourIds();
  const same = (await AsyncStorage.getItem(SIG_KEY).catch(() => null)) === sig && have.length === want.length && want.every((p) => have.includes(p.key));
  if (same) return;

  const keep = new Set(want.map((p) => p.key));
  const stale = have.filter((id) => !keep.has(id));
  if (stale.length) await notifee.cancelTriggerNotifications(stale).catch(() => {});
  await ensureChannel();
  for (const p of want) {
    const { title, body } = taskText(config, { n: p.n, eski: p.eski || null, ad: name || null }, `${p.key}`);
    try {
      await notifee.createTriggerNotification({
        id: p.key, title, body,
        data: { kind: "task-reminder", date: p.date },
        android: { channelId: CHANNEL_ID, smallIcon: "ic_notification", visibility: AndroidVisibility.PUBLIC, pressAction: { id: "default" } },
        ios: { sound: "default" },
      }, { type: TriggerType.TIMESTAMP, timestamp: p.when });
    } catch (error) {
      console.warn("Görev hatırlatması kurulamadı:", error?.message);
    }
  }
  await AsyncStorage.setItem(SIG_KEY, sig).catch(() => {});
};

export const taskReminders = {
  // Sırayla çalışır; görevler art arda değişirse (tikleme) kısa bir bekleyişten sonra bir kez düzenlenir.
  sync: () => { running = running.then(doSync).catch(() => {}); return running; },
  syncSoon: () => { clearTimeout(timer); timer = setTimeout(() => taskReminders.sync(), 1500); },
  clear: () => { clearTimeout(timer); running = running.then(cancelAll).catch(() => {}); return running; },
  // Misafirin ayarı (hesapta AuthContext üzerinden sunucuya yazılır).
  setGuest: async (patch) => {
    const g = await loadGuest();
    guest = { ...g, ...patch };
    await AsyncStorage.setItem(GUEST_KEY, JSON.stringify(guest)).catch(() => {});
  },
  isReminder: (notification) => notification?.data?.kind === "task-reminder",
  pendingOpen: null,
};

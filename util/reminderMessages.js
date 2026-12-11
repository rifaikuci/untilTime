import { getLang } from "./i18n";

// Rutin ve görev hatırlatmalarının metinleri. Tarzı yönetim panelinden seçilir (Bildirimler → reminderStyle):
//  "fun"      → aşağıdaki esprili havuzdan, bildirim başına bir cümle (haftalık değişir, aynı hafta içinde sabit),
//  "standard" → düz metin.
// Yer tutucular: {rutin} rutin adı, {ad} kullanıcının adı, {hedef} günlük hedef, {seri} seri günü,
//               {n} tiklenmemiş görev sayısı (bugün), {eski} önceki günlerden kalan.
// Bir cümle yalnızca tüm yer tutucuları doldurulabiliyorsa seçilir (ör. misafirde {ad} yok, hedefsiz rutinde {hedef} yok).

const ROUTINE = {
  tr: [
    "Saat geldi, sen gelmedin. {rutin} kapıda bekliyor 🚪",
    "{rutin} seni sordu. \"Geliyor\" diyeyim mi? 🤔",
    "Saat burada, takvim burada… bir sen eksiksin 👀",
    "Söz vermiştin, saat de tuttu. Sıra sende ⏰",
    "{rutin} hazır, sen hazır mısın? Yoksa yine mi \"5 dakika\"? 😏",
    "Hatırlatayım dedim, unutmuş gibi yapma 🙃",
    "Bugün {rutin} günü. Bahaneler sonraki güne 📅",
    "{ad}, {rutin} seni özledi. Bir uğra bari 🥺",
    "Kanepe rahat, biliyoruz. Ama {rutin} daha güzel 🛋️➡️✨",
    "Erteleme düğmesi bugün izinde. Hadi {rutin}! 😄",
    "Bahane fabrikası bugün kapalı. {rutin} zamanı 🏭🔒",
    "Telefonu bırakmanın tam sırası. Evet, bu bildirimi okuduktan sonra 😅",
    "Gelecekteki sen, şu an sana teşekkür etmek üzere 🙌",
    "{rutin} için mükemmel an bekleme. Mükemmel an şu an ✨",
    "Kahveni al, {rutin} başlıyor ☕",
    "\"Yarın başlarım\" kulübüne üyelik bugün kapalı 🚫",
    "Küçük bir adım, büyük bir \"ben yaptım\" hissi 💪",
    "{ad}, kronometre parmaklarını çıtlatıyor. Başla da çalışsın ⏱️",
    "Bugünkü hedef {hedef}. Sen başla, gerisi kendiliğinden gelir ⏱️",
    "{hedef} dediğin ne ki? Bir dizi bölümü kadar bile değil 📺",
    "{hedef} sonra kendinle gurur duyacaksın. Spoiler verdik 🎬",
    "Hedef {hedef}. Başlarsan yarısı bitmiş sayılır 😉",
    "{seri} günlük serin var 🔥 Bugün de devam mı?",
    "{seri} gün üst üste! Seriyi bozmak sana yakışmaz 🔥",
    "Seri sayacı {seri} gösteriyor, bir artırsana 📈",
  ],
  en: [
    "The time came, you didn't. {rutin} is waiting at the door 🚪",
    "{rutin} asked about you. Should I say \"on my way\"? 🤔",
    "The clock's here, the calendar's here… just missing you 👀",
    "You made a promise, and the clock kept its end. Your turn ⏰",
    "{rutin} is ready. Are you? Or is it \"5 more minutes\" again? 😏",
    "Just a friendly reminder. Don't pretend you forgot 🙃",
    "Today is a {rutin} day. Excuses can wait until tomorrow 📅",
    "{ad}, {rutin} misses you. Drop by, will you? 🥺",
    "The couch is comfy, we know. But {rutin} is better 🛋️➡️✨",
    "The snooze button is off today. Go {rutin}! 😄",
    "The excuse factory is closed today. Time for {rutin} 🏭🔒",
    "Perfect moment to put the phone down. Yes, right after reading this 😅",
    "Future you is about to thank you 🙌",
    "Don't wait for the perfect moment for {rutin}. It's now ✨",
    "Grab your coffee, {rutin} is starting ☕",
    "The \"I'll start tomorrow\" club isn't taking members today 🚫",
    "One small step, one big \"I did it\" feeling 💪",
    "{ad}, the stopwatch is cracking its knuckles. Let it work ⏱️",
    "Today's goal: {hedef}. Just start, the rest follows ⏱️",
    "{hedef}? That's shorter than one episode 📺",
    "In {hedef} you'll be proud of yourself. Spoiler alert 🎬",
    "Goal: {hedef}. Starting is half the job 😉",
    "You're on a {seri}-day streak 🔥 Keep it going today?",
    "{seri} days in a row! Breaking it isn't your style 🔥",
    "The streak counter is stuck at {seri}. Bump it up 📈",
  ],
  ar: [
    "حان الوقت ولم تأتِ. {rutin} ينتظرك عند الباب 🚪",
    "{rutin} يسأل عنك. هل أقول له إنك في الطريق؟ 🤔",
    "الساعة هنا، والتقويم هنا… ينقصنا أنت فقط 👀",
    "وعدتَ، والساعة وفت بوعدها. الدور عليك ⏰",
    "{rutin} جاهز، وأنت؟ أم أنها \"خمس دقائق\" أخرى؟ 😏",
    "مجرد تذكير لطيف، لا تتظاهر بالنسيان 🙃",
    "اليوم يوم {rutin}. الأعذار تنتظر إلى الغد 📅",
    "{rutin} اشتاق إليك يا {ad}. مرّ عليه ولو قليلًا 🥺",
    "الأريكة مريحة، نعرف. لكن {rutin} أجمل 🛋️➡️✨",
    "زر التأجيل في إجازة اليوم. هيا إلى {rutin}! 😄",
    "مصنع الأعذار مغلق اليوم. حان وقت {rutin} 🏭🔒",
    "أفضل لحظة لترك الهاتف. نعم، بعد قراءة هذا الإشعار 😅",
    "نسختك المستقبلية على وشك أن تشكرك 🙌",
    "لا تنتظر اللحظة المثالية لـ{rutin}. إنها الآن ✨",
    "خذ قهوتك، {rutin} يبدأ الآن ☕",
    "نادي \"سأبدأ غدًا\" لا يقبل أعضاء جددًا اليوم 🚫",
    "خطوة صغيرة، وشعور كبير بالإنجاز 💪",
    "ساعة الإيقاف جاهزة يا {ad}. ابدأ لتعمل ⏱️",
    "هدف اليوم: {hedef}. ابدأ فقط والباقي يأتي ⏱️",
    "{hedef}؟ هذا أقصر من حلقة مسلسل 📺",
    "بعد {hedef} ستفخر بنفسك. حرقنا لك النهاية 🎬",
    "الهدف {hedef}. البداية نصف الطريق 😉",
    "سلسلتك {seri} يومًا 🔥 هل نكمل اليوم؟",
    "{seri} يومًا متتاليًا! كسر السلسلة لا يليق بك 🔥",
    "عدّاد السلسلة متوقف عند {seri}، زده واحدًا 📈",
  ],
};

const TASK = {
  tr: {
    many: [
      "Gün bitiyor, {n} görev hâlâ \"beni unuttun mu?\" diyor 🥲",
      "{n} görevin bekliyor. Yatmadan bir göz atsan? 👀",
      "Liste seni çağırıyor: {n} tik eksik ✅",
      "{n} görev kaldı. Yapılmayanları yarına taşımak da bir çözüm 😉",
      "Günü kapatmadan önce: {n} görev hâlâ açık 🌙",
      "{ad}, listende {n} görev yalnız kaldı. Onlara bir şans ver 🙏",
      "Tik atmanın verdiği hazzı {n} kez yaşayabilirsin 😌",
      "{n} görev \"yarın da buradayız\" diyor. Bugün halletsen? 📋",
      "Saat geç oldu ama {n} görev için hâlâ vakit var ⏳",
      "Bugünün karnesi: {n} görev eksik. Telafi şansın var 📝",
    ],
    one: [
      "Bir tane kaldı! Son tiki at, günü kapat 🎯",
      "Tek bir görev seni bekliyor. Bu kadar yakınken bırakılmaz 💪",
    ],
    overdue: ["Bugünden {n}, önceki günlerden {eski} görev bekliyor. Biraz toparlansak? 🧹"],
    overdueOnly: ["Önceki günlerden {eski} görev hâlâ bekliyor. Bir el atsan? 🧹"],
  },
  en: {
    many: [
      "The day's ending and {n} tasks are asking \"did you forget me?\" 🥲",
      "{n} tasks are waiting. Take a look before bed? 👀",
      "Your list is calling: {n} ticks missing ✅",
      "{n} tasks left. Moving the rest to tomorrow counts too 😉",
      "Before you call it a day: {n} tasks are still open 🌙",
      "{ad}, {n} tasks are feeling lonely on your list. Give them a chance 🙏",
      "You can enjoy that ticking feeling {n} more times 😌",
      "{n} tasks say \"we'll still be here tomorrow\". Why not today? 📋",
      "It's late, but there's still time for {n} tasks ⏳",
      "Today's report card: {n} tasks missing. You can still catch up 📝",
    ],
    one: [
      "Just one left! Tick it and close the day 🎯",
      "A single task is waiting. You're too close to stop now 💪",
    ],
    overdue: ["{n} from today and {eski} from earlier days are waiting. Tidy up a bit? 🧹"],
    overdueOnly: ["{eski} tasks from earlier days are still waiting. Lend a hand? 🧹"],
  },
  ar: {
    many: [
      "اليوم ينتهي، و{n} مهام ما زالت تسأل: \"هل نسيتني؟\" 🥲",
      "{n} مهام تنتظرك. ألقِ نظرة قبل النوم؟ 👀",
      "قائمتك تناديك: ينقصها {n} علامات ✅",
      "بقيت {n} مهام. نقل الباقي إلى الغد حلٌّ أيضًا 😉",
      "قبل أن تُنهي يومك: {n} مهام ما زالت مفتوحة 🌙",
      "يا {ad}، {n} مهام وحيدة في قائمتك. امنحها فرصة 🙏",
      "يمكنك أن تستمتع بشعور الإنجاز {n} مرات أخرى 😌",
      "{n} مهام تقول: \"سنبقى هنا غدًا\". لمَ لا تنجزها اليوم؟ 📋",
      "الوقت متأخر، لكن ما زال هناك وقت لـ{n} مهام ⏳",
      "تقرير اليوم: {n} مهام ناقصة. ما زال بإمكانك التعويض 📝",
    ],
    one: [
      "بقيت واحدة فقط! أنجزها وأغلق يومك 🎯",
      "مهمة واحدة تنتظرك. لا تتوقف وأنت بهذا القرب 💪",
    ],
    overdue: ["{n} من اليوم و{eski} من الأيام السابقة تنتظرك. نرتّب قليلًا؟ 🧹"],
    overdueOnly: ["{eski} مهام من الأيام السابقة ما زالت تنتظر. تساعدها؟ 🧹"],
  },
};

const STANDARD = {
  tr: { routineGoal: "Rutin zamanı! Bugünkü hedefin: {hedef}", routine: "Rutin zamanı! Başlamaya hazır mısın?", task: "Bugün {n} görevin tamamlanmadı.", taskOverdue: "Bugünden {n}, önceki günlerden {eski} görevin tamamlanmadı.", taskOverdueOnly: "Önceki günlerden {eski} görevin tamamlanmadı.", taskTitle: "📝 Görevlerin" },
  en: { routineGoal: "Routine time! Today's goal: {hedef}", routine: "Routine time! Ready to start?", task: "You have {n} unfinished tasks today.", taskOverdue: "{n} tasks from today and {eski} from earlier days are unfinished.", taskOverdueOnly: "{eski} tasks from earlier days are unfinished.", taskTitle: "📝 Your tasks" },
  ar: { routineGoal: "حان وقت الروتين! هدفك اليوم: {hedef}", routine: "حان وقت الروتين! هل أنت مستعد للبدء؟", task: "لديك {n} مهام غير مكتملة اليوم.", taskOverdue: "{n} مهام من اليوم و{eski} من الأيام السابقة غير مكتملة.", taskOverdueOnly: "{eski} مهام من الأيام السابقة غير مكتملة.", taskTitle: "📝 مهامك" },
};

// Uygulamaya gömülü cümleler: sunucudan (yönetim paneli → Bildirimler) cümle gelmezse kullanılır.
// Sunucu tablosunun ilk içeriği de buradan üretildi (management/api/settings/seed-reminder-messages.sql).
export const BUILTIN = { ROUTINE, TASK };

const langOf = () => (ROUTINE[getLang()] ? getLang() : "tr");

const fillIn = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : ""));
// Cümledeki tüm yer tutucuların değeri var mı?
const fits = (text, vars) => [...text.matchAll(/\{(\w+)\}/g)].every(([, k]) => vars[k] != null && vars[k] !== "");

// Sabit tohumla seçim: aynı tohum aynı cümleyi verir (bildirimler yeniden kurulsa da hafta içinde değişmez).
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const pickFrom = (list, vars, seed) => {
  const ok = list.filter((x) => fits(x, vars));
  return ok.length ? fillIn(ok[hash(seed) % ok.length], vars) : null;
};

// Haftanın numarası (tohum için): cümleler haftada bir değişir.
export const weekKey = (ms = Date.now()) => Math.floor((ms / 86400000 + 3) / 7);

// Cümle havuzu: yönetim panelinden gelen (appConfig.messages, bu dilde ve o türde en az bir cümle varsa), yoksa gömülü liste.
// remote: { routine: [...], task_many: [...], ... } ve remoteLang: cümlelerin dili.
const poolOf = (kind, remote, remoteLang) => {
  const list = remote && remoteLang === langOf() && Array.isArray(remote[kind]) ? remote[kind].filter((x) => typeof x === "string" && x.trim()) : null;
  if (list && list.length) return list;
  const T = TASK[langOf()];
  return { routine: ROUTINE[langOf()], task_many: T.many, task_one: T.one, task_overdue: T.overdue, task_overdue_only: T.overdueOnly }[kind];
};

// Rutin bildiriminin metni. vars: { rutin, ad?, hedef?, seri? } (seri yalnızca 2 ve üstüyse verilmeli).
// config: appConfig.get() sonucu ({ reminderStyle, messages, messagesLang }).
export const routineText = (config, vars, seed) => {
  const s = STANDARD[langOf()];
  const plain = vars.hedef ? fillIn(s.routineGoal, vars) : s.routine;
  if (config?.reminderStyle === "standard") return plain;
  return pickFrom(poolOf("routine", config?.messages, config?.messagesLang), vars, seed) || plain;
};

// Görev bildiriminin başlığı ve metni. n: bugünün tiklenmemişleri, eski: önceki günlerden kalanlar.
export const taskText = (config, { n, eski, ad }, seed) => {
  const s = STANDARD[langOf()];
  const vars = { n, eski, ad };
  const plain = fillIn(eski ? (n ? s.taskOverdue : s.taskOverdueOnly) : s.task, vars);
  if (config?.reminderStyle === "standard") return { title: s.taskTitle, body: plain };
  const kind = eski ? (n ? "task_overdue" : "task_overdue_only") : n === 1 ? "task_one" : "task_many";
  return { title: s.taskTitle, body: pickFrom(poolOf(kind, config?.messages, config?.messagesLang), vars, seed) || plain };
};

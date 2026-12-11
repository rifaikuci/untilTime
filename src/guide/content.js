import { Platform } from "react-native";

// "Nasıl kullanılır?" rehberinin metinleri. Kaynak: web nasil-kullanilir/index.php; uygulamaya uyarlandı
// (klavye kısayolları yok, "tarayıcı" yerine "bu cihaz", bildirim ve kilit ekranı eklendi).
// Metinler Türkçe anahtardır (t() ile çevrilir); **kalın** yazım Guide ekranında kalın gösterilir.
// Web'le birebir aynı kalan cümlelerin çevirisi hazır; değişenler i18n/en.json ve ar.json'da.

const lockScreenTip = Platform.OS === "ios"
  ? "Pomodoro sürerken kilit ekranında ve Dynamic Island’da kalan süreyi görürsün; **Atla** ve **Durdur** düğmeleri orada da çalışır."
  : "Pomodoro sürerken bildirimde kalan süreyi görürsün; **Atla** ve **Bitir** ile uygulamayı açmadan yönetebilirsin.";

export const FACTS = [
  ["account-check-outline", "Üye olmadan hemen kullanabilirsin."],
  ["cellphone-link", "Giriş yaparsan verilerin her cihazda aynıdır."],
  ["gift-outline", "Tamamen ücretsiz."],
];

// go: [sayfa, düğme metni]; alt menüdeyse sekmeye, değilse sayfaya gider (util/navTabs.js goTo).
export const SECTIONS = [
  {
    id: "pomodoro", icon: "timer-outline", title: "Pomodoro",
    lead: "Pomodoro sekmesindeki sayaçla 25 dakika odaklan, kısa bir mola ver, tekrarla.",
    steps: [
      "**Başlat**’a dokun; 25 dakikalık odak turu başlar.",
      "Gerekirse **Duraklat**, sonra **Devam et**. Duraklattığın süre odak süresine sayılmaz.",
      "Tur bitince kısa mola başlar; her 4 turda bir uzun mola gelir. Sayacın üstündeki tur akışı hangi aşamada olduğunu gösterir.",
      "**Atla** sıradaki faza geçer, **Bitir** pomodoroyu kapatır.",
      "**Tik-tak** sesi ve **Tam ekran** odak modu dikkatini toplamana yardım eder.",
    ],
    tips: [
      "Süreleri, otomatik geçişleri ve tik-tak ses düzeyini **Ayarlar**’dan değiştirebilirsin.",
      "Uygulamayı kapatsan da sayaç zamanı tutar; faz bitince bildirim gelir.",
      lockScreenTip,
      "Tik-tak sesi telefon sessizdeyken de çalar.",
    ],
    go: ["Pomodoro", "Pomodoroyu aç"],
  },
  {
    id: "link", icon: "link-variant", title: "Pomodoroyu bir rutine bağlamak",
    lead: "Sayacın altındaki **Bir rutine bağla** bölümünden rutin seçersen, odak sürelerin o rutinin hanesine yazılır. **Bağımsız** seçersen yalnızca pomodoro istatistiğine sayılır.",
    rules: [
      ["ok", "check-circle", "Tamamlanan odak turu", "Tur sonuna kadar bitince süresi rutine eklenir: rutinin toplamı, günlük hedefi, serisi ve istatistikleri güncellenir."],
      ["info", "stop-circle", "Bitir ile kesilen tur", "Pomodoro sayılmaz ama o ana kadar çalıştığın süre (en az 1 dk) rutine eklenir. **Atla** ile geçilen tur ise rutine süre eklemez."],
      ["no", "pause-circle", "Duraklatılan süre", "Duraklattığın dakikalar düşülür; rutine yalnızca gerçekten odaklandığın süre yazılır."],
      ["info", "coffee", "Molalar", "Mola süreleri rutine yazılmaz. Mola bitince yeni odak turu yine aynı rutine bağlı başlar."],
      ["no", "lock", "Kronometreyle birlikte olmaz", "Rutinin kronometresi çalışırken o rutine pomodoro bağlanamaz, bağlı tur çalışırken de kronometre başlatılamaz. Böylece aynı dakikalar iki kez sayılmaz."],
      ["ok", "auto-fix", "Bağlı alışkanlık", "Bu rutine bağlı bir alışkanlığın varsa, tur tamamlandığı gün kendiliğinden işaretlenir."],
    ],
    note: "Kısacası: çalıştığın süre rutine yazılır; tur tamamlanırsa ayrıca pomodoro sayılır. Seçili rutinin adı tur boyunca sayacın altında görünür ve tur bitene kadar değiştirilemez.",
  },
  {
    id: "routines", icon: "format-list-checks", title: "Rutinler",
    lead: "Kitap okumak, spor, dil çalışması… Düzenli yaptığın her şey bir rutin olabilir.",
    steps: [
      "Rutinler sekmesinde **+** düğmesine dokun; ad, simge ve renk seç.",
      "İstersen **günlük hedef** koy (örneğin 30 dk); kartta ilerlemeni görürsün.",
      "Karttaki ▶ düğmesiyle **kronometreyi** başlat, işin bitince durdur. Süre rutine eklenir.",
      "Rutinin adına dokununca **detay** sayfası açılır: geçmiş oturumlar, seri ve rozetler.",
    ],
    tips: [
      "**Ana sayfada göster** açık olan rutinler pomodoro ekranında seçilebilir.",
      "Arama ve “Çalışan” filtresiyle aradığın rutini hemen bulursun.",
      "**Bildirimde süreyi göster**’i kapattığın rutinin kronometresi kilit ekranında ve bildirimlerde görünmez; kısa rutinler için kullanışlıdır.",
    ],
    go: ["Routines", "Rutinlere git"],
  },
  {
    id: "habits", icon: "checkbox-marked-outline", title: "Alışkanlıklar",
    lead: "Her gün ya da haftanın belli günlerinde yapmak istediğin küçük adımlar.",
    steps: [
      "Alışkanlık sekmesinde **+** düğmesine dokun; **Hızlı başla** önerilerinden birini seç ya da kendin yaz.",
      "**Hangi günler?** kısmından planlı günleri seç. Hiçbirini seçmezsen her gün sayılır.",
      "Yaptığın gün yuvarlağa dokunarak **işaretle**; serin ve haftalık ilerlemen büyür.",
      "Alışkanlığın adına dokununca **takvimi** ve istatistikleri açılır; geçmiş günleri de işaretleyebilirsin.",
    ],
    tips: [
      "Alışkanlığı bir **rutine bağlarsan**, o rutin için kronometre ya da pomodoro çalıştırdığın günler kendiliğinden işaretlenir.",
      "Planlı olmayan günler serini bozmaz.",
    ],
    go: ["Habits", "Alışkanlıklara git"],
  },
  {
    id: "tasks", icon: "clipboard-check-outline", title: "Görevler",
    lead: "Günün yapılacakları. Yaz, bitirdikçe işaretle.",
    steps: [
      "Kutuya görevi yaz ve ekle.",
      "Bitirdiğin görevin yuvarlağına dokun; ilerleme çubuğu dolar.",
      "Dünden kalanlar **Gecikenler**’de görünür; **Hepsini bugüne taşı** ile tek dokunuşta aktar.",
      "Üstteki oklarla ya da haftalık şeritle başka bir güne geç, **yarını önceden planla**.",
    ],
    tips: ["Görevin adına dokunarak düzenleyebilir, başka güne taşıyabilir ya da silebilirsin."],
    go: ["Tasks", "Görevlere git"],
  },
  {
    id: "countdowns", icon: "timer-sand", title: "Geri sayım",
    lead: "Sınav, tatil, doğum günü… Önemli günlerine ne kadar kaldığını canlı takip et.",
    steps: [
      "**Geri sayım** sayfasında **+** düğmesine dokun; hızlı başla önerilerinden birini seç ya da ad yaz.",
      "**Tarih** alanından günü seç; istersen **saat** de ekle.",
      "Doğum günü gibi her yıl tekrar eden günler için **Her yıl tekrarla**’yı aç.",
      "En yakın gün en üstte büyük gösterilir; tam ekran düğmesiyle **canlı sayaca** geç.",
    ],
    tips: ["Listeden bir geri sayıma dokununca üstte büyük gösterilir."],
    go: ["Countdowns", "Geri sayıma git"],
  },
  {
    id: "stats", icon: "chart-bar", title: "İstatistik",
    lead: "Zamanının nereye gittiğini gör.",
    steps: [
      "Üstte toplam süre, günlük ortalama, aktif gün ve en uzun serini görürsün.",
      "**Günlük çalışma süresi** ve **rutin dağılımı** grafikleri hangi işe ne kadar zaman ayırdığını gösterir.",
      "**Günlük pomodoro** grafiği tamamladığın odak turlarını sayar.",
      "**Rozet vitrini** ve **günün saatleri** grafiğiyle en verimli olduğun saatleri keşfet.",
    ],
    tips: [
      "7 gün, 30 gün, 3 ay ve 12 ay arasında geçiş yapabilirsin.",
      "Rozetler: 🥉 3 gün · 🥈 7 gün · 🥇 30 gün · 💎 100 gün seri.",
    ],
    go: ["Stats", "İstatistiklere git"],
  },
  {
    id: "account", icon: "account-outline", title: "Hesap ve görünüm",
    lead: "Üye olmadan başlayabilir, istediğin zaman hesabına geçebilirsin.",
    steps: [
      "**Giriş yapmadan** kullanırsan verilerin bu cihazda saklanır.",
      "Google ya da e-postayla **giriş yapınca** bu cihazdaki verilerin hesabına aktarılır.",
      "Aynı hesapla telefondan da web’den de **aynı verileri** görürsün.",
      "Diğer sekmesinden **tema** (açık, koyu, sistem), **uygulama rengi** ve **dil** seçebilirsin.",
    ],
    tips: [
      "Diğer › **Alt menüyü düzenle** ile alt menüde hangi sayfaların duracağını ve sırasını seçebilirsin; Geri sayım ve İstatistik de eklenebilir.",
      "Çıkış yapınca ekran boş açılır; tekrar giriş yaptığında verilerin geri gelir.",
    ],
  },
];

export const FAQ = [
  ["Pomodoroyu yarıda bitirirsem çalıştığım süre kaybolur mu?", "Hayır. **Bitir** ile kestiğin odak turu pomodoro sayılmaz ama rutine bağlıysa o ana kadar çalıştığın süre (en az 1 dakika) rutine eklenir. Duraklattığın dakikalar sayılmaz."],
  ["Uygulamayı kapatırsam pomodoro durur mu?", "Hayır. Sayaç zamanı tutmaya devam eder ve faz bitince bildirim gelir. Uygulamayı yeniden açtığında kaldığı yerden sürer; süre dolmuşsa tur tamamlanmış sayılır."],
  ["Üye olmadan kullanabilir miyim?", "Evet. Verilerin bu cihazda saklanır. Uygulamayı silersen ya da başka cihaza geçersen görünmez; kalıcı olması için giriş yapmanı öneririz."],
  ["Giriş yaptığımda önceki verilerim ne olur?", "Bu cihazda giriş yapmadan oluşturduğun rutin, görev, alışkanlık ve geri sayımlar otomatik olarak hesabına aktarılır."],
  ["Verilerim güvende mi?", "Verilerin üçüncü taraflarla paylaşılmaz ve aktarım sırasında şifrelenir. Ayrıntılar aşağıdaki **Veri güvenliği** ve **Gizlilik** sayfalarında."],
];

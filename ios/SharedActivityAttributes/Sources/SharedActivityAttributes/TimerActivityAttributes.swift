import ActivityKit
import Foundation

// Ana uygulama (untilTime) ve widget extension (TimerWidgetExtension) hedefleri bu tipi AYNI
// derlenmiş modülden (bu Swift Package) alır. Aynı .swift dosyasını iki hedefe ayrı ayrı
// derletmek (Target Membership ile) ActivityKit için farklı generic tipler üretiyor - widget
// extension'daki Activity<T>.activities sorgusu ana uygulamanın başlattığı activity'leri hiç
// bulamıyordu (StopTimerIntent her zaman 0 activity görüyordu). Paylaşılan bir modül/paket
// üzerinden TEK bir derleme olması bu sorunu çözüyor.
public struct TimerActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public var startedAt: Date
        // Pomodoro fazları için: doluysa Live Activity geri sayım (countdown) modunda render
        // edilir. Rutin zamanlayıcıları bu alanları hiç set etmez (nil kalır), bu yüzden
        // startActivity ile oluşturulan mevcut ContentState(startedAt:) çağrıları değişmeden çalışır.
        public var endsAt: Date?
        public var phase: String?
        // Aşağıdaki 4 alan sadece Live Activity'nin "Atla"/"Durdur" butonları (PomodoroSkipIntent/
        // PomodoroStopIntent) için var - intent'in backend'e doğru isteği atabilmesi için mevcut
        // fazın tüm bağlamını (hangi seans, hangi tur, hangi rutine bağlı, kaç turda bir uzun mola)
        // taşıması gerekiyor. deviceId için ayrı bir alan gerekmiyor, çünkü zaten attributes.deviceId
        // pomodoro Activity'leri için gerçek cihaz id'siyle başlatılıyor.
        public var pomodoroSessionId: String?
        public var cycleIndex: Int?
        public var linkedRoutineId: String?
        public var sessionsBeforeLongBreak: Int?
        // Pomodoro duraklatıldıysa duraklatma anı: kart açık kalır, sayaç endsAt - pausedAt'te donar.
        public var pausedAt: Date?
        // Sayacın rengi: uygulamada seçili renk ("#RRGGBB", Android bildirimindeki gibi). nil: beyaz.
        public var accentHex: String?

        public init(
            startedAt: Date,
            endsAt: Date? = nil,
            phase: String? = nil,
            pomodoroSessionId: String? = nil,
            cycleIndex: Int? = nil,
            linkedRoutineId: String? = nil,
            sessionsBeforeLongBreak: Int? = nil,
            pausedAt: Date? = nil,
            accentHex: String? = nil
        ) {
            self.startedAt = startedAt
            self.endsAt = endsAt
            self.phase = phase
            self.pomodoroSessionId = pomodoroSessionId
            self.cycleIndex = cycleIndex
            self.linkedRoutineId = linkedRoutineId
            self.sessionsBeforeLongBreak = sessionsBeforeLongBreak
            self.pausedAt = pausedAt
            self.accentHex = accentHex
        }
    }

    public var routineId: String
    public var deviceId: String
    public var routineTimesId: String
    public var title: String
    public var emoji: String

    public init(routineId: String, deviceId: String, routineTimesId: String, title: String, emoji: String) {
        self.routineId = routineId
        self.deviceId = deviceId
        self.routineTimesId = routineTimesId
        self.title = title
        self.emoji = emoji
    }
}

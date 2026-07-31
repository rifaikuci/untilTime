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

        public init(startedAt: Date) {
            self.startedAt = startedAt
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

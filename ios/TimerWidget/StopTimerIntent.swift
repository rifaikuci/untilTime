import ActivityKit
import AppIntents
import SharedActivityAttributes
import Foundation

// Native (Swift) tarafın React Native JS'e haber vermek için kullandığı process-local sinyal.
// Bu dosya hem untilTime hem TimerWidgetExtension hedefine derlendiğinden LiveActivityModule
// sınıfına doğrudan referans veremiyoruz (o sadece untilTime modülünde var). NotificationCenter
// (Foundation, her iki hedefte de derlenebilir) süreç-içi bir sinyal olarak bu bağımlılığı
// ortadan kaldırıyor; LiveActivityModule bu ismi dinleyip JS'e "TimerStoppedFromNotification"
// event'i olarak iletir.
extension Notification.Name {
    static let timerStoppedFromNotification = Notification.Name("TimerStoppedFromNotification")
}

// Live Activity'nin "Durdur" butonu buraya bağlı. Bu dosya hem TimerWidgetExtension hem
// untilTime (ana uygulama) hedefine dahil - Apple'ın AppIntents davranışına göre, bir
// LiveActivityIntent hem widget extension hem ana uygulama bundle'ında tanımlıysa perform()
// ANA UYGULAMA sürecinde çalışıyor (sadece extension'da olsaydı extension sürecinde çalışırdı
// ve Activity<T>.activities orada hep boş dönerdi - yaşanan ilk sorun buydu).
struct StopTimerIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Durdur"

    @Parameter(title: "routineId")
    var routineId: String

    @Parameter(title: "deviceId")
    var deviceId: String

    @Parameter(title: "routineTimesId")
    var routineTimesId: String

    init() {
        routineId = ""
        deviceId = ""
        routineTimesId = ""
    }

    init(routineId: String, deviceId: String, routineTimesId: String) {
        self.routineId = routineId
        self.deviceId = deviceId
        self.routineTimesId = routineTimesId
    }

    func perform() async throws -> some IntentResult {
        for activity in Activity<TimerActivityAttributes>.activities
        where activity.attributes.routineId == routineId {
            await activity.end(nil, dismissalPolicy: .immediate)
        }

        // JS tarafına (React ağacı) haber ver: uygulama açıkken Home/FullRoutine/DetailRoutine
        // ekranlarından biri açıksa anında güncellensin. LiveActivityModule sınıfına doğrudan
        // referans veremeyiz (bu dosya widget extension hedefinde de derleniyor, o modülde
        // LiveActivityModule tipi yok) - NotificationCenter süreç-içi köprü görevi görüyor.
        NotificationCenter.default.post(
            name: .timerStoppedFromNotification,
            object: nil,
            userInfo: ["routineId": routineId]
        )

        await RoutineStopService.stop(routineId: routineId, deviceId: deviceId, routineTimesId: routineTimesId)

        return .result()
    }
}

// X ile gizlenen rutin kartları (UserDefaults): routineId → gizlenen çalışmanın başlangıcı (ms).
// LiveActivityModule.startActivity aynı çalışmayı yeniden açmaz; rutin yeniden başlatılınca (başlangıç farklı)
// ya da durunca (endActivity) kart yine gösterilir. Başlangıç, sunucu/yerel saat farkı için toleransla karşılaştırılır.
enum HiddenRoutineActivities {
    private static let key = "ut_hidden_routine_activities"
    private static let toleranceMs = 120_000.0

    private static var all: [String: Double] {
        get { (UserDefaults.standard.dictionary(forKey: key) as? [String: Double]) ?? [:] }
        set { UserDefaults.standard.set(newValue, forKey: key) }
    }

    static func contains(_ routineId: String, startedAtMs: Double) -> Bool {
        guard let hidden = all[routineId] else { return false }
        return abs(hidden - startedAtMs) < toleranceMs
    }

    static func add(_ routineId: String, startedAtMs: Double) {
        all[routineId] = startedAtMs
    }

    static func remove(_ routineId: String) {
        all[routineId] = nil
    }
}

// Live Activity'nin rutin "X" düğmesi: yalnızca kartı kapatır, rutin sürer (sunucuya dokunmaz).
// StopTimerIntent gibi ana uygulama sürecinde çalışır; böylece UserDefaults kaydı uygulamanınkidir.
struct RoutineHideIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Rutin Kartını Gizle"

    @Parameter(title: "routineId")
    var routineId: String

    @Parameter(title: "startedAtMs")
    var startedAtMs: Double

    init() {
        routineId = ""
        startedAtMs = 0
    }

    init(routineId: String, startedAtMs: Double) {
        self.routineId = routineId
        self.startedAtMs = startedAtMs
    }

    func perform() async throws -> some IntentResult {
        HiddenRoutineActivities.add(routineId, startedAtMs: startedAtMs)
        for activity in Activity<TimerActivityAttributes>.activities
        where activity.attributes.routineId == routineId {
            await activity.end(nil, dismissalPolicy: .immediate)
        }
        return .result()
    }
}

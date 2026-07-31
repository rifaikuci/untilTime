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

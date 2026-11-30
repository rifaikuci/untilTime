import ActivityKit
import AppIntents
import SharedActivityAttributes
import Foundation

// Native tarafın JS'e haber vermek için kullandığı process-local sinyal - StopTimerIntent.swift'teki
// .timerStoppedFromNotification ile aynı gerekçe (bu dosya hem untilTime hem TimerWidgetExtension
// hedefine derleniyor, LiveActivityModule tipine doğrudan referans veremiyoruz).
extension Notification.Name {
    static let pomodoroActionFromNotification = Notification.Name("PomodoroActionFromNotification")
}

// Live Activity'nin pomodoro "Durdur" butonu. StopTimerIntent ile aynı ilke: hem
// TimerWidgetExtension hem untilTime (ana uygulama) hedefine dahil edilmeli ki perform()
// ana uygulama sürecinde çalışsın.
struct PomodoroStopIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Pomodoroyu Durdur"

    @Parameter(title: "pomodoroSessionId")
    var pomodoroSessionId: String

    @Parameter(title: "deviceId")
    var deviceId: String

    init() {
        pomodoroSessionId = ""
        deviceId = ""
    }

    init(pomodoroSessionId: String, deviceId: String) {
        self.pomodoroSessionId = pomodoroSessionId
        self.deviceId = deviceId
    }

    func perform() async throws -> some IntentResult {
        for activity in Activity<TimerActivityAttributes>.activities
        where activity.attributes.routineId == "pomodoro" {
            await activity.end(nil, dismissalPolicy: .immediate)
        }

        if let sessionIdInt = Int(pomodoroSessionId) {
            await PomodoroActionService.finishSession(
                pomodoroSessionId: sessionIdInt,
                deviceId: deviceId,
                status: "CANCELLED"
            )
        }

        // JS tarafına haber ver: uygulama açıkken Pomodoro ekranı görünürse anında senkronize olsun.
        NotificationCenter.default.post(
            name: .pomodoroActionFromNotification,
            object: nil,
            userInfo: ["action": "stop"]
        )

        return .result()
    }
}

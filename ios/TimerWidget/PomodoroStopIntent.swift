import ActivityKit
import AppIntents
import SharedActivityAttributes
import Foundation
import UserNotifications

// Native tarafın JS'e haber vermek için kullandığı process-local sinyal - StopTimerIntent.swift'teki
// .timerStoppedFromNotification ile aynı gerekçe (bu dosya hem untilTime hem TimerWidgetExtension
// hedefine derleniyor, LiveActivityModule tipine doğrudan referans veremiyoruz).
extension Notification.Name {
    static let pomodoroActionFromNotification = Notification.Name("PomodoroActionFromNotification")
}

// Live Activity'nin pomodoro "Bitir" butonu (uygulamadaki "Bitir" ile aynı: seans iptal, kart kapanır). StopTimerIntent ile aynı ilke: hem
// TimerWidgetExtension hem untilTime (ana uygulama) hedefine dahil edilmeli ki perform()
// ana uygulama sürecinde çalışsın.
struct PomodoroStopIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Pomodoroyu Bitir"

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
        PomodoroPendingActions.clear() // bitti: sırada kalmış duraklat/devam et artık anlamsız
        NotificationCenter.default.post(
            name: .pomodoroActionFromNotification,
            object: nil,
            userInfo: ["action": "stop"]
        )

        return .result()
    }
}

// Live Activity'nin pomodoro "X" düğmesi: yalnızca kartı kapatır, pomodoro sürer (sunucuya dokunmaz).
// "Süre doldu" bildirimi yine gelir; sıradaki faz başlayınca kart yeniden açılır.
struct PomodoroHideIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Pomodoro Kartını Gizle"

    init() {}

    func perform() async throws -> some IntentResult {
        for activity in Activity<TimerActivityAttributes>.activities
        where activity.attributes.routineId == "pomodoro" {
            await activity.end(nil, dismissalPolicy: .immediate)
        }
        return .result()
    }
}

// Live Activity'nin pomodoro "Duraklat" butonu: kart açık kalır, sayaç donar ("Devam et" çıkar).
// Duraklatma yalnızca yerel bir durum (sunucuda seans sürer; uygulamadaki pomodoroStore.pause ile aynı),
// bu yüzden burada sadece kart güncellenir, "Süre doldu" uyarısı kaldırılır ve JS'e haber verilir.
struct PomodoroPauseIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Pomodoroyu Duraklat"

    init() {}

    func perform() async throws -> some IntentResult {
        let now = Date()
        for activity in Activity<TimerActivityAttributes>.activities
        where activity.attributes.routineId == "pomodoro" {
            var state = activity.content.state
            guard state.pausedAt == nil, let endsAt = state.endsAt, endsAt > now else { continue }
            state.pausedAt = now
            await activity.update(ActivityContent(state: state, staleDate: nil))
        }
        await PomodoroAlert.stash()
        PomodoroPendingActions.post(["action": "pause", "pausedAtMs": now.timeIntervalSince1970 * 1000])
        return .result()
    }
}

// Live Activity'nin pomodoro "Devam et" butonu: bitiş, duraklatılan süre kadar ileri kayar.
struct PomodoroResumeIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Pomodoroya Devam Et"

    init() {}

    func perform() async throws -> some IntentResult {
        let now = Date()
        for activity in Activity<TimerActivityAttributes>.activities
        where activity.attributes.routineId == "pomodoro" {
            var state = activity.content.state
            guard let pausedAt = state.pausedAt, let endsAt = state.endsAt else { continue }
            let newEndsAt = endsAt.addingTimeInterval(now.timeIntervalSince(pausedAt))
            state.pausedAt = nil
            state.endsAt = newEndsAt
            await activity.update(ActivityContent(state: state, staleDate: nil))
            await PomodoroAlert.restore(at: newEndsAt)
        }
        PomodoroPendingActions.post(["action": "resume", "resumedAtMs": now.timeIntervalSince1970 * 1000])
        return .result()
    }
}

// Uygulamada seçili renk (LiveActivityModule.setAccentColor yazar); yeni oluşturulan kart durumlarına eklenir.
enum LiveActivityAccent {
    private static let key = "ut_live_activity_accent"
    static var hex: String? {
        get { UserDefaults.standard.string(forKey: key) }
        set { UserDefaults.standard.set(newValue, forKey: key) }
    }
}

// Duraklat/devam et kilit ekranından basıldığında uygulamanın JS'i henüz ayakta olmayabilir (event kaybolur).
// Bu yüzden işlem sıraya yazılır; JS hem event gelince hem açılışta sırayı LiveActivityModule.takePendingPomodoroActions
// ile alıp uygular (util/pomodoroStore.js → applyNative).
enum PomodoroPendingActions {
    private static let key = "ut_pomodoro_pending_actions"

    static func post(_ action: [String: Any]) {
        let d = UserDefaults.standard
        var list = d.array(forKey: key) as? [[String: Any]] ?? []
        list.append(action)
        d.set(list, forKey: key)
        NotificationCenter.default.post(name: .pomodoroActionFromNotification, object: nil, userInfo: ["action": "pending"])
    }

    static func take() -> [[String: Any]] {
        let d = UserDefaults.standard
        let list = d.array(forKey: key) as? [[String: Any]] ?? []
        d.removeObject(forKey: key)
        return list
    }

    static func clear() { UserDefaults.standard.removeObject(forKey: key) }
}

// "Süre doldu" uyarısı (util/pomodoroNotifications.js, notifee id'si "pomodoro-alert"): duraklatınca kaldırılır,
// içeriği saklanır; devam edilince aynı içerikle (dil uygulamadaki gibi kalır) yeni bitişe kurulur.
enum PomodoroAlert {
    private static let id = "pomodoro-alert"
    private static let titleKey = "ut_pomodoro_alert_title"
    private static let bodyKey = "ut_pomodoro_alert_body"

    static func stash() async {
        let center = UNUserNotificationCenter.current()
        if let request = await center.pendingNotificationRequests().first(where: { $0.identifier == id }) {
            UserDefaults.standard.set(request.content.title, forKey: titleKey)
            UserDefaults.standard.set(request.content.body, forKey: bodyKey)
        }
        center.removePendingNotificationRequests(withIdentifiers: [id])
    }

    static func restore(at date: Date) async {
        let d = UserDefaults.standard
        guard let title = d.string(forKey: titleKey) else { return }
        let interval = date.timeIntervalSinceNow
        guard interval > 1 else { return }
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = d.string(forKey: bodyKey) ?? ""
        content.sound = .default
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
        try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
    }
}

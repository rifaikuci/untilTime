import Foundation
import ActivityKit
import React
import os.log
import SharedActivityAttributes

private let liveActivityLog = Logger(subsystem: "com.rifaikuci.untiltime.app", category: "LiveActivityModule")

// util/timerNotifications.js'in iOS karşılığı: showTimerNotification/hideTimerNotification
// buraya (NativeModules.LiveActivityModule) düşer. Aktif Live Activity'ler routineId'ye göre
// bellekte tutulur - App.js'in cold-start reconciliation'ı zaten sunucudan gelen güncel
// listeye göre başlat/bitir çağırdığından, uygulama yeniden açıldığında burada ayrıca bir
// persistans/registry'e gerek yok (Android'deki AsyncStorage registry'nin aksine).
@objc(LiveActivityModule)
class LiveActivityModule: RCTEventEmitter {
    private var activities: [String: Activity<TimerActivityAttributes>] = [:]
    private var notificationObserver: NSObjectProtocol?

    private var pomodoroActionObserver: NSObjectProtocol?

    override init() {
        super.init()
        notificationObserver = NotificationCenter.default.addObserver(
            forName: .timerStoppedFromNotification,
            object: nil,
            queue: .main
        ) { [weak self] notification in
            guard let routineId = notification.userInfo?["routineId"] as? String else { return }
            self?.sendEvent(withName: "TimerStoppedFromNotification", body: ["routineId": routineId])
        }

        // PomodoroStopIntent/PomodoroSkipIntent (TimerWidget/) buradan JS'e haber verir -
        // util/pomodoroNotifications.js'teki NativeEventEmitter dinleyicisi bu event'i alıp
        // AsyncStorage'daki durumu günceller.
        pomodoroActionObserver = NotificationCenter.default.addObserver(
            forName: .pomodoroActionFromNotification,
            object: nil,
            queue: .main
        ) { [weak self] notification in
            guard let userInfo = notification.userInfo else { return }
            self?.sendEvent(withName: "PomodoroActionFromNotification", body: userInfo)
        }
    }

    deinit {
        if let notificationObserver {
            NotificationCenter.default.removeObserver(notificationObserver)
        }
        if let pomodoroActionObserver {
            NotificationCenter.default.removeObserver(pomodoroActionObserver)
        }
    }

    override func supportedEvents() -> [String]! {
        ["TimerStoppedFromNotification", "PomodoroActionFromNotification"]
    }

    override static func requiresMainQueueSetup() -> Bool { false }

    @objc(setApiContext:deviceKey:token:language:)
    func setApiContext(_ base: String, deviceKey: String, token: String, language: String) {
        let d = UserDefaults.standard
        d.set(base, forKey: "ut_api_base")
        d.set(deviceKey, forKey: "ut_device_key")
        d.set(language, forKey: "ut_api_lang")
        if token.isEmpty { d.removeObject(forKey: "ut_auth_token") } else { d.set(token, forKey: "ut_auth_token") }
    }

    @objc(areActivitiesEnabled:rejecter:)
    func areActivitiesEnabled(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
        resolve(ActivityAuthorizationInfo().areActivitiesEnabled)
    }

    @objc(startActivity:deviceId:routineTimesId:startedAtMs:title:emoji:resolver:rejecter:)
    func startActivity(
        _ routineId: String,
        deviceId: String,
        routineTimesId: String,
        startedAtMs: NSNumber,
        title: String,
        emoji: String,
        resolver resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            resolve(false)
            return
        }

        // Kullanıcı bu çalışmanın kartını X ile gizlediyse (RoutineHideIntent) yeniden açılmaz.
        if HiddenRoutineActivities.contains(routineId, startedAtMs: startedAtMs.doubleValue) {
            resolve(false)
            return
        }

        // Uygulama kapatılıp açıldığında (process yeniden başladığında) bu class'ın bellek içi
        // `activities` sözlüğü boşalır ama sistemdeki Live Activity kendi başına yaşamaya devam
        // eder. App.js'in her açılışta çalışan reconciliation'ı aynı routineId için tekrar
        // startActivity çağırabileceğinden, önce sistemdeki gerçek listeye (Activity.activities)
        // bakıp mükerrer activity oluşturmak yerine var olanı yeniden kullanıyoruz.
        let existingAll = Activity<TimerActivityAttributes>.activities
        liveActivityLog.log("startActivity routineId=\(routineId, privacy: .public), existing total=\(existingAll.count, privacy: .public), ids=\(existingAll.map { $0.attributes.routineId }.joined(separator: ","), privacy: .public)")

        if let existing = existingAll.first(where: { $0.attributes.routineId == routineId }) {
            liveActivityLog.log("reusing existing activity for routineId=\(routineId, privacy: .public)")
            activities[routineId] = existing
            resolve(true)
            return
        }

        let startedAt = Date(timeIntervalSince1970: startedAtMs.doubleValue / 1000)
        let attributes = TimerActivityAttributes(
            routineId: routineId,
            deviceId: deviceId,
            routineTimesId: routineTimesId,
            title: title,
            emoji: emoji
        )
        let state = TimerActivityAttributes.ContentState(startedAt: startedAt, accentHex: LiveActivityAccent.hex)

        do {
            let activity = try Activity.request(
                attributes: attributes,
                content: .init(state: state, staleDate: nil),
                pushType: nil
            )
            activities[routineId] = activity
            liveActivityLog.log("created new activity for routineId=\(routineId, privacy: .public), id=\(activity.id, privacy: .public)")
            resolve(true)
        } catch {
            liveActivityLog.error("failed to create activity for routineId=\(routineId, privacy: .public): \(error.localizedDescription, privacy: .public)")
            reject("live_activity_error", error.localizedDescription, error)
        }
    }

    // Pomodoro fazları arası otomatik geçişte (util/pomodoroNotifications.js) çağrılır: routineId
    // burada gerçek bir rutin değil, sabit "pomodoro" anahtarıdır (bkz. attributes.routineId).
    // startActivity'nin aksine attributes değişmez (ActivityAttributes immutable), bu yüzden faz
    // adı ContentState.phase üzerinden, süre de ContentState.endsAt üzerinden güncellenir.
    // extra: pomodoroSessionId/cycleIndex/linkedRoutineId/sessionsBeforeLongBreak - Live
    // Activity'nin "Atla"/"Durdur" butonlarının (PomodoroSkipIntent/PomodoroStopIntent) backend'e
    // doğru isteği atabilmesi için ihtiyaç duyduğu bağlam, ContentState üzerinden taşınıyor.
    @objc(updateActivityPhase:endsAtMs:phase:extra:resolver:rejecter:)
    func updateActivityPhase(
        _ routineId: String,
        endsAtMs: NSNumber,
        phase: String,
        extra: NSDictionary,
        resolver resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        guard let activity = activities[routineId]
            ?? Activity<TimerActivityAttributes>.activities.first(where: { $0.attributes.routineId == routineId })
        else {
            resolve(false)
            return
        }
        activities[routineId] = activity

        let endsAt = Date(timeIntervalSince1970: endsAtMs.doubleValue / 1000)
        let linkedRoutineIdRaw = extra["linkedRoutineId"] as? String
        let newState = TimerActivityAttributes.ContentState(
            startedAt: activity.content.state.startedAt,
            endsAt: endsAt,
            phase: phase,
            pomodoroSessionId: extra["pomodoroSessionId"].map { String(describing: $0) },
            cycleIndex: extra["cycleIndex"] as? Int,
            linkedRoutineId: (linkedRoutineIdRaw?.isEmpty ?? true) ? nil : linkedRoutineIdRaw,
            sessionsBeforeLongBreak: extra["sessionsBeforeLongBreak"] as? Int,
            pausedAt: (extra["pausedAtMs"] as? NSNumber).flatMap { $0.doubleValue > 0 ? Date(timeIntervalSince1970: $0.doubleValue / 1000) : nil },
            accentHex: LiveActivityAccent.hex
        )

        Task {
            await activity.update(ActivityContent(state: newState, staleDate: nil))
            resolve(true)
        }
    }

    // Uygulamada seçili renk (util/notificationColor.js): saklanır ve açık kartların sayacı hemen bu renge geçer.
    @objc(setAccentColor:resolver:rejecter:)
    func setAccentColor(
        _ hex: String,
        resolver resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        let changed = LiveActivityAccent.hex != hex
        LiveActivityAccent.hex = hex
        Task {
            for activity in Activity<TimerActivityAttributes>.activities where activity.content.state.accentHex != hex {
                var state = activity.content.state
                state.accentHex = hex
                await activity.update(ActivityContent(state: state, staleDate: nil))
            }
            resolve(changed)
        }
    }

    // Kilit ekranındaki Duraklat/Devam et (PomodoroPauseIntent/PomodoroResumeIntent) sıraya yazdığı işlemler.
    @objc(takePendingPomodoroActions:rejecter:)
    func takePendingPomodoroActions(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
        resolve(PomodoroPendingActions.take())
    }

    @objc(activeRoutineIds:rejecter:)
    func activeRoutineIds(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
        resolve(Activity<TimerActivityAttributes>.activities.map { $0.attributes.routineId })
    }

    @objc(endActivity:resolver:rejecter:)
    func endActivity(
        _ routineId: String,
        resolver resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        activities.removeValue(forKey: routineId)
        HiddenRoutineActivities.remove(routineId) // rutin durdu: sonraki başlatmada kart yine gösterilir
        Task {
            for activity in Activity<TimerActivityAttributes>.activities where activity.attributes.routineId == routineId {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
            resolve(true)
        }
    }
}

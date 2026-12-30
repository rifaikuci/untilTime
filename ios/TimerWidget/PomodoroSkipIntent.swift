import ActivityKit
import AppIntents
import SharedActivityAttributes
import Foundation

// Live Activity'nin pomodoro "Atla" butonu: mevcut fazı atla (pomodoro sayılmaz), sıradaki faza otomatik
// geç - uygulama içindeki "Atla" butonuyla (usePomodoroTimer.js -> advancePhase) birebir aynı
// davranış, sadece burada JS'e ulaşmadan doğrudan backend'e karşı çalışıyor (PomodoroStopIntent
// ile aynı gerekçe - bkz. PomodoroActionService.swift).
struct PomodoroSkipIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Fazı Atla"

    @Parameter(title: "pomodoroSessionId")
    var pomodoroSessionId: String

    @Parameter(title: "deviceId")
    var deviceId: String

    @Parameter(title: "phase")
    var phase: String

    @Parameter(title: "cycleIndex")
    var cycleIndex: Int

    @Parameter(title: "linkedRoutineId")
    var linkedRoutineId: String

    @Parameter(title: "sessionsBeforeLongBreak")
    var sessionsBeforeLongBreak: Int

    init() {
        pomodoroSessionId = ""
        deviceId = ""
        phase = "WORK"
        cycleIndex = 1
        linkedRoutineId = ""
        sessionsBeforeLongBreak = 4
    }

    init(
        pomodoroSessionId: String,
        deviceId: String,
        phase: String,
        cycleIndex: Int,
        linkedRoutineId: String,
        sessionsBeforeLongBreak: Int
    ) {
        self.pomodoroSessionId = pomodoroSessionId
        self.deviceId = deviceId
        self.phase = phase
        self.cycleIndex = cycleIndex
        self.linkedRoutineId = linkedRoutineId
        self.sessionsBeforeLongBreak = sessionsBeforeLongBreak
    }

    func perform() async throws -> some IntentResult {
        if let sessionIdInt = Int(pomodoroSessionId) {
            await PomodoroActionService.finishSession(
                pomodoroSessionId: sessionIdInt,
                deviceId: deviceId,
                status: "SKIPPED"
            )
        }

        let next = PomodoroActionService.nextPhase(
            currentPhase: phase,
            cycleIndex: cycleIndex,
            sessionsBeforeLongBreak: sessionsBeforeLongBreak
        )
        let nextRoutineId = next.phase == "WORK" && !linkedRoutineId.isEmpty ? linkedRoutineId : nil

        guard let started = await PomodoroActionService.startSession(
            deviceId: deviceId,
            routineId: nextRoutineId,
            sessionType: next.phase,
            cycleIndex: next.cycleIndex
        ) else {
            return .result()
        }

        let endsAtDate = Date().addingTimeInterval(TimeInterval(started.plannedSeconds))

        for activity in Activity<TimerActivityAttributes>.activities
        where activity.attributes.routineId == "pomodoro" {
            let newState = TimerActivityAttributes.ContentState(
                startedAt: activity.content.state.startedAt,
                endsAt: endsAtDate,
                phase: next.phase,
                pomodoroSessionId: String(started.pomodoroSessionId),
                cycleIndex: next.cycleIndex,
                linkedRoutineId: nextRoutineId,
                sessionsBeforeLongBreak: sessionsBeforeLongBreak,
                accentHex: activity.content.state.accentHex ?? LiveActivityAccent.hex
            )
            await activity.update(ActivityContent(state: newState, staleDate: nil))
        }

        NotificationCenter.default.post(
            name: .pomodoroActionFromNotification,
            object: nil,
            userInfo: [
                "action": "skip",
                "phase": next.phase,
                "cycleIndex": next.cycleIndex,
                "pomodoroSessionId": started.pomodoroSessionId,
                "endsAtMs": endsAtDate.timeIntervalSince1970 * 1000,
                "routineId": nextRoutineId ?? "",
            ]
        )

        return .result()
    }
}

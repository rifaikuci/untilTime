import Foundation

// util/pomodoroCore.js'deki startPhaseCore/finishPhaseCore ve util/pomodoroCore.js'deki
// getNextPhase'in iOS widget-extension/ana-uygulama karşılığı. RoutineStopService ile aynı
// kabul edilen v1 sınırı geçerli: burası JS'in offline kuyruğuna (enqueueAction) erişemez,
// ağ hatasında sessizce vazgeçilir. Live Activity'nin "Atla"/"Durdur" butonlarına basıldığında
// (PomodoroSkipIntent/PomodoroStopIntent) buradan doğrudan backend'e istek atılır.
enum PomodoroActionService {
    struct StartedSession {
        let pomodoroSessionId: Int
        let plannedSeconds: Int
    }

    // util/pomodoroCore.js'deki getNextPhase ile birebir aynı mantık - iki tarafın da aynı
    // kuralı uygulaması gerekiyor çünkü bu karar burada (native intent içinde) veriliyor.
    static func nextPhase(currentPhase: String, cycleIndex: Int, sessionsBeforeLongBreak: Int) -> (phase: String, cycleIndex: Int) {
        let perCycle = sessionsBeforeLongBreak > 0 ? sessionsBeforeLongBreak : 4

        switch currentPhase {
        case "IDLE", "SHORT_BREAK", "LONG_BREAK":
            let nextCycleIndex = currentPhase == "IDLE" ? 1 : cycleIndex + 1
            return ("WORK", nextCycleIndex)
        default: // "WORK"
            let isLongBreakDue = cycleIndex % perCycle == 0
            return (isLongBreakDue ? "LONG_BREAK" : "SHORT_BREAK", cycleIndex)
        }
    }

    static func phaseLabel(_ phase: String) -> String {
        switch phase {
        case "WORK": return "Odaklanma"
        case "SHORT_BREAK": return "Kısa Mola"
        case "LONG_BREAK": return "Uzun Mola"
        default: return "Pomodoro"
        }
    }

    static func finishSession(pomodoroSessionId: Int, deviceId: String, status: String) async {
        guard let url = URL(string: "https://rifaikuci.com/untilTime/") else { return }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")

        let body: [String: Any] = [
            "method": "finishPomodoroSession",
            "deviceId": deviceId,
            "pomodoroSessionId": pomodoroSessionId,
            "status": status,
            "clientEndedAt": Int(Date().timeIntervalSince1970 * 1000),
        ]
        request.httpBody = try? JSONSerialization.data(withJSONObject: body)

        do {
            _ = try await URLSession.shared.data(for: request)
        } catch {
            // Bilinen sınırlama: RoutineStopService.swift'teki ile aynı gerekçe.
        }
    }

    static func startSession(deviceId: String, routineId: String?, sessionType: String, cycleIndex: Int) async -> StartedSession? {
        guard let url = URL(string: "https://rifaikuci.com/untilTime/") else { return nil }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")

        var body: [String: Any] = [
            "method": "startPomodoroSession",
            "deviceId": deviceId,
            "sessionType": sessionType,
            "cycleIndex": cycleIndex,
            "clientStartedAt": Int(Date().timeIntervalSince1970 * 1000),
        ]
        if let routineId, let routineIdInt = Int(routineId) {
            body["routineId"] = routineIdInt
        }
        request.httpBody = try? JSONSerialization.data(withJSONObject: body)

        do {
            let (data, _) = try await URLSession.shared.data(for: request)
            guard
                let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                json["success"] as? Bool == true,
                let sessionId = json["pomodoroSessionId"] as? Int,
                let plannedSeconds = json["plannedSeconds"] as? Int
            else {
                return nil
            }
            return StartedSession(pomodoroSessionId: sessionId, plannedSeconds: plannedSeconds)
        } catch {
            return nil
        }
    }
}

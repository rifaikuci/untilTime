import Foundation

// util/routineTimerCore.js'deki stopRoutineCore'un iOS widget-extension karşılığı: aynı
// finishRoutineTimes endpoint'ine aynı payload şekliyle POST atar. Ana uygulama React ağacı
// dışında (extension process'inde) çalıştığından JS tarafındaki offline kuyruk
// (enqueueAction/syncPendingData) buradan erişilebilir değil - ağ hatasında sessizce
// vazgeçilir. Kabul edilen v1 sınırı: extension offline'ken durdurma sunucuya yansımaz,
// bir sonraki reconciliation da bunu düzeltmez (sunucu hâlâ aktif görür).
enum RoutineStopService {
    static func stop(routineId: String, deviceId: String, routineTimesId: String) async {
        guard let url = URL(string: "https://rifaikuci.com/untilTime/") else { return }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")

        let body: [String: Any] = [
            "method": "finishRoutineTimes",
            "routineId": routineId,
            "deviceId": deviceId,
            "routineTimesId": Int(routineTimesId) ?? 0,
            "clientEndedAt": Int(Date().timeIntervalSince1970 * 1000),
        ]
        request.httpBody = try? JSONSerialization.data(withJSONObject: body)

        do {
            _ = try await URLSession.shared.data(for: request)
        } catch {
            // Bilinen sınırlama: yukarıdaki yorumda açıklandı.
        }
    }
}

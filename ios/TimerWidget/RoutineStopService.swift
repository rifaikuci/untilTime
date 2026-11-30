import Foundation

// Kilit ekranı düğmeleri React ağacının dışında çalışır. API adresi, cihaz anahtarı ve oturum anahtarı JS tarafından
// (LiveActivityModule.setApiContext) buraya yazılır. LiveActivityIntent ana uygulama sürecinde çalıştığı için
// UserDefaults.standard yeterlidir. Oturum anahtarı olmadan API isteği misafir sayar ve hesabın kaydını bulamaz.
enum ApiContext {
    static func request() -> URLRequest? {
        let d = UserDefaults.standard
        guard let base = d.string(forKey: "ut_api_base"), let url = URL(string: base),
              let device = d.string(forKey: "ut_device_key"), !device.isEmpty else { return nil }
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(device, forHTTPHeaderField: "device-id")
        request.setValue(device, forHTTPHeaderField: "device-key")
        request.setValue(d.string(forKey: "ut_api_lang") ?? "tr", forHTTPHeaderField: "app-language")
        if let token = d.string(forKey: "ut_auth_token"), !token.isEmpty {
            request.setValue(token, forHTTPHeaderField: "auth-token")
        }
        return request
    }
}

// util/routineTimerCore.js'deki stopRoutineCore'un iOS widget-extension karşılığı: aynı
// finishRoutineTimes endpoint'ine aynı payload şekliyle POST atar. Ana uygulama React ağacı
// dışında (extension process'inde) çalıştığından JS tarafındaki offline kuyruk
// (enqueueAction/syncPendingData) buradan erişilebilir değil - ağ hatasında sessizce
// vazgeçilir. Kabul edilen v1 sınırı: extension offline'ken durdurma sunucuya yansımaz,
// bir sonraki reconciliation da bunu düzeltmez (sunucu hâlâ aktif görür).
enum RoutineStopService {
    static func stop(routineId: String, deviceId: String, routineTimesId: String) async {
        guard var request = ApiContext.request() else { return }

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

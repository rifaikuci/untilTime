import Foundation
import AVFoundation
import React

// Pomodoro tik-tak sesi (util/tickPlayer.js buraya düşer).
// Sesler web'deki sentezden kaydedilmiş kısa WAV dosyalarıdır (TickSounds/, kaynak: scripts/ticks/):
// ses başına "hi" (tik) ve "lo" (tak), her birinin iki varyasyonu; her vuruşta biri rastgele seçilir.
// WebView'da çalınmaz: iOS'ta web sayfalarında ses kapalı olabiliyor.
// Ses oturumu AppDelegate'te .playback + .mixWithOthers: sessiz modda da çalar, müziği kesmez.
@objc(TickPlayer)
class TickPlayer: NSObject {
  private var players: [String: AVAudioPlayer] = [:]
  private var generation = 0
  private var sound = "clock"
  private var gain: Float = 0.36
  private var endsAt: Double = 0
  private var lastAt: Double = 0

  @objc static func requiresMainQueueSetup() -> Bool { false }

  // Vuruşlar bitişe tam saniye kalan anlarda çalar; çift saniyede "tik", tekte "tak" (web pomodoro.js ile aynı).
  @objc(start:volume:endsAt:)
  func start(_ sound: String, volume: NSNumber, endsAt: NSNumber) {
    DispatchQueue.main.async {
      self.generation += 1
      self.sound = sound
      self.gain = Self.gain(volume)
      self.endsAt = endsAt.doubleValue
      self.lastAt = 0
      self.activateSession()
      self.preload(sound)
      self.scheduleNext(self.generation)
    }
  }

  @objc func stop() {
    DispatchQueue.main.async { self.generation += 1 }
  }

  // Seçim sırasında kısa örnek: hemen bir "tik", bir saniye sonra bir "tak".
  @objc(preview:volume:)
  func preview(_ sound: String, volume: NSNumber) {
    DispatchQueue.main.async {
      let gain = Self.gain(volume)
      self.activateSession()
      self.preload(sound)
      self.play(sound, high: true, gain: gain)
      DispatchQueue.main.asyncAfter(deadline: .now() + 1) { self.play(sound, high: false, gain: gain) }
    }
  }

  // Algısal ses düzeyi: sürgüdeki değerin karesi (web: tick-sounds.js play()).
  private static func gain(_ volume: NSNumber) -> Float {
    let v = max(0, min(1, volume.floatValue))
    return v * v
  }

  private func scheduleNext(_ gen: Int) {
    let now = Date().timeIntervalSince1970 * 1000
    let from = max(now, lastAt)
    var at = endsAt - floor((endsAt - from) / 1000) * 1000
    if at <= from { at += 1000 }
    guard at < endsAt else { return }
    DispatchQueue.main.asyncAfter(deadline: .now() + max(0, at - now) / 1000) { [weak self] in
      guard let self = self, gen == self.generation else { return }
      self.lastAt = at
      let high = Int(((self.endsAt - at) / 1000).rounded()) % 2 == 0
      self.play(self.sound, high: high, gain: self.gain)
      self.scheduleNext(gen)
    }
  }

  private func activateSession() {
    try? AVAudioSession.sharedInstance().setActive(true)
  }

  private func names(_ sound: String) -> [String] {
    ["hi", "lo"].flatMap { side in (1...2).map { "tick_\(sound)_\(side)_\($0)" } }
  }

  private func preload(_ sound: String) {
    names(sound).forEach { _ = player($0) }
  }

  private func player(_ name: String) -> AVAudioPlayer? {
    if let p = players[name] { return p }
    guard let url = Bundle.main.url(forResource: name, withExtension: "wav", subdirectory: "TickSounds")
      ?? Bundle.main.url(forResource: name, withExtension: "wav"),
      let p = try? AVAudioPlayer(contentsOf: url) else { return nil }
    p.prepareToPlay()
    players[name] = p
    return p
  }

  private func play(_ sound: String, high: Bool, gain: Float) {
    let name = "tick_\(sound)_\(high ? "hi" : "lo")_\(Int.random(in: 1...2))"
    guard let p = player(name) ?? player("tick_clock_\(high ? "hi" : "lo")_1") else { return }
    p.currentTime = 0
    p.volume = gain
    p.play()
  }
}

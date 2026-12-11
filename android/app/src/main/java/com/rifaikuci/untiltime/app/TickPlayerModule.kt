package com.rifaikuci.untiltime.app

import android.media.AudioAttributes
import android.media.SoundPool
import android.os.Handler
import android.os.Looper
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

// Pomodoro tik-tak sesi (util/tickPlayer.js buraya düşer); iOS'taki TickPlayer.swift'in karşılığı.
// Sesler web'deki sentezden kaydedilmiş kısa WAV dosyalarıdır (res/raw/tick_<ses>_<hi|lo>_<1|2>.wav, kaynak: scripts/ticks/).
class TickPlayerModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private val handler = Handler(Looper.getMainLooper())
  private val pool: SoundPool = SoundPool.Builder()
    .setMaxStreams(4)
    .setAudioAttributes(
      AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
    )
    .build()
  private val ids = mutableMapOf<String, Int>()
  private val loaded = mutableSetOf<Int>()
  private var generation = 0
  private var sound = "clock"
  private var gain = 0.36f
  private var endsAt = 0.0
  private var lastAt = 0.0

  init {
    pool.setOnLoadCompleteListener { _, id, status -> if (status == 0) loaded.add(id) }
  }

  override fun getName() = "TickPlayer"

  // Vuruşlar bitişe tam saniye kalan anlarda çalar; çift saniyede "tik", tekte "tak" (web pomodoro.js ile aynı).
  @ReactMethod
  fun start(sound: String, volume: Double, endsAt: Double) {
    handler.post {
      generation += 1
      this.sound = sound
      gain = gainOf(volume)
      this.endsAt = endsAt
      lastAt = 0.0
      preload(sound)
      scheduleNext(generation)
    }
  }

  @ReactMethod
  fun stop() {
    handler.post { generation += 1 }
  }

  // Seçim sırasında kısa örnek: hemen bir "tik", bir saniye sonra bir "tak" (ilk yüklemede kısa bir gecikmeyle).
  @ReactMethod
  fun preview(sound: String, volume: Double) {
    handler.post {
      val g = gainOf(volume)
      preload(sound)
      handler.postDelayed({ play(sound, true, g) }, 120)
      handler.postDelayed({ play(sound, false, g) }, 1120)
    }
  }

  // Algısal ses düzeyi: sürgüdeki değerin karesi (web: tick-sounds.js play()).
  private fun gainOf(volume: Double): Float {
    val v = max(0.0, min(1.0, volume)).toFloat()
    return v * v
  }

  private fun scheduleNext(gen: Int) {
    val now = System.currentTimeMillis().toDouble()
    val from = max(now, lastAt)
    var at = endsAt - floor((endsAt - from) / 1000) * 1000
    if (at <= from) at += 1000
    if (at >= endsAt) return
    handler.postDelayed({
      if (gen != generation) return@postDelayed
      lastAt = at
      val high = ((endsAt - at) / 1000).roundToInt() % 2 == 0
      play(sound, high, gain)
      scheduleNext(gen)
    }, max(0.0, at - now).toLong())
  }

  private fun names(sound: String) = listOf("hi", "lo").flatMap { side -> (1..2).map { "tick_${sound}_${side}_$it" } }

  private fun preload(sound: String) {
    names(sound).forEach { soundId(it) }
  }

  private fun soundId(name: String): Int? {
    ids[name]?.let { return it }
    val res = context.resources.getIdentifier(name, "raw", context.packageName)
    if (res == 0) return null
    val id = pool.load(context, res, 1)
    ids[name] = id
    return id
  }

  private fun play(sound: String, high: Boolean, gain: Float) {
    val side = if (high) "hi" else "lo"
    val id = soundId("tick_${sound}_${side}_${(1..2).random()}") ?: soundId("tick_clock_${side}_1") ?: return
    if (id in loaded) pool.play(id, gain, gain, 1, 0, 1f)
  }

  override fun invalidate() {
    generation += 1
    pool.release()
    super.invalidate()
  }
}

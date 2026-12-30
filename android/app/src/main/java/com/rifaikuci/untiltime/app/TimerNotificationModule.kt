package com.rifaikuci.untiltime.app

import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.os.SystemClock
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.ReactApplication
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.modules.core.DeviceEventManagerModule

// Android'de pomodoro ve rutin bildirimleri (util/pomodoroNotifications.js, util/timerNotifications.js buraya düşer).
// notifee'nin standart şablonu sayacı başlık satırında küçük ve soluk gösterdiği için kendi görünümümüzü kullanıyoruz
// (res/layout/notification_timer.xml): logo, başlık, uygulama renginde büyük sayaç ve gizleme (X) düğmesi. Sayaç Android'in Chronometer'ı:
// JS arka planda dursa da akar. Pomodoro geri, rutin ileri sayar.
// Düğmeler TimerActionReceiver'a gelir; uygulama ayaktaysa JS'e olay, değilse headless görev (index.js).
class TimerNotificationModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  override fun getName() = "TimerNotification"

  // pausedAt > 0: duraklatıldı; sayaç kalan sürede durur, "Duraklat" yerine "Devam et" gösterilir.
  @ReactMethod
  fun showPomodoro(title: String, endsAt: Double, pausedAt: Double, color: String, pauseLabel: String, skipLabel: String, stopLabel: String, channelId: String) {
    val app = context.applicationContext
    val paused = pausedAt > 0
    val remaining = endsAt.toLong() - (if (paused) pausedAt.toLong() else System.currentTimeMillis())
    val views = timerViews(app, title, color, SystemClock.elapsedRealtime() + remaining, countDown = true, running = !paused && remaining > 0)
    views.setOnClickPendingIntent(R.id.timer_dismiss, actionIntent(app, KIND_POMODORO, ACTION_DISMISS, null))
    val builder = baseBuilder(app, channelId, title, views, "untiltime://pomodoro")
      .addAction(0, pauseLabel, actionIntent(app, KIND_POMODORO, if (paused) ACTION_RESUME else ACTION_PAUSE, null))
      .addAction(0, skipLabel, actionIntent(app, KIND_POMODORO, ACTION_SKIP, null))
      .addAction(0, stopLabel, actionIntent(app, KIND_POMODORO, ACTION_STOP, null))
    // Süre dolunca kalkar; yerine "Süre doldu" uyarısı gelir (sayaç eksiye düşmesin). Duraklatılmışken süre dolmaz.
    if (!paused && remaining > 0) builder.setTimeoutAfter(remaining)
    notify(app, POMODORO_ID, builder.build())
  }

  @ReactMethod
  fun hidePomodoro() {
    NotificationManagerCompat.from(context.applicationContext).cancel(POMODORO_ID)
  }

  // foreground: bu rutinin bildirimi RoutineTimerService'i ayakta tutar (Android 14+'ta kaydırılıp silinemez,
  // süreç arka planda öldürülmez). Aynı anda tek bir rutin "primary"dir; o bitince JS sıradakini primary yapar.
  @ReactMethod
  fun showRoutine(key: String, title: String, startedAt: Double, color: String, stopLabel: String, channelId: String, foreground: Boolean) {
    val app = context.applicationContext
    val base = SystemClock.elapsedRealtime() - (System.currentTimeMillis() - startedAt.toLong())
    val views = timerViews(app, title, color, base, countDown = false, running = true)
    views.setOnClickPendingIntent(R.id.timer_dismiss, actionIntent(app, KIND_ROUTINE, ACTION_DISMISS, key))
    val notification = baseBuilder(app, channelId, title, views, "untiltime://routine/$key")
      .addAction(0, stopLabel, actionIntent(app, KIND_ROUTINE, ACTION_STOP, key))
      .build()
    val id = routineId(key)
    if (!foreground) { notify(app, id, notification); return }
    val running = RoutineTimerService.instance
    if (running != null) running.attach(id, notification)
    else {
      RoutineTimerService.pending = id to notification
      try {
        ContextCompat.startForegroundService(app, Intent(app, RoutineTimerService::class.java))
      } catch (e: Exception) {
        // Arka plandan servis başlatılamadı (Android 12+): bildirim yine de gösterilir.
        RoutineTimerService.pending = null
        notify(app, id, notification)
      }
    }
  }

  @ReactMethod
  fun hideRoutine(key: String) {
    val id = routineId(key)
    // Servise bağlı bildirim silinemez: JS hemen ardından ya sıradaki rutini bağlar ya da servisi durdurur.
    if (RoutineTimerService.instance?.detachLater(id) == true) return
    NotificationManagerCompat.from(context.applicationContext).cancel(id)
  }

  @ReactMethod
  fun stopRoutineService() {
    RoutineTimerService.instance?.finish()
  }

  companion object {
    const val POMODORO_ID = 0x504F4D4F // "POMO"
    const val KIND_POMODORO = "pomodoro"
    const val KIND_ROUTINE = "routine"
    const val ACTION_PAUSE = "pause"
    const val ACTION_RESUME = "resume"
    const val ACTION_SKIP = "skip"
    const val ACTION_STOP = "stop"
    const val ACTION_DISMISS = "dismiss"
    const val EXTRA_KIND = "kind"
    const val EXTRA_ACTION = "action"
    const val EXTRA_ROUTINE = "routineId"
    const val EVENT = "TimerNotificationAction"
    const val TASK = "TimerNotificationAction"

    fun routineId(key: String) = "routine-timer-$key".hashCode()

    private fun timerViews(app: Context, title: String, color: String, base: Long, countDown: Boolean, running: Boolean) =
      RemoteViews(app.packageName, R.layout.notification_timer).apply {
        setTextViewText(R.id.timer_title, title)
        setChronometer(R.id.timer_clock, base, null, running)
        setChronometerCountDown(R.id.timer_clock, countDown)
        runCatching { setTextColor(R.id.timer_clock, Color.parseColor(color)) }
      }

    // open: dokununca açılacak ekran (App.js openFromTimerNotification; Linking ile gelir).
    private fun baseBuilder(app: Context, channelId: String, title: String, views: RemoteViews, open: String): NotificationCompat.Builder {
      val builder = NotificationCompat.Builder(app, channelId)
        .setSmallIcon(R.drawable.ic_notification_logo)
        .setContentTitle(title)
        .setStyle(NotificationCompat.DecoratedCustomViewStyle())
        .setCustomContentView(views)
        .setOngoing(true)
        .setAutoCancel(false)
        .setOnlyAlertOnce(true)
        .setShowWhen(false)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setCategory(NotificationCompat.CATEGORY_PROGRESS)
      // ACTION_VIEW + veri: React Native bunu açılışta Linking.getInitialURL, açıkken "url" olayı olarak verir.
      val tap = Intent(Intent.ACTION_VIEW, Uri.parse(open), app, MainActivity::class.java)
      builder.setContentIntent(PendingIntent.getActivity(app, open.hashCode(), tap, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
      return builder
    }

    private fun actionIntent(app: Context, kind: String, action: String, routine: String?): PendingIntent {
      val intent = Intent(app, TimerActionReceiver::class.java)
        .putExtra(EXTRA_KIND, kind).putExtra(EXTRA_ACTION, action).putExtra(EXTRA_ROUTINE, routine)
      val code = "$kind:$action:${routine ?: ""}".hashCode()
      return PendingIntent.getBroadcast(app, code, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    fun notify(app: Context, id: Int, notification: Notification) {
      try {
        NotificationManagerCompat.from(app).notify(id, notification)
      } catch (e: SecurityException) {
        // Bildirim izni yok.
      }
    }

    fun payload(intent: Intent): WritableMap = Arguments.createMap().apply {
      putString(EXTRA_KIND, intent.getStringExtra(EXTRA_KIND))
      putString(EXTRA_ACTION, intent.getStringExtra(EXTRA_ACTION))
      intent.getStringExtra(EXTRA_ROUTINE)?.let { putString(EXTRA_ROUTINE, it) }
    }
  }
}

class TimerActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.getStringExtra(TimerNotificationModule.EXTRA_ACTION) ?: return
    // Pomodoroyu gizle: yalnızca bildirim kalkar, pomodoro sürer (sıradaki fazda ya da uygulama açılınca geri gelir).
    // Rutin gizleme JS'e gider: servis devri ve "gizli" kaydı orada tutulur (util/timerNotifications.js).
    if (action == TimerNotificationModule.ACTION_DISMISS && intent.getStringExtra(TimerNotificationModule.EXTRA_KIND) == TimerNotificationModule.KIND_POMODORO) {
      NotificationManagerCompat.from(context).cancel(TimerNotificationModule.POMODORO_ID)
      return
    }
    val react = (context.applicationContext as? ReactApplication)?.reactHost?.currentReactContext
    if (react != null && react.hasActiveReactInstance()) {
      react.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit(TimerNotificationModule.EVENT, TimerNotificationModule.payload(intent))
      return
    }
    try {
      context.startService(Intent(context, TimerActionService::class.java).putExtras(intent))
      HeadlessJsTaskService.acquireWakeLockNow(context)
    } catch (e: Exception) {
      // Arka planda servis başlatılamadı: uygulama açılınca sunucudaki durum zaten benimsenir.
    }
  }
}

// Uygulama süreci kapalıyken bildirim düğmesi: index.js'teki "TimerNotificationAction" headless görevi çalışır.
class TimerActionService : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
    if (intent?.getStringExtra(TimerNotificationModule.EXTRA_ACTION) == null) return null
    return HeadlessJsTaskConfig(TimerNotificationModule.TASK, TimerNotificationModule.payload(intent), 30000, true)
  }
}

// Çalışan rutinlerin bildirimini ayakta tutan foreground servis (önceden notifee'nin servisiydi).
// Primary rutin değişirken servis durdurulmaz: yeni bildirim bağlanır, eskisi sonra silinir. Böylece Android 12+'nın
// arka planda servis başlatma yasağına takılmadan bildirimden durdurulan rutin sıradakine devredebilir.
class RoutineTimerService : Service() {
  private var currentId = 0
  private var removeAfterSwap = false

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    instance = this
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val first = pending
    pending = null
    if (first != null) attach(first.first, first.second)
    else if (currentId == 0) stopSelf() // Sistem yeniden başlattı ama gösterilecek rutin yok: JS açılışta yeniden kurar.
    return START_NOT_STICKY
  }

  fun attach(id: Int, notification: Notification) {
    val previous = currentId
    val type = if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0
    ServiceCompat.startForeground(this, id, notification, type)
    currentId = id
    if (previous != 0 && previous != id && removeAfterSwap) NotificationManagerCompat.from(this).cancel(previous)
    removeAfterSwap = false
  }

  fun detachLater(id: Int): Boolean {
    if (id != currentId) return false
    removeAfterSwap = true
    return true
  }

  fun finish() {
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    currentId = 0
    stopSelf()
  }

  override fun onDestroy() {
    if (instance === this) instance = null
    super.onDestroy()
  }

  companion object {
    @Volatile var instance: RoutineTimerService? = null
    @Volatile var pending: Pair<Int, Notification>? = null
  }
}

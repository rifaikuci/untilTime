/**
 * @format
 */

import {AppRegistry} from 'react-native';
import notifee from 'react-native-notify-kit';
import App from './App';
import {name as appName} from './app.json';
import {handleNotificationEvent} from './util/timerNotifications';
import {handlePomodoroNotificationEvent} from './util/pomodoroNotifications';
import {handleTimerNotificationAction, registerTimerNotificationActions} from './util/timerNotificationActions';
import {routineReminders} from './util/routineReminders';
import {taskReminders} from './util/taskReminders';
import {countdownReminders} from './util/countdownReminders';
import {EventType} from 'react-native-notify-kit';

// Component ağacının tamamen dışında, modül seviyesinde kaydedilmeli - uygulama arka
// planda/kapalıyken bildirimdeki "Durdur"/pomodoro "Atla"/"Durdur" aksiyonları buradan
// yakalanır (App.js'teki onForegroundEvent ise uygulama açıkken aynı olayları yakalar).
notifee.onBackgroundEvent(async (event) => {
  if (event.type === EventType.PRESS && routineReminders.isReminder(event.detail?.notification)) {
    routineReminders.pendingOpen = event.detail.notification;
  }
  if (event.type === EventType.PRESS && taskReminders.isReminder(event.detail?.notification)) {
    taskReminders.pendingOpen = event.detail.notification;
  }
  if (event.type === EventType.PRESS && countdownReminders.isReminder(event.detail?.notification)) {
    countdownReminders.pendingOpen = event.detail.notification;
  }
  await handleNotificationEvent(event);
  await handlePomodoroNotificationEvent(event);
});

// Uygulama süreci kapalıyken pomodoro/rutin bildirimindeki düğmeler (Android, TimerNotificationModule.kt).
AppRegistry.registerHeadlessTask('TimerNotificationAction', () => handleTimerNotificationAction);
// Uygulama ayaktayken aynı düğmeler olay olarak gelir.
registerTimerNotificationActions();

AppRegistry.registerComponent(appName, () => App);

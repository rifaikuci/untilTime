/**
 * @format
 */

import {AppRegistry} from 'react-native';
import notifee from 'react-native-notify-kit';
import App from './App';
import {name as appName} from './app.json';
import {handleNotificationEvent} from './util/timerNotifications';
import {handlePomodoroNotificationEvent} from './util/pomodoroNotifications';
import {routineReminders} from './util/routineReminders';
import {EventType} from 'react-native-notify-kit';

// Component ağacının tamamen dışında, modül seviyesinde kaydedilmeli - uygulama arka
// planda/kapalıyken bildirimdeki "Durdur"/pomodoro "Atla"/"Durdur" aksiyonları buradan
// yakalanır (App.js'teki onForegroundEvent ise uygulama açıkken aynı olayları yakalar).
notifee.onBackgroundEvent(async (event) => {
  if (event.type === EventType.PRESS && routineReminders.isReminder(event.detail?.notification)) {
    routineReminders.pendingOpen = event.detail.notification;
  }
  await handleNotificationEvent(event);
  await handlePomodoroNotificationEvent(event);
});

AppRegistry.registerComponent(appName, () => App);

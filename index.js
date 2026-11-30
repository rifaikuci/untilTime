/**
 * @format
 */

import {AppRegistry} from 'react-native';
import notifee from 'react-native-notify-kit';
import App from './App';
import {name as appName} from './app.json';
import {handleNotificationEvent} from './util/timerNotifications';
import {handlePomodoroNotificationEvent} from './util/pomodoroNotifications';

// Component ağacının tamamen dışında, modül seviyesinde kaydedilmeli - uygulama arka
// planda/kapalıyken bildirimdeki "Durdur"/pomodoro "Atla"/"Durdur" aksiyonları buradan
// yakalanır (App.js'teki onForegroundEvent ise uygulama açıkken aynı olayları yakalar).
notifee.onBackgroundEvent(async (event) => {
  await handleNotificationEvent(event);
  await handlePomodoroNotificationEvent(event);
});

AppRegistry.registerComponent(appName, () => App);

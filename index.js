/**
 * @format
 */

import {AppRegistry} from 'react-native';
import notifee from 'react-native-notify-kit';
import App from './App';
import {name as appName} from './app.json';
import {handleNotificationEvent} from './util/timerNotifications';

// Component ağacının tamamen dışında, modül seviyesinde kaydedilmeli - uygulama arka
// planda/kapalıyken bildirimdeki "Durdur" aksiyonu buradan yakalanır (App.js'teki
// onForegroundEvent ise uygulama açıkken aynı olayı yakalar).
notifee.onBackgroundEvent(handleNotificationEvent);

AppRegistry.registerComponent(appName, () => App);

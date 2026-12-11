import React, { useEffect, useState, useSyncExternalStore } from "react";
import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import notifee, { EventType } from "react-native-notify-kit";
import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createStackNavigator } from "@react-navigation/stack";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { Auth } from "./src/auth";
import Pomodoro from "./src/pomodoro";
import Routines from "./src/routines";
import RoutineDetail from "./src/routines/Detail";
import Countdowns from "./src/countdowns";
import Stats from "./src/stats";
import Guide from "./src/guide";
import Profile from "./src/profile";
import Motivation from "./src/motivation";
import More from "./src/more";
import Habits from "./src/habits";
import HabitDetail from "./src/habits/Detail";
import HabitYear from "./src/habits/Year";
import Tasks from "./src/tasks";
import { Icon } from "./components/ui";
import { ToastHost } from "./components/ui/extra";
import BadgeHost from "./components/ui/BadgeHost";
import UpdateHost from "./components/ui/UpdateHost";
import { appUpdate } from "./util/appUpdate";
import ZenHost from "./src/zen/ZenHost";
import AwakeHost from "./src/zen/AwakeHost";
import TickHost from "./src/zen/TickHost";
import { Loading } from "./components";
import { AuthProvider, useAuth } from "./constants/AuthContext";
import { FONT, ThemeProvider, useTheme } from "./constants/ThemeContext";
import { getLang, loadLang, subscribeLang, t } from "./util/i18n";
import { pomodoroStore } from "./util/pomodoroStore";
import { handlePomodoroNotificationEvent } from "./util/pomodoroNotifications";
import { initSession, refreshNativeContext } from "./util/session";
import { syncPendingData } from "./util/syncService";
import { routineNotif } from "./util/routineNotif";
import { routineReminders } from "./util/routineReminders";
import { routineStore } from "./util/routineStore";
import { taskReminders } from "./util/taskReminders";
import { countdownReminders } from "./util/countdownReminders";
import { countdownStore } from "./util/countdownStore";
import { goTo } from "./util/navTabs";
import { BACKEND_DEVICE_ID_KEY, handleNotificationEvent } from "./util/timerNotifications";
import createWebClient from "./webClient";
import { PageBack } from "./components/ui/PageBack";
import { PAGES, PAGE_KEYS, navTabs, useTabs } from "./util/navTabs";

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

// Alt menüye konabilen sayfalar (util/navTabs.js: hangileri seçili). Her biri iki kez kayıtlıdır:
// sekme olarak (geri oku yok) ve "…Page" adıyla geri oklu sayfa olarak (alt menüde değilken Diğer'den açılır).
const SCREENS = { Pomodoro, Routines, Habits, Tasks, Countdowns, Stats };
const wrap = (Screen, back) => (props) => (
  <PageBack.Provider value={back ? () => props.navigation.goBack() : null}><Screen {...props} /></PageBack.Provider>
);
const AS_TAB = Object.fromEntries(PAGE_KEYS.map((k) => [k, wrap(SCREENS[k], false)]));
const AS_PAGE = Object.fromEntries(PAGE_KEYS.map((k) => [k, wrap(SCREENS[k], true)]));
const tabIcon = (name) => ({ color }) => <Icon name={name} size={24} color={color} />;

const Tabs = () => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabs = useTabs();
  return (
    <Tab.Navigator screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.text3,
      tabBarLabelStyle: { fontFamily: FONT.medium, fontSize: 11 },
      tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 58 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + (Platform.OS === "android" ? 6 : 0) },
    }}>
      {tabs.map((name) => <Tab.Screen key={name} name={name} component={AS_TAB[name]} options={{ tabBarLabel: t(PAGES[name].label), title: t(PAGES[name].label), tabBarIcon: tabIcon(PAGES[name].icon) }} />)}
      <Tab.Screen name="More" component={More} options={{ tabBarLabel: t("Diğer"), title: t("Diğer"), tabBarIcon: tabIcon("dots-horizontal") }} />
    </Tab.Navigator>
  );
};

// Dil değişince ekranlar yeni dilde yeniden kurulur (key={lang}); bulunulan sekme ve sayfa korunur.
let navState;

const AppNavigator = () => {
  const { colors, isDark } = useTheme();
  const { isReady } = useAuth();
  const lang = useSyncExternalStore(subscribeLang, getLang);

  useEffect(() => { refreshNativeContext(); }, [lang]);

  if (!isReady) return <Loading />;

  const fonts = Object.fromEntries([["regular", FONT.regular], ["medium", FONT.medium], ["bold", FONT.semibold], ["heavy", FONT.semibold]].map(([k, fontFamily]) => [k, { fontFamily, fontWeight: "400" }]));
  return (
    <NavigationContainer key={lang} ref={navigationRef} initialState={navState} onStateChange={(state) => { navState = state; }} onReady={onNavReady} theme={{ dark: isDark, fonts, colors: { primary: colors.primary, background: colors.bg, card: colors.surface, text: colors.text, border: colors.border, notification: colors.primary } }}>
      <Stack.Navigator screenOptions={{ headerShown: false, cardStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="Root" component={Tabs} />
        <Stack.Screen name="RoutineDetail" component={RoutineDetail} />
        <Stack.Screen name="HabitDetail" component={HabitDetail} />
        <Stack.Screen name="HabitYear" component={HabitYear} />
        {PAGE_KEYS.map((k) => <Stack.Screen key={k} name={`${k}Page`} component={AS_PAGE[k]} />)}
        <Stack.Screen name="Guide" component={Guide} />
        <Stack.Screen name="Profile" component={Profile} />
        <Stack.Screen name="Motivation" component={Motivation} />
        <Stack.Screen name="AuthEntry" component={Auth} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

// Rutin hatırlatmasına dokununca o rutinin detayı açılır (uygulama kapalıyken açıldıysa navigasyon hazır olunca).
const navigationRef = createNavigationContainerRef();
let pendingRoutineId = null;
// Görev hatırlatmasına dokununca Görevler sayfası açılır.
let pendingTasks = false;
const openTasks = () => goTo(navigationRef, "Tasks");
// Geri sayım hatırlatmasına dokununca Geri sayım sayfası o geri sayım seçili açılır.
let pendingCountdown = false;
const openCountdowns = () => goTo(navigationRef, "Countdowns");
const openRoutineFromReminder = (notification) => {
  if (countdownReminders.isReminder(notification)) {
    const id = Number(notification.data.countdownId);
    if (id) countdownStore.select(id);
    if (navigationRef.isReady()) openCountdowns(); else pendingCountdown = true;
    return;
  }
  if (taskReminders.isReminder(notification)) {
    if (navigationRef.isReady()) openTasks(); else pendingTasks = true;
    return;
  }
  if (!routineReminders.isReminder(notification)) return;
  const id = Number(notification.data.routineId);
  if (!id) return;
  if (navigationRef.isReady()) navigationRef.navigate("RoutineDetail", { id });
  else pendingRoutineId = id;
};
// Uygulamayı açan bildirim yalnızca ilk kurulumda işlenir (dil değişince gezinme yeniden kurulur).
let initialHandled = false;
const onNavReady = async () => {
  const first = !initialHandled;
  initialHandled = true;
  if (first && !pendingRoutineId && !pendingTasks && !pendingCountdown) {
    const initial = await notifee.getInitialNotification().catch(() => null);
    if (initial) openRoutineFromReminder(initial.notification);
  }
  if (!navigationRef.isReady()) return;
  if (pendingRoutineId) { navigationRef.navigate("RoutineDetail", { id: pendingRoutineId }); pendingRoutineId = null; }
  if (pendingTasks) { openTasks(); pendingTasks = false; }
  if (pendingCountdown) { openCountdowns(); pendingCountdown = false; }
};

// Cihazı API'ye tanıtır; çevrimdışıysa sessizce geçer.
const registerDevice = async () => {
  try {
    const client = await createWebClient();
    const { data } = await client.post("", { method: "deviceControl" });
    if (data?.id != null) await AsyncStorage.setItem(BACKEND_DEVICE_ID_KEY, String(data.id));
  } catch (error) {
    console.warn("deviceControl:", error?.message);
  }
};

const App = () => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      await loadLang();
      await initSession();
      await pomodoroStore.load();
      await navTabs.load();
      await routineNotif.load();
      setReady(true);
      registerDevice();
      // Rutin hatırlatmaları açılışta sunucudaki ayarlara göre düzenlenir (webde yapılan değişiklikler dahil).
      routineStore.load();
      taskReminders.sync();
      countdownStore.load();
      appUpdate.check();
    })();
    const unsubNet = NetInfo.addEventListener((s) => { if (s?.isConnected && s?.isInternetReachable !== false) syncPendingData().catch(() => {}); });
    const unsubApp = AppState.addEventListener("change", (s) => {
      if (s !== "active") return;
      const tapped = routineReminders.pendingOpen || taskReminders.pendingOpen || countdownReminders.pendingOpen;
      if (tapped) { openRoutineFromReminder(tapped); routineReminders.pendingOpen = null; taskReminders.pendingOpen = null; countdownReminders.pendingOpen = null; }
      routineStore.load();
      taskReminders.sync();
      countdownStore.load();
      appUpdate.check();
    });
    const unsubNotifee = notifee.onForegroundEvent(async (event) => {
      if (event.type === EventType.PRESS) openRoutineFromReminder(event.detail?.notification);
      await handleNotificationEvent(event);
      await handlePomodoroNotificationEvent(event);
    });
    return () => { unsubNet(); unsubApp.remove(); unsubNotifee(); };
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider>{ready ? <AuthProvider><AppNavigator /><ZenHost /><TickHost /><AwakeHost /><BadgeHost /><ToastHost /><UpdateHost /></AuthProvider> : null}</ThemeProvider>
    </SafeAreaProvider>
  );
};

export default App;

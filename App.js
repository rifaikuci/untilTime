import React, { useEffect, useState, useSyncExternalStore } from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import notifee from "react-native-notify-kit";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createStackNavigator } from "@react-navigation/stack";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthEntry, ForgotPassword, Login, Register } from "./src/auth";
import Pomodoro from "./src/pomodoro";
import Routines from "./src/routines";
import RoutineDetail from "./src/routines/Detail";
import Countdowns from "./src/countdowns";
import Stats from "./src/stats";
import More from "./src/more";
import Habits from "./src/habits";
import HabitDetail from "./src/habits/Detail";
import HabitYear from "./src/habits/Year";
import Tasks from "./src/tasks";
import { Icon } from "./components/ui";
import { ToastHost } from "./components/ui/extra";
import BadgeHost from "./components/ui/BadgeHost";
import ZenHost from "./src/zen/ZenHost";
import AwakeHost from "./src/zen/AwakeHost";
import { Loading } from "./components";
import { AuthProvider, useAuth } from "./constants/AuthContext";
import { FONT, ThemeProvider, useTheme } from "./constants/ThemeContext";
import { getLang, loadLang, subscribeLang, t } from "./util/i18n";
import { pomodoroStore } from "./util/pomodoroStore";
import { handlePomodoroNotificationEvent } from "./util/pomodoroNotifications";
import { initSession, refreshNativeContext } from "./util/session";
import { syncPendingData } from "./util/syncService";
import { BACKEND_DEVICE_ID_KEY, handleNotificationEvent } from "./util/timerNotifications";
import createWebClient from "./webClient";

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

const TABS = [
  ["Pomodoro", "Pomodoro", "timer-outline", Pomodoro],
  ["Routines", "Rutinler", "format-list-checks", Routines],
  ["Habits", "Alışkanlık", "checkbox-marked-outline", Habits],
  ["Tasks", "Görevler", "clipboard-check-outline", Tasks],
  ["More", "Diğer", "dots-horizontal", More],
];
const tabIcon = (name) => ({ color }) => <Icon name={name} size={24} color={color} />;

const Tabs = () => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.text3,
      tabBarLabelStyle: { fontFamily: FONT.medium, fontSize: 11 },
      tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 58 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + (Platform.OS === "android" ? 6 : 0) },
    }}>
      {TABS.map(([name, label, icon, component]) => <Tab.Screen key={name} name={name} component={component} options={{ tabBarLabel: t(label), title: t(label), tabBarIcon: tabIcon(icon) }} />)}
    </Tab.Navigator>
  );
};

const AppNavigator = () => {
  const { colors, isDark } = useTheme();
  const { isReady } = useAuth();
  const lang = useSyncExternalStore(subscribeLang, getLang);

  useEffect(() => { refreshNativeContext(); }, [lang]);

  if (!isReady) return <Loading />;

  const fonts = Object.fromEntries([["regular", FONT.regular], ["medium", FONT.medium], ["bold", FONT.semibold], ["heavy", FONT.semibold]].map(([k, fontFamily]) => [k, { fontFamily, fontWeight: "400" }]));
  return (
    <NavigationContainer key={lang} theme={{ dark: isDark, fonts, colors: { primary: colors.primary, background: colors.bg, card: colors.surface, text: colors.text, border: colors.border, notification: colors.primary } }}>
      <Stack.Navigator screenOptions={{ headerShown: false, cardStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="Root" component={Tabs} />
        <Stack.Screen name="RoutineDetail" component={RoutineDetail} />
        <Stack.Screen name="HabitDetail" component={HabitDetail} />
        <Stack.Screen name="HabitYear" component={HabitYear} />
        <Stack.Screen name="Countdowns" component={Countdowns} />
        <Stack.Screen name="Stats" component={Stats} />
        <Stack.Screen name="AuthEntry" component={AuthEntry} />
        <Stack.Screen name="AuthLogin" component={Login} />
        <Stack.Screen name="AuthRegister" component={Register} />
        <Stack.Screen name="AuthForgotPassword" component={ForgotPassword} />
      </Stack.Navigator>
    </NavigationContainer>
  );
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
      setReady(true);
      registerDevice();
    })();
    const unsubNet = NetInfo.addEventListener((s) => { if (s?.isConnected && s?.isInternetReachable !== false) syncPendingData().catch(() => {}); });
    const unsubNotifee = notifee.onForegroundEvent(async (event) => {
      await handleNotificationEvent(event);
      await handlePomodoroNotificationEvent(event);
    });
    return () => { unsubNet(); unsubNotifee(); };
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider>{ready ? <AuthProvider><AppNavigator /><ZenHost /><AwakeHost /><BadgeHost /><ToastHost /></AuthProvider> : null}</ThemeProvider>
    </SafeAreaProvider>
  );
};

export default App;

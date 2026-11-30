import React, { useEffect, useState } from "react";
import { Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createStackNavigator } from "@react-navigation/stack";
import { NavigationContainer } from "@react-navigation/native";
import {
  AddRoutine,
  AuthEntry,
  DetailRoutine,
  ForgotPassword,
  FullRoutine,
  Home,
  Login,
  Pomodoro,
  PomodoroSettings,
  Profile,
  Register,
} from "./src";
import { getDeviceInfo } from "./util/deviceInfo";
import axios from 'axios';
import { createDrawerNavigator } from "@react-navigation/drawer";
import { ThemeProvider, useTheme } from "./constants/ThemeContext";
import { AuthProvider, useAuth } from "./constants/AuthContext";
import CustomDrawerContent from "./components/CustomDrawerContent";
import { Loading } from "./components";
import NetInfo from "@react-native-community/netinfo";
import { syncPendingData } from "./util/syncService";
import notifee from "react-native-notify-kit";
import { BACKEND_DEVICE_ID_KEY, handleNotificationEvent, reconcileNotifications } from "./util/timerNotifications";
import { handlePomodoroNotificationEvent } from "./util/pomodoroNotifications";
import { reconcilePomodoroState } from "./util/usePomodoroTimer";
import createWebClient from "./webClient";

const Stack = createStackNavigator();
const Drawer = createDrawerNavigator();

// Uygulama açılışında: bildirim kaydında hâlâ aktif görünen ama backend'de artık aktif
// olmayan rutinlerin bildirimini temizler, backend'de aktif ama bildirimi eksik olanları
// (uygulama kapanıp yeniden açılmışsa) geri getirir. Ağ hatası varsa sessizce vazgeçilir -
// bu adım en son bilinen bildirim durumunu korumaktan başka bir şey yapmaz.
const reconcileActiveTimers = async (deviceId) => {
  try {
    const webClient = await createWebClient();
    const response = await webClient.post("", { method: "getRoutines", deviceId });
    const activeRoutines = (response.data || [])
      .filter((item) => item?.active === true || item?.active === 1 || item?.active === "1")
      .map((item) => ({
        id: item.id,
        deviceId,
        routineTimesId: item.routineTimesId ? Number(item.routineTimesId) : null,
        title: item.title,
        emoji: item.emoji,
        startedAtLocal: Date.now() - Number(item.totalSeconds || 0) * 1000,
      }));
    await reconcileNotifications(activeRoutines);
  } catch (error) {
    console.warn("Zamanlayıcı bildirimleri senkronize edilemedi (muhtemelen offline):", error?.message || error);
  }
};

const Root = () => {
  const { colors } = useTheme();

  return (
    <Drawer.Navigator
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerStyle: {
          width: 300,
          backgroundColor: colors.drawerBackground,
        },
        drawerType: 'slide',
        overlayColor: colors.modalOverlay,
        swipeEdgeWidth: 80,
      }}
    >
      <Drawer.Screen name="Home" component={Home} />
      <Drawer.Screen name="FullRoutine" component={FullRoutine} />
      <Drawer.Screen name="AddRoutine" component={AddRoutine} />
      <Drawer.Screen name="Pomodoro" component={Pomodoro} />
      <Drawer.Screen name="Profile" component={Profile} />
    </Drawer.Navigator>
  );
};

const AppNavigator = () => {
  const { colors, isDark } = useTheme();
  const { isReady: isAuthReady } = useAuth();

  if (!isAuthReady) {
    return <Loading />;
  }

  const navigationTheme = {
    dark: isDark,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.text,
      border: colors.border,
      notification: colors.primary,
    },
  };

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          cardStyle: { backgroundColor: colors.background },
          gestureEnabled: true,
          cardStyleInterpolator: ({ current: { progress } }) => ({
            cardStyle: {
              opacity: progress,
            },
          }),
        }}
        initialRouteName="Root"
      >
        <Stack.Screen name="Root" component={Root} />
        <Stack.Screen name="AddRoutine" component={AddRoutine} />
        <Stack.Screen name="DetailRoutine" component={DetailRoutine} />
        <Stack.Screen name="PomodoroSettings" component={PomodoroSettings} />
        <Stack.Screen name="AuthEntry" component={AuthEntry} />
        <Stack.Screen name="AuthLogin" component={Login} />
        <Stack.Screen name="AuthRegister" component={Register} />
        <Stack.Screen name="AuthForgotPassword" component={ForgotPassword} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

function App() {
  const [isDeviceInfoLoaded, setIsDeviceInfoLoaded] = useState(false);

  useEffect(() => {
    const initializeApp = async () => {

      try {
        try {
          const netState = await NetInfo.fetch();
          if (!netState?.isConnected || netState?.isInternetReachable === false) {
            Alert.alert("Hata", "Bağlantınızı kontrol ediniz");
          }
        } catch (netError) {
          console.warn("Initial network check failed:", netError?.message || netError);
        }

        const deviceInfo = await getDeviceInfo();

        if (deviceInfo.deviceID) {
          axios.defaults.headers = {
            'device-id': deviceInfo.deviceID,
            'app-version': deviceInfo.appVersion,
            'user-agent': deviceInfo.userAgent,
            'device-key': deviceInfo.deviceID,
            'platform': deviceInfo.systemName,
            'platform-version': deviceInfo.systemVersion,
            'brand-model': `${deviceInfo.deviceManufacturer}-${deviceInfo.model}`,
            'X-Forwarded-For': deviceInfo.ip,
            'mac-address': deviceInfo.macAddress,
            'push-token': '', // İleride FCM/APNS token alınca burası dolacak
            'notifications-enabled': 1
          };

          try {
            // Cihazı backend'e kaydet veya güncelle
            const deviceControlResponse = await axios.post('https://rifaikuci.com/untilTime/', {
              method: 'deviceControl'
            });
            console.log("Cihaz başarıyla backend'e kaydedildi/kontrol edildi.");

            const backendDeviceId = deviceControlResponse?.data?.id;
            if (backendDeviceId != null) {
              // React ağacı dışındaki bildirim event handler'ının (uygulama arka planda/kapalıyken
              // "Durdur" basıldığında) deviceId'ye erişebilmesi için AsyncStorage'a da yazılır.
              await AsyncStorage.setItem(BACKEND_DEVICE_ID_KEY, String(backendDeviceId));
              reconcileActiveTimers(backendDeviceId);
              reconcilePomodoroState(backendDeviceId).catch((error) => {
                console.warn("Pomodoro durumu senkronize edilemedi (muhtemelen offline):", error?.message || error);
              });
            }
          } catch (apiError) {
             // Offline açılış beklenen bir durum; RN'in kırmızı hata ekranını tetiklememek için warn.
             console.warn("Cihaz kaydedilirken API hatası (muhtemelen offline):", apiError.response?.data || apiError.message);
          }

          setIsDeviceInfoLoaded(true);
        } else {
          console.error("Device ID could not be obtained.");
          // Eğer ID alamazsak bile uygulamanın kilitlenmemesi için true yapabiliriz
          setIsDeviceInfoLoaded(true);
        }
      } catch (error) {
        console.error("An error occurred while obtaining device info:", error);
        // Hata olsa bile offline giriş için
        setIsDeviceInfoLoaded(true);
      }
    };

    initializeApp();

    // Bağlantı geri geldiğinde bekleyen (offline'da kuyruklanmış) işlemleri otomatik senkronize et.
    const unsubscribeNetInfo = NetInfo.addEventListener((state) => {
      if (state?.isConnected && state?.isInternetReachable !== false) {
        syncPendingData();
      }
    });

    // Uygulama açıkken bildirimdeki "Durdur"/pomodoro "Atla"/"Durdur" aksiyonları buradan
    // yakalanır (uygulama arka planda/kapalıyken index.js'teki onBackgroundEvent devreye girer).
    // notifee'nin tek bir global foreground listener'ı olduğundan iki ayrı işleyici yerine
    // ikisini de çağıran tek bir dispatcher kullanılıyor - her biri kendi ilgilenmediği
    // pressAction id'lerinde sessizce erken dönüyor.
    const unsubscribeNotifeeForeground = notifee.onForegroundEvent(async (event) => {
      await handleNotificationEvent(event);
      await handlePomodoroNotificationEvent(event);
    });

    return () => {
      unsubscribeNetInfo();
      unsubscribeNotifeeForeground();
    };
  }, []);

  return (
    <ThemeProvider>
      <AuthProvider>
        {isDeviceInfoLoaded ? <AppNavigator /> : <Loading />}
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;

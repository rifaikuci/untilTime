import React, { useEffect, useState } from "react";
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
  Register,
} from "./src";
import { getDeviceInfo } from "./util/deviceInfo";
import axios from 'axios';
import { createDrawerNavigator } from "@react-navigation/drawer";
import { ThemeProvider, useTheme } from "./constants/ThemeContext";
import { AuthProvider, useAuth } from "./constants/AuthContext";
import CustomDrawerContent from "./components/CustomDrawerContent";
import { Loading } from "./components";

import NetInfo from '@react-native-community/netinfo';
import { syncPendingData } from './util/syncService.js';

const Stack = createStackNavigator();
const Drawer = createDrawerNavigator();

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
    // İnternet durumunu dinle ve gelince sync et
    const unsubscribeNetInfo = NetInfo.addEventListener(state => {
      if (state.isConnected && state.isInternetReachable) {
        console.log("İnternet bağlantısı geldi, Sync kontrol ediliyor...");
        syncPendingData();
      }
    });

    const initializeApp = async () => {

      try {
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
            await axios.post('https://rifaikuci.com/untilTime/', {
              method: 'deviceControl'
            });
            console.log("Cihaz başarıyla backend'e kaydedildi/kontrol edildi.");
          } catch (apiError) {
             console.error("Cihaz kaydedilirken API hatası:", apiError.response?.data || apiError.message);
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

    // Component unmount olduğunda listener'ı temizle
    return () => unsubscribeNetInfo();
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

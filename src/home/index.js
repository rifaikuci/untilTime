import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, DeviceEventEmitter, FlatList, SafeAreaView, TouchableOpacity, View, RefreshControl, Text } from "react-native";
import createWebClient from "../../webClient";
import { AddCardItem, CardItem, Header, Loading } from "../../components";
import { useFocusEffect } from "@react-navigation/native";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES } from "../../constants/theme";
import { useTimerActions } from "../../util/timerActions";
import { TIMER_STOPPED_FROM_NOTIFICATION_EVENT } from "../../util/timerNotifications";

const normalizeRoutine = (item) => {
  const active = item?.active === true || item?.active === 1 || item?.active === "1";
  const totalSeconds = Number(item?.totalSeconds || 0);
  return {
    ...item,
    active,
    totalSeconds,
    routineTimesId: item?.routineTimesId ? Number(item.routineTimesId) : null,
    // Dikkat: CardItem'ın computeElapsed'i "totalSeconds + (şimdi - startedAtLocal)" formülünü
    // kullanıyor, yani startedAtLocal'ın gerçek başlangıç anı değil, totalSeconds'ın DOĞRU kabul
    // edildiği referans anı (fetch anı) olması gerekiyor. Geriye doğru (Date.now() - totalSeconds*1000)
    // hesaplanırsa totalSeconds fetch anında zaten diff'in içine gömülü olduğundan süre ikiye katlanır.
    startedAtLocal: active ? Date.now() : null,
  };
};

const Home = (props) => {
  const { colors } = useTheme();
  const routines = useRef([]);
  const deviceInfo = useRef({});
  const [isModalVisible, setModalVisible] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const selectedItem = useRef({});
  const [isLoading, setIsLoading] = useState(false);

  const patchRoutineInList = useCallback((routineId, patch) => {
    // Backend'in id'yi string mi number mı döndürdüğüne bağlı kalmamak için (bildirim olayı
    // her zaman string taşır) String() ile karşılaştırılıyor.
    routines.current = routines.current.map((routine) =>
      String(routine.id) === String(routineId) ? { ...routine, ...patch } : routine
    );
    setRefreshTick((prev) => prev + 1);
  }, []);

  // Bildirimden "Durdur" ile durdurulan bir rutin, açık kalan ekranda da anında yansısın.
  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(TIMER_STOPPED_FROM_NOTIFICATION_EVENT, ({ routineId }) => {
      patchRoutineInList(routineId, { active: false, totalSeconds: 0, routineTimesId: null, startedAtLocal: null });
    });
    return () => subscription.remove();
  }, [patchRoutineInList]);

  const handleAddItem = useCallback(() => {
    props.navigation.navigate("AddRoutine", {
      mode: "create",
      routineId: null,
      deviceId: null,
      mainPage: 1,
    });
  }, [props.navigation]);

  const fetchData = useCallback(async (showMainLoader = true) => {
    try {
      if (showMainLoader) setIsLoading(true);

      const WebClient = await createWebClient();
      const response = await WebClient.post("", { method: "deviceControl" });
      deviceInfo.current = response.data;

      if (response.data.id) {
        const routineResponse = await WebClient.post("", {
          method: "getRoutinesMainPage",
          deviceId: response.data.id,
        });
        routines.current = (routineResponse.data || []).map(normalizeRoutine);
        setRefreshTick((prev) => prev + 1);
      }
    } catch (error) {
      // Offline'da beklenen bir durum; RN'in kırmızı hata ekranını tetiklememek için warn.
      console.warn("Rutinler alınamadı (muhtemelen offline):", error?.message || error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const showInternetError = useCallback(() => {
    Alert.alert("Hata", "Interneti kontrol ediniz");
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    fetchData(false);
  }, [fetchData]);

  const handleDelete = useCallback(async (routineId) => {
    try {
      const WebClient = await createWebClient();
      const responseDelete = await WebClient.post("", {
        method: "deleteRoutine",
        routineId,
        deviceId: deviceInfo.current.id,
      });
      if (deviceInfo.current && responseDelete.data.success) {
        const routineResponse = await WebClient.post("", {
          method: "getRoutinesMainPage",
          deviceId: deviceInfo.current.id,
        });
        routines.current = (routineResponse.data || []).map(normalizeRoutine);
        setModalVisible(false);
        setRefreshTick((prev) => prev + 1);
      }
    } catch (error) {
      showInternetError();
    }
  }, [showInternetError]);

  const handleUpdateMainPage = useCallback(async (routineId) => {
    try {
      const WebClient = await createWebClient();
      const responseUpdate = await WebClient.post("", {
        method: "updateRoutineMainPage",
        routineId,
        deviceId: deviceInfo.current.id,
      });
      if (deviceInfo.current && responseUpdate.data.success) {
        const routineResponse = await WebClient.post("", {
          method: "getRoutinesMainPage",
          deviceId: deviceInfo.current.id,
        });
        routines.current = (routineResponse.data || []).map(normalizeRoutine);
        setModalVisible(false);
        setRefreshTick((prev) => prev + 1);
      }
    } catch (error) {
      showInternetError();
    }
  }, [showInternetError]);

  const handleUpdate = useCallback((item) => {
    setModalVisible(false);
    props.navigation.navigate("AddRoutine", {
      routineId: item.id,
      deviceId: deviceInfo.current.id,
      mainPage: item.isMainPage,
    });
  }, [props.navigation]);

  const { handlePlay, handleSave } = useTimerActions(deviceInfo.current.id, patchRoutineInList);

  const handleDetail = useCallback((x) => {
    props.navigation.navigate("DetailRoutine", { ...x, deviceId: deviceInfo.current.id });
  }, [props.navigation]);

  if (isLoading) {
    return <Loading />;
  }

  const renderItem = ({ item }) => (
    <TouchableOpacity onPress={() => handleDetail(item)} activeOpacity={0.9}>
      <CardItem
        navigation={props.navigation}
        isModalVisible={isModalVisible}
        setModalVisible={setModalVisible}
        selectedItem={selectedItem}
        item={item}
        handleDelete={handleDelete}
        handleMainPage={handleUpdateMainPage}
        handleUpdate={handleUpdate}
        handlePlay={handlePlay}
        handleSave={handleSave}
      />
    </TouchableOpacity>
  );

  const ListEmpty = () => (
    <View style={{
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 60,
    }}>
      <Text style={{ fontSize: 60, marginBottom: 16 }}>⏱️</Text>
      <Text style={{
        fontSize: SIZES.fontXl,
        fontWeight: '700',
        color: colors.text,
        marginBottom: 8,
      }}>
        Henüz rutin yok
      </Text>
      <Text style={{
        fontSize: SIZES.fontMd,
        color: colors.textSecondary,
        textAlign: 'center',
        paddingHorizontal: 40,
      }}>
        İlk rutininizi ekleyerek zamanınızı takip etmeye başlayın
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{
        flex: 1,
        paddingHorizontal: SIZES.baseContainerHorizontalMargin,
      }}>
        <Header goBack={false} title={"Rutinlerim"} navigation={props.navigation} />

        <FlatList
          data={routines.current}
          extraData={refreshTick}
          renderItem={renderItem}
          keyExtractor={(item, index) => item.id?.toString() || index.toString()}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 100 }}
          ListEmptyComponent={<ListEmpty />}
          ListFooterComponent={
            <AddCardItem title={"Yeni bir rutin ekleyin"} handleAddItem={handleAddItem} />
          }
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
        />
      </View>
    </SafeAreaView>
  );
};

export default Home;

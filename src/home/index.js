import React, { useCallback, useRef, useState } from "react";
import { FlatList, SafeAreaView, TouchableOpacity, View, RefreshControl, Text } from "react-native";
import createWebClient from "../../webClient";
import { AddCardItem, CardItem, Header, Loading } from "../../components";
import { useFocusEffect } from "@react-navigation/native";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES } from "../../constants/theme";
import { USE_DUMMY_DATA, DummyAPI } from "../../util/dummyData";

const normalizeRoutine = (item) => ({
  ...item,
  active: item?.active === true || item?.active === 1 || item?.active === "1",
  totalSeconds: Number(item?.totalSeconds || 0),
  routineTimesId: item?.routineTimesId ? Number(item.routineTimesId) : null,
});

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
    routines.current = routines.current.map((routine) =>
      routine.id === routineId ? { ...routine, ...patch } : routine
    );
    setRefreshTick((prev) => prev + 1);
  }, []);

  const handleAddItem = useCallback(() => {
    props.navigation.navigate("AddRoutine");
  }, [props.navigation]);

  const fetchData = useCallback(async (showMainLoader = true) => {
    try {
      if (showMainLoader) setIsLoading(true);

      if (USE_DUMMY_DATA) {
        deviceInfo.current = await DummyAPI.deviceControl();
        routines.current = (await DummyAPI.getRoutinesMainPage()).map(normalizeRoutine);
        setRefreshTick((prev) => prev + 1);
      } else {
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
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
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
    if (USE_DUMMY_DATA) {
      await DummyAPI.deleteRoutine(routineId);
      routines.current = (await DummyAPI.getRoutinesMainPage()).map(normalizeRoutine);
      setModalVisible(false);
      setRefreshTick((prev) => prev + 1);
      return;
    }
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
  }, []);

  const handleUpdateMainPage = useCallback(async (routineId) => {
    if (USE_DUMMY_DATA) {
      await DummyAPI.updateRoutineMainPage(routineId);
      routines.current = (await DummyAPI.getRoutinesMainPage()).map(normalizeRoutine);
      setModalVisible(false);
      setRefreshTick((prev) => prev + 1);
      return;
    }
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
  }, []);

  const handleUpdate = useCallback((item) => {
    setModalVisible(false);
    props.navigation.navigate("AddRoutine", {
      routineId: item.id,
      deviceId: deviceInfo.current.id,
      mainPage: item.isMainPage,
    });
  }, [props.navigation]);

  const handlePlay = useCallback(async (item) => {
    if (USE_DUMMY_DATA) {
      const result = await DummyAPI.startRoutineTimes(item.id);
      patchRoutineInList(item.id, {
        active: true,
        routineTimesId: result.routineTimesId,
        totalSeconds: Number(item.totalSeconds || 0),
      });
      return;
    }
    const WebClient = await createWebClient();
    const responseStart = await WebClient.post("", {
      method: "startRoutineTimes",
      routineId: item.id,
      deviceId: deviceInfo.current.id,
    });
    if (deviceInfo.current && responseStart.data.success) {
      patchRoutineInList(item.id, {
        active: true,
        routineTimesId: responseStart.data.routineTimesId,
        totalSeconds: Number(item.totalSeconds || 0),
      });
    }
  }, [patchRoutineInList]);

  const handleSave = useCallback(async (item) => {
    if (USE_DUMMY_DATA) {
      await DummyAPI.finishRoutineTimes(item.id);
      patchRoutineInList(item.id, { totalSeconds: 0, active: false, routineTimesId: null });
      return;
    }
    const WebClient = await createWebClient();
    const responseStart = await WebClient.post("", {
      method: "finishRoutineTimes",
      routineId: item.id,
      deviceId: deviceInfo.current.id,
      routineTimesId: item.routineTimesId,
    });
    if (deviceInfo.current && responseStart.data.success) {
      patchRoutineInList(item.id, { totalSeconds: 0, active: false, routineTimesId: null });
    }
  }, [patchRoutineInList]);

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

import React, { useCallback, useRef, useState } from "react";
import { FlatList, SafeAreaView, TouchableOpacity, View, RefreshControl, Text } from "react-native";
import createWebClient from "../../webClient";
import { AddCardItem, CardItem, Header, Loading } from "../../components";
import { useFocusEffect } from "@react-navigation/native";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES } from "../../constants/theme";
import { USE_DUMMY_DATA, DummyAPI } from "../../util/dummyData";

const Home = (props) => {
  const { colors } = useTheme();
  const routines = useRef([]);
  const deviceInfo = useRef({});
  const [isModalVisible, setModalVisible] = useState(false);
  const [, setRefresh] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const selectedItem = useRef({});
  const [isLoading, setIsLoading] = useState(false);

  const handleAddItem = useCallback(() => {
    props.navigation.navigate("AddRoutine");
  }, [props.navigation]);

  const fetchData = useCallback(async (showMainLoader = true) => {
    try {
      if (showMainLoader) setIsLoading(true);

      if (USE_DUMMY_DATA) {
        deviceInfo.current = await DummyAPI.deviceControl();
        routines.current = await DummyAPI.getRoutinesMainPage();
        setRefresh(prev => !prev);
      } else {
        const WebClient = await createWebClient();
        const response = await WebClient.post("", { method: "deviceControl" });
        deviceInfo.current = response.data;

        if (response.data.id) {
          const routineResponse = await WebClient.post("", {
            method: "getRoutinesMainPage",
            deviceId: response.data.id,
          });
          routines.current = routineResponse.data;
          setRefresh(prev => !prev);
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
      routines.current = await DummyAPI.getRoutinesMainPage();
      setModalVisible(false);
      setRefresh(prev => !prev);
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
      routines.current = routineResponse.data;
      setModalVisible(false);
      setRefresh(prev => !prev);
    }
  }, []);

  const handleUpdateMainPage = useCallback(async (routineId) => {
    if (USE_DUMMY_DATA) {
      await DummyAPI.updateRoutineMainPage(routineId);
      routines.current = await DummyAPI.getRoutinesMainPage();
      setModalVisible(false);
      setRefresh(prev => !prev);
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
      routines.current = routineResponse.data;
      setModalVisible(false);
      setRefresh(prev => !prev);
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
      routines.current.find((x) => x.id === item.id).active = true;
      routines.current.find((x) => x.id === item.id).routineTimesId = result.routineTimesId;
      setRefresh(prev => !prev);
      return;
    }
    const WebClient = await createWebClient();
    const responseStart = await WebClient.post("", {
      method: "startRoutineTimes",
      routineId: item.id,
      deviceId: deviceInfo.current.id,
    });
    if (deviceInfo.current && responseStart.data.success) {
      routines.current.find((x) => x.id === item.id).active = true;
      routines.current.find((x) => x.id === item.id).routineTimesId = responseStart.data.routineTimesId;
      setRefresh(prev => !prev);
    }
  }, []);

  const handleSave = useCallback(async (item) => {
    if (USE_DUMMY_DATA) {
      await DummyAPI.finishRoutineTimes(item.id);
      routines.current.find((x) => x.id === item.id).totalSeconds = 0;
      routines.current.find((x) => x.id === item.id).active = false;
      setRefresh(prev => !prev);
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
      routines.current.find((x) => x.id === item.id).totalSeconds = 0;
      routines.current.find((x) => x.id === item.id).active = false;
      setRefresh(prev => !prev);
    }
  }, []);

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

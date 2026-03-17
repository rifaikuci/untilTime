import React, { useCallback, useState } from "react";
import { FlatList, SafeAreaView, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { CardItem, Header, Loading } from "../../components";
import createWebClient from "../../webClient";
import Accordion from "react-native-collapsible/Accordion";
import * as Animatable from "react-native-animatable";
import Icon from "react-native-vector-icons/Feather";
import { showTimer } from "../../util/helper";
import { useFocusEffect } from "@react-navigation/native";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES, SHADOWS } from "../../constants/theme";
import { USE_DUMMY_DATA, DummyAPI } from "../../util/dummyData";

const DetailRoutine = (props) => {
  const { colors } = useTheme();
  const [isLoading, setIsLoading] = useState(true);
  const [activeSections, setActiveSections] = useState([]);
  const [timeType, setTimeType] = useState("DAILY");
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [active, setActive] = useState(false);
  const [records, setRecords] = useState([]);
  const deviceId = props.route.params.deviceId;
  const [routineTimesId, setRoutineTimesId] = useState(props.route.params.routineTimesId);

  const title = props.route.params.title;
  const emoji = props.route.params.emoji;
  const routineColor = props.route.params.color || colors.primary;
  const routineId = props.route.params.id;

  const timeFilters = [
    { key: "DAILY", label: "Bugün" },
    { key: "LAST_SEVEN_DAY", label: "7 Gün" },
    { key: "LAST_THIRTY_DAY", label: "30 Gün" },
    { key: "ALL", label: "Tümü" },
  ];

  useFocusEffect(
    useCallback(() => {
      fetchData(timeType);
    }, []),
  );

  const fetchData = async (timeTypeTemp) => {
    if (routineId) {
      try {
        setIsLoading(true);

        if (USE_DUMMY_DATA) {
          const data = await DummyAPI.getRoutineTimes(routineId, timeTypeTemp);
          setTotalSeconds(data.totalSeconds || 0);
          setActive(data.active === 1);
          setRoutineTimesId(data.activeRoutineTimesId ?? null);
          setRecords(data.records || []);
        } else {
          const WebClient = await createWebClient();
          const response = await WebClient.post("", {
            method: "getRoutineTimes",
            routineId: routineId,
            timeType: timeTypeTemp,
          });

          if (response.data) {
            setTotalSeconds(response.data.totalSeconds || 0);
            setActive(Number(response.data.active) === 1);
            setRoutineTimesId(response.data.activeRoutineTimesId ?? null);
            setRecords(response.data.records || []);
          }
        }
      } catch (error) {
        console.error("Error using WebClient:", error);
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleDelete = async () => {};
  const handleUpdateMainPage = async () => {};
  const handleUpdate = () => {};

  const handlePlay = async () => {
    if (USE_DUMMY_DATA) {
      const result = await DummyAPI.startRoutineTimes(routineId);
      setRoutineTimesId(result.routineTimesId);
      fetchData(timeType);
      return;
    }
    const WebClient = await createWebClient();
    const responseStart = await WebClient.post("", {
      method: "startRoutineTimes",
      routineId: routineId,
      deviceId: deviceId,
    });
    setRoutineTimesId(responseStart.data.routineTimesId);
    fetchData(timeType);
  };

  const handleSave = async () => {
    if (USE_DUMMY_DATA) {
      await DummyAPI.finishRoutineTimes(routineId);
      fetchData(timeType);
      return;
    }
    const WebClient = await createWebClient();
    const response = await WebClient.post("", {
      method: "finishRoutineTimes",
      routineId: routineId,
      deviceId: deviceId,
      routineTimesId: routineTimesId || 0,
    });

    if (!response?.data?.success) {
      console.warn("finishRoutineTimes failed:", response?.data?.message || response?.data);
    }

    fetchData(timeType);
  };

  const handleRadioChange = useCallback((radioName) => {
    setTimeType(radioName);
    fetchData(radioName);
  }, []);

  function renderHeader(section, key, isActive) {
    return (
      <Animatable.View
        duration={300}
        style={{
          backgroundColor: isActive ? colors.secondary : colors.card,
          padding: 16,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: isActive ? SIZES.radiusSm : 0,
          marginBottom: isActive ? 2 : 0,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View style={{ flex: 1 }}>
          <Text style={{
            color: isActive ? colors.textInverse : colors.text,
            fontSize: SIZES.fontMd,
            fontWeight: '600',
          }}>
            📅 {section.date}
          </Text>
        </View>
        <View style={{
          backgroundColor: isActive ? 'rgba(255,255,255,0.2)' : colors.drawerActiveItem,
          paddingHorizontal: 12,
          paddingVertical: 4,
          borderRadius: SIZES.radiusFull,
        }}>
          <Text style={{
            color: isActive ? colors.textInverse : colors.primary,
            fontSize: SIZES.fontSm,
            fontWeight: '700',
          }}>
            {showTimer(section.totalSeconds)}
          </Text>
        </View>
        <Icon
          name={isActive ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={isActive ? colors.textInverse : colors.icon}
          style={{ marginLeft: 8 }}
        />
      </Animatable.View>
    );
  }

  function renderContent(section) {
    return (
      <Animatable.View duration={300} animation={activeSections.length ? "fadeIn" : undefined}>
        <FlatList
          scrollEnabled={false}
          data={section.items}
          renderItem={({ item }) => (
            <View style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.divider,
              borderRadius: SIZES.radiusSm,
              padding: 14,
              marginLeft: 20,
              marginBottom: 4,
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Icon name="clock" size={14} color={colors.textSecondary} style={{ marginRight: 8 }} />
                <Text style={{
                  color: colors.text,
                  fontSize: SIZES.fontSm,
                  fontWeight: '400',
                }}>
                  {item.startDate}
                </Text>
              </View>
              <View style={{
                backgroundColor: colors.chipBg,
                paddingHorizontal: 10,
                paddingVertical: 3,
                borderRadius: SIZES.radiusFull,
              }}>
                <Text style={{
                  color: colors.primary,
                  fontSize: SIZES.fontXs,
                  fontWeight: '600',
                }}>
                  {showTimer(item.totalSeconds)}
                </Text>
              </View>
            </View>
          )}
          keyExtractor={(item, index) => `key-${index}`}
        />
      </Animatable.View>
    );
  }

  if (isLoading) {
    return <Loading />;
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingHorizontal: SIZES.baseContainerHorizontalMargin }}>
        <Header goBack={true} title={"Rutin Detay"} navigation={props.navigation} />

        {/* Timer Card */}
        <View style={{ marginBottom: 12 }}>
          <CardItem
            navigation={props.navigation}
            isDetail={true}
            settingsView={false}
            item={{ title: title, emoji: emoji, color: routineColor, totalSeconds: totalSeconds, active: active }}
            handleDelete={handleDelete}
            handleMainPage={handleUpdateMainPage}
            handleUpdate={handleUpdate}
            handlePlay={handlePlay}
            handleSave={handleSave}
          />
        </View>
      </View>

      {/* Time Filter Tabs */}
      <View style={{
        flexDirection: 'row',
        marginHorizontal: SIZES.baseContainerHorizontalMargin,
        backgroundColor: colors.card,
        borderRadius: SIZES.radiusMd,
        padding: 4,
        marginBottom: 12,
        ...SHADOWS.small,
      }}>
        {timeFilters.map((filter) => {
          const selected = timeType === filter.key;
          return (
          <TouchableOpacity
            key={filter.key}
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 12,
              borderRadius: SIZES.radiusSm,
              backgroundColor: selected ? colors.primary : 'transparent',
            }}
            onPress={() => handleRadioChange(filter.key)}
          >
            <Text style={{
              fontWeight: selected ? '700' : '600',
              color: selected ? colors.textInverse : colors.textSecondary,
            }}>
              {filter.label}
            </Text>
          </TouchableOpacity>
          );
        })}
      </View>

      {/* Records List */}
      <View style={{ flex: 1, paddingHorizontal: SIZES.baseContainerHorizontalMargin }}>
        {records.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 40 }}>
            <Text style={{ fontSize: 48, marginBottom: 12 }}>📊</Text>
            <Text style={{
              fontSize: SIZES.fontMd,
              color: colors.textSecondary,
              fontWeight: '500',
            }}>
              Bu dönem için kayıt bulunamadı
            </Text>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 40 }}
          >
            <Accordion
              activeSections={activeSections}
              sections={records}
              touchableComponent={TouchableOpacity}
              renderHeader={renderHeader}
              renderContent={renderContent}
              duration={400}
              onChange={(sections) => {
                setActiveSections(sections.includes(undefined) ? [] : sections);
              }}
              renderAsFlatList={false}
            />
          </ScrollView>
        )}
      </View>

    </SafeAreaView>
  );
};

export default DetailRoutine;

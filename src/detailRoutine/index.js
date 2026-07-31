import React, { useCallback, useEffect, useState } from "react";
import { DeviceEventEmitter, FlatList, SafeAreaView, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { CardItem, Header, Loading } from "../../components";
import createWebClient from "../../webClient";
import Accordion from "react-native-collapsible/Accordion";
import * as Animatable from "react-native-animatable";
import Icon from "react-native-vector-icons/Feather";
import { showTimer } from "../../util/helper";
import { useTimerActions } from "../../util/timerActions";
import { TIMER_STOPPED_FROM_NOTIFICATION_EVENT } from "../../util/timerNotifications";
import { useFocusEffect } from "@react-navigation/native";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES, SHADOWS } from "../../constants/theme";

const isTruthy = (value) => value === true || value === 1 || value === "1";

// Aktif bir rutin için "şimdi - geçen süre" formülüyle yerel bir başlangıç zaman damgası türetir.
// Bu sayede sayaç, sunucudan her fetch geldiğinde değil, her an (offline dahil) doğru hesaplanır.
const deriveStartedAtLocal = (active, totalSeconds) =>
  active ? Date.now() - Number(totalSeconds || 0) * 1000 : null;

const DetailRoutine = (props) => {
  const { colors } = useTheme();
  const [isLoading, setIsLoading] = useState(true);
  const [activeSections, setActiveSections] = useState([]);
  const [timeType, setTimeType] = useState("DAILY");
  const [totalSeconds, setTotalSeconds] = useState(Number(props.route.params.totalSeconds || 0));
  const [active, setActive] = useState(isTruthy(props.route.params.active));
  const [startedAtLocal, setStartedAtLocal] = useState(
    // Home/FullRoutine ekranından geliyorsa gerçek başlangıç anı zaten route.params'ta bulunur
    // (o an Home'dan bu ekrana geçerken geçen süre kaybolmasın diye); yoksa totalSeconds'tan türetilir.
    props.route.params.startedAtLocal ??
      deriveStartedAtLocal(isTruthy(props.route.params.active), props.route.params.totalSeconds)
  );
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

        const WebClient = await createWebClient();
        const response = await WebClient.post("", {
          method: "getRoutineTimes",
          routineId: routineId,
          timeType: timeTypeTemp,
        });

        if (response.data) {
          const freshActive = Number(response.data.active) === 1;
          const freshTotalSeconds = response.data.totalSeconds || 0;
          setTotalSeconds(freshTotalSeconds);
          setActive(freshActive);
          // Dikkat: getRoutineTimes'ın totalSeconds'ı Home/FullRoutine'deki gibi "sadece bu oturumun
          // süresi" değil, seçili aralığın (ör. bugünün) TÜM oturumlarının toplamı - önceki bitmiş
          // oturumlar dahil. deriveStartedAtLocal burada kullanılırsa o toplam "oturum süresiymiş" gibi
          // yeniden başlangıç noktası hesaplanır ve CardItem'ın computeElapsed'i üstüne tekrar ekleyip
          // süreyi ikiye katlar. Bunun yerine "totalSeconds şu an itibarıyla doğru" kabul edip referans
          // noktasını fetch anına sabitliyoruz; ileri tik'ler bunun üzerine eklenir.
          setStartedAtLocal(freshActive ? Date.now() : null);
          setRoutineTimesId(response.data.activeRoutineTimesId ?? null);
          setRecords(response.data.records || []);
        }
      } catch (error) {
        // Offline'da beklenen bir durum; ekranı kilitlemeye ya da kırmızı hata ekranına gerek yok,
        // elimizdeki en son bilinen (route params veya önceki fetch) veriyle devam ediyoruz.
        console.warn("getRoutineTimes alınamadı (muhtemelen offline):", error?.message || error);
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleDelete = async () => {};
  const handleUpdateMainPage = async () => {};
  const handleUpdate = () => {};

  const patchItem = useCallback((_routineId, patch) => {
    if ("active" in patch) setActive(patch.active);
    if ("routineTimesId" in patch) setRoutineTimesId(patch.routineTimesId);
    if ("totalSeconds" in patch) setTotalSeconds(patch.totalSeconds);
    if ("startedAtLocal" in patch) setStartedAtLocal(patch.startedAtLocal);
  }, []);

  const { handlePlay: startTimer, handleSave: stopTimer } = useTimerActions(deviceId, patchItem);

  const handlePlay = async () => {
    await startTimer({ id: routineId, routineTimesId, totalSeconds, title, emoji });
    fetchData(timeType);
  };

  const handleSave = async () => {
    await stopTimer({ id: routineId, routineTimesId, totalSeconds });
    fetchData(timeType);
  };

  // Bildirimden "Durdur" ile durdurulan rutin şu an bu ekranda açıksa, anında yansısın.
  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(TIMER_STOPPED_FROM_NOTIFICATION_EVENT, (payload) => {
      if (String(payload.routineId) !== String(routineId)) return;
      patchItem(routineId, { active: false, totalSeconds: 0, routineTimesId: null, startedAtLocal: null });
    });
    return () => subscription.remove();
  }, [patchItem, routineId]);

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
            color: isActive ? colors.textInverse : routineColor,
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
                  color: routineColor,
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
            item={{ title: title, emoji: emoji, color: routineColor, totalSeconds: totalSeconds, active: active, startedAtLocal: startedAtLocal }}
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
              backgroundColor: selected ? routineColor : 'transparent',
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
        {isLoading && records.length === 0 ? (
          <Loading />
        ) : records.length === 0 ? (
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

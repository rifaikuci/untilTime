import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, SafeAreaView, Text, TouchableOpacity, View } from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { useFocusEffect } from "@react-navigation/native";
import { Header, Loading } from "../../components";
import createWebClient from "../../webClient";
import { useTheme } from "../../constants/ThemeContext";
import { SHADOWS, SIZES } from "../../constants/theme";
import { PHASES, fetchPomodoroStats } from "../../util/pomodoroCore";
import { usePomodoroTimer } from "../../util/usePomodoroTimer";

const PHASE_LABELS = {
  [PHASES.IDLE]: "Hazır",
  [PHASES.WORK]: "Odaklanma",
  [PHASES.SHORT_BREAK]: "Kısa Mola",
  [PHASES.LONG_BREAK]: "Uzun Mola",
};

const formatTime = (totalSeconds) => {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

const Pomodoro = ({ navigation }) => {
  const { colors } = useTheme();
  const [deviceId, setDeviceId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [routines, setRoutines] = useState([]);
  const [selectedRoutineId, setSelectedRoutineId] = useState(null);
  const [stats, setStats] = useState({ todayCount: 0, weekCount: 0, streakDays: 0 });

  const pomodoro = usePomodoroTimer(deviceId);
  const isRunning = pomodoro.isRunning;

  useEffect(() => {
    const init = async () => {
      try {
        const webClient = await createWebClient();
        const deviceResponse = await webClient.post("", { method: "deviceControl" });
        const id = deviceResponse?.data?.id;
        if (id) {
          setDeviceId(id);
          const routinesResponse = await webClient.post("", { method: "getRoutinesMainPage", deviceId: id });
          setRoutines(routinesResponse?.data || []);
        }
      } catch (error) {
        console.warn("Pomodoro ekranı başlatılamadı (muhtemelen offline):", error?.message || error);
      } finally {
        setIsLoading(false);
      }
    };
    init();
  }, []);

  const refreshStats = useCallback(async () => {
    if (!deviceId) return;
    const data = await fetchPomodoroStats(deviceId);
    if (data) setStats(data);
  }, [deviceId]);

  // Ekran her odaklandığında (ör. Pomodoro Ayarları'ndan geri dönüldüğünde) hem istatistikler
  // hem de süre ayarları tazelenir - aksi halde az önce kaydedilen yeni süre, çalışıyorken
  // doğru kullanılsa da (backend authoritative) başlamadan önceki önizleme metninde eski
  // (varsayılan) değerde takılı kalıyordu.
  useFocusEffect(
    useCallback(() => {
      refreshStats();
      pomodoro.refreshSettings();
    }, [refreshStats, pomodoro.refreshSettings])
  );

  // Bir faz tamamlanıp yenisi başladığında (özellikle WORK bitişinde) sayaç ilerlemiş olabilir.
  useEffect(() => {
    if (pomodoro.phase === PHASES.SHORT_BREAK || pomodoro.phase === PHASES.LONG_BREAK) {
      refreshStats();
    }
  }, [pomodoro.phase, refreshStats]);

  const handleStart = useCallback(() => {
    pomodoro.start(selectedRoutineId);
  }, [pomodoro, selectedRoutineId]);

  if (isLoading) {
    return <Loading />;
  }

  const selectedRoutine = routines.find((r) => String(r.id) === String(pomodoro.routineId || selectedRoutineId));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1, paddingHorizontal: SIZES.baseContainerHorizontalMargin }}>
        <Header
          title="Pomodoro"
          navigation={navigation}
          rightIcon="settings"
          rightAction={() => navigation.navigate("PomodoroSettings")}
        />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
          {/* İstatistikler - göreve bağlı olmayan, tamamen pomodoro sayacına ait */}
          <View
            style={{
              flexDirection: "row",
              backgroundColor: colors.card,
              borderRadius: SIZES.radiusLg,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 16,
              marginBottom: 16,
              ...SHADOWS.small,
            }}
          >
            {[
              { label: "Bugün", value: stats.todayCount },
              { label: "Bu Hafta", value: stats.weekCount },
              { label: "Seri", value: `${stats.streakDays} gün` },
            ].map((stat, index) => (
              <View key={stat.label} style={{ flex: 1, alignItems: "center", borderLeftWidth: index === 0 ? 0 : 1, borderLeftColor: colors.divider }}>
                <Text style={{ color: colors.text, fontSize: SIZES.fontXl, fontWeight: "800" }}>{stat.value}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: SIZES.fontXs, marginTop: 2 }}>{stat.label}</Text>
              </View>
            ))}
          </View>

          {/* Faz kartı */}
          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: SIZES.radiusXl,
              borderWidth: 1,
              borderColor: colors.border,
              paddingVertical: 36,
              alignItems: "center",
              marginBottom: 20,
              ...SHADOWS.medium,
            }}
          >
            <Text style={{ color: colors.textSecondary, fontSize: SIZES.fontMd, fontWeight: "600", marginBottom: 8 }}>
              {isRunning ? `${PHASE_LABELS[pomodoro.phase]} · Tur ${pomodoro.cycleIndex}` : "Odaklanmaya hazır mısın?"}
            </Text>
            <Text style={{ color: colors.text, fontSize: SIZES.fontDisplay, fontWeight: "800", letterSpacing: 1 }}>
              {isRunning ? formatTime(pomodoro.remainingSeconds) : formatTime(pomodoro.settings.workMinutes * 60)}
            </Text>

            {selectedRoutine ? (
              <View style={{ flexDirection: "row", alignItems: "center", marginTop: 10 }}>
                <Text style={{ fontSize: SIZES.fontMd }}>{selectedRoutine.emoji}</Text>
                <Text style={{ color: colors.textSecondary, marginLeft: 6 }}>{selectedRoutine.title}</Text>
              </View>
            ) : null}

            <View style={{ flexDirection: "row", marginTop: 24 }}>
              {isRunning ? (
                <>
                  <TouchableOpacity
                    onPress={pomodoro.skip}
                    activeOpacity={0.8}
                    style={{
                      backgroundColor: colors.chipBg,
                      borderRadius: SIZES.radiusMd,
                      paddingVertical: 12,
                      paddingHorizontal: 24,
                      marginRight: 12,
                    }}
                  >
                    <Text style={{ color: colors.text, fontWeight: "700" }}>Atla</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={pomodoro.stop}
                    activeOpacity={0.8}
                    style={{
                      backgroundColor: colors.error,
                      borderRadius: SIZES.radiusMd,
                      paddingVertical: 12,
                      paddingHorizontal: 24,
                    }}
                  >
                    <Text style={{ color: colors.textInverse, fontWeight: "700" }}>Durdur</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity
                  onPress={handleStart}
                  activeOpacity={0.85}
                  style={{
                    backgroundColor: colors.primary,
                    borderRadius: SIZES.radiusMd,
                    paddingVertical: 14,
                    paddingHorizontal: 40,
                    ...SHADOWS.small,
                  }}
                >
                  <Text style={{ color: colors.textInverse, fontWeight: "800", fontSize: SIZES.fontMd }}>Başlat</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Opsiyonel rutin bağlama - sadece pomodoro çalışmıyorken değiştirilebilir */}
          {!isRunning && (
            <View style={{ marginBottom: 20 }}>
              <Text style={{ color: colors.text, fontWeight: "700", marginBottom: 10 }}>
                Bir rutine bağlamak ister misin? (opsiyonel)
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <TouchableOpacity
                  onPress={() => setSelectedRoutineId(null)}
                  activeOpacity={0.8}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: selectedRoutineId === null ? colors.primary : colors.chipBg,
                    borderRadius: SIZES.radiusFull,
                    paddingVertical: 8,
                    paddingHorizontal: 14,
                    marginRight: 8,
                  }}
                >
                  <Icon name="target" size={14} color={selectedRoutineId === null ? colors.textInverse : colors.textSecondary} />
                  <Text
                    style={{
                      color: selectedRoutineId === null ? colors.textInverse : colors.textSecondary,
                      fontWeight: "600",
                      marginLeft: 6,
                    }}
                  >
                    Bağımsız
                  </Text>
                </TouchableOpacity>
                {routines.map((routine) => {
                  const isSelected = String(selectedRoutineId) === String(routine.id);
                  return (
                    <TouchableOpacity
                      key={routine.id}
                      onPress={() => setSelectedRoutineId(routine.id)}
                      activeOpacity={0.8}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        backgroundColor: isSelected ? colors.primary : colors.chipBg,
                        borderRadius: SIZES.radiusFull,
                        paddingVertical: 8,
                        paddingHorizontal: 14,
                        marginRight: 8,
                      }}
                    >
                      <Text style={{ fontSize: SIZES.fontSm }}>{routine.emoji}</Text>
                      <Text
                        style={{
                          color: isSelected ? colors.textInverse : colors.textSecondary,
                          fontWeight: "600",
                          marginLeft: 6,
                        }}
                      >
                        {routine.title}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
};

export default Pomodoro;

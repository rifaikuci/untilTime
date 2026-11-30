import React, { useCallback, useEffect, useState } from "react";
import { SafeAreaView, ScrollView, Text, TouchableOpacity, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Header, Loading, UcButton } from "../../components";
import createWebClient from "../../webClient";
import { useTheme } from "../../constants/ThemeContext";
import { SHADOWS, SIZES } from "../../constants/theme";
import {
  DEFAULT_POMODORO_SETTINGS,
  fetchPomodoroSettings,
  updatePomodoroSettingsCore,
} from "../../util/pomodoroCore";

// constants/ThemeContext.js'deki cache-then-sync fikrinin pomodoro ayarları karşılığı: ekran
// açılır açılmaz son bilinen ayarlar anında gösterilir, arka planda backend'den tazelenir.
const SETTINGS_CACHE_KEY = "@untiltime/pomodoro_settings";

const WORK_PRESETS = [15, 20, 25, 30, 45, 50];
const SHORT_BREAK_PRESETS = [3, 5, 10];
const LONG_BREAK_PRESETS = [10, 15, 20, 30];
const SESSIONS_PRESETS = [2, 3, 4, 5, 6];

const PresetRow = ({ label, unit, value, presets, onSelect, colors }) => (
  <View style={{ marginBottom: 20 }}>
    <Text style={{ color: colors.text, fontWeight: "700", marginBottom: 10 }}>{label}</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
      {presets.map((preset) => {
        const isSelected = Number(value) === preset;
        return (
          <TouchableOpacity
            key={preset}
            onPress={() => onSelect(preset)}
            activeOpacity={0.8}
            style={{
              backgroundColor: isSelected ? colors.primary : colors.chipBg,
              borderRadius: SIZES.radiusFull,
              paddingVertical: 10,
              paddingHorizontal: 18,
              marginRight: 8,
              marginBottom: 8,
            }}
          >
            <Text style={{ color: isSelected ? colors.textInverse : colors.textSecondary, fontWeight: "700" }}>
              {preset} {unit}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  </View>
);

const PomodoroSettings = ({ navigation }) => {
  const { colors } = useTheme();
  const [deviceId, setDeviceId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [settings, setSettings] = useState(DEFAULT_POMODORO_SETTINGS);

  useEffect(() => {
    const init = async () => {
      try {
        const cached = await AsyncStorage.getItem(SETTINGS_CACHE_KEY);
        if (cached) setSettings(JSON.parse(cached));
      } catch (error) {
        console.warn("Pomodoro ayar önbelleği okunamadı:", error);
      }

      try {
        const webClient = await createWebClient();
        const deviceResponse = await webClient.post("", { method: "deviceControl" });
        const id = deviceResponse?.data?.id;
        setDeviceId(id || null);

        if (id) {
          const remote = await fetchPomodoroSettings(id);
          if (remote) {
            setSettings(remote);
            await AsyncStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(remote));
          }
        }
      } catch (error) {
        console.warn("Pomodoro ayarları alınamadı (muhtemelen offline):", error?.message || error);
      } finally {
        setIsLoading(false);
      }
    };
    init();
  }, []);

  const patchSetting = useCallback((key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    try {
      await AsyncStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(settings));
      await updatePomodoroSettingsCore(deviceId, settings);
      navigation.goBack();
    } finally {
      setIsSaving(false);
    }
  }, [deviceId, settings, navigation]);

  if (isLoading) {
    return <Loading />;
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1, paddingHorizontal: SIZES.baseContainerHorizontalMargin }}>
        <Header title="Pomodoro Ayarları" goBack navigation={navigation} />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: SIZES.radiusLg,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 16,
              marginBottom: 20,
              ...SHADOWS.small,
            }}
          >
            <PresetRow
              label="Odaklanma Süresi"
              unit="dk"
              value={settings.workMinutes}
              presets={WORK_PRESETS}
              onSelect={(v) => patchSetting("workMinutes", v)}
              colors={colors}
            />
            <PresetRow
              label="Kısa Mola"
              unit="dk"
              value={settings.shortBreakMinutes}
              presets={SHORT_BREAK_PRESETS}
              onSelect={(v) => patchSetting("shortBreakMinutes", v)}
              colors={colors}
            />
            <PresetRow
              label="Uzun Mola"
              unit="dk"
              value={settings.longBreakMinutes}
              presets={LONG_BREAK_PRESETS}
              onSelect={(v) => patchSetting("longBreakMinutes", v)}
              colors={colors}
            />
            <PresetRow
              label="Kaç Odaklanmada Bir Uzun Mola"
              unit="tur"
              value={settings.sessionsBeforeLongBreak}
              presets={SESSIONS_PRESETS}
              onSelect={(v) => patchSetting("sessionsBeforeLongBreak", v)}
              colors={colors}
            />
          </View>

          <UcButton title="Kaydet" handlePress={handleSave} loading={isSaving} />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
};

export default PomodoroSettings;

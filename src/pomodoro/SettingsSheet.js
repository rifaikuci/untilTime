import React, { useEffect, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Switch, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Btn, Chip, Icon, IconBtn, T } from "../../components/ui";
import { useTheme } from "../../constants/ThemeContext";
import { DEFAULT_POMODORO_SETTINGS } from "../../util/pomodoroCore";
import { pomodoroStore, usePomodoro } from "../../util/pomodoroStore";
import { t } from "../../util/i18n";
import { zenStore } from "../zen/zenStore";
import { TICK_SOUNDS } from "../zen/zenHtml";

const DEFS = [
  ["workMinutes", "Odaklanma süresi", "dk", 1, 120, [15, 20, 25, 30, 45, 50]],
  ["shortBreakMinutes", "Kısa mola", "dk", 1, 60, [3, 5, 10]],
  ["longBreakMinutes", "Uzun mola", "dk", 1, 90, [10, 15, 20, 30]],
  ["sessionsBeforeLongBreak", "Kaç odakta bir uzun mola", "tur", 1, 12, [2, 3, 4, 5, 6]],
];
const PREFS = [
  ["autoStartBreaks", "Molaları otomatik başlat", "Odak bitince mola kendiliğinden başlar."],
  ["autoStartWork", "Odağı otomatik başlat", "Mola bitince yeni odak turu kendiliğinden başlar."],
  ["tick", "Tik-tak sesi", "Odak sırasında saat tıkırtısı çalar."],
  ["keepAwake", "Ekranı açık tut", "Sayaç çalışırken telefon kendiliğinden kilitlenmez. Pili daha hızlı tüketir."],
];

const SettingsSheet = ({ visible, onClose }) => {
  const { colors } = useTheme();
  const { settings, prefs, state } = usePomodoro();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [how, setHow] = useState(false);

  useEffect(() => { if (visible) { setDraft(settings); setHow(false); } }, [visible]);

  const save = async () => {
    setSaving(true);
    try { await pomodoroStore.saveSettings(draft); onClose(); } catch (error) { Alert.alert(t("Ayarlar kaydedilemedi."), error.message); } finally { setSaving(false); }
  };
  const volume = (d) => {
    const v = Math.min(1, Math.max(0.1, Math.round((prefs.tickVolume + d) * 10) / 10));
    pomodoroStore.setPref("tickVolume", v);
    zenStore.preview(prefs.tickSound, v);
  };
  const m = (key) => t("{n} dakika", { n: settings[key] });
  const row = { flexDirection: "row", alignItems: "center" };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(20,10,20,0.45)" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel={t("Kapat")} />
        <View style={{ maxHeight: "86%", backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: insets.bottom + 12 }}>
          <View style={[row, { padding: 20, paddingBottom: 8 }]}>
            <T w="displaySemibold" s={21} style={{ flex: 1 }}>{t("Pomodoro Ayarları")}</T>
            <IconBtn icon="close" label={t("Kapat")} onPress={onClose} />
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 20, gap: 20 }}>
            {DEFS.map(([key, label, unit, min, max, presets]) => {
              const set = (v) => setDraft((d) => ({ ...d, [key]: Math.min(max, Math.max(min, v)) }));
              return (
                <View key={key} style={{ gap: 10 }}>
                  <View style={row}>
                    <T w="medium" s={14.5} style={{ flex: 1 }}>{t(label)}</T>
                    <IconBtn icon="minus" size={36} label={t("{label} azalt", { label: t(label) })} onPress={() => set(draft[key] - 1)} />
                    <T w="displayMedium" s={18} style={{ minWidth: 62, textAlign: "center" }}>{draft[key]} <T s={12} c="text2">{t(unit)}</T></T>
                    <IconBtn icon="plus" size={36} label={t("{label} artır", { label: t(label) })} onPress={() => set(draft[key] + 1)} />
                  </View>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {presets.map((p) => <Chip key={p} small active={draft[key] === p} onPress={() => set(p)}>{`${p} ${t(unit)}`}</Chip>)}
                  </View>
                </View>
              );
            })}
            {PREFS.map(([key, label, help]) => (
              <View key={key} style={[row, { gap: 12, padding: 14, borderRadius: 16, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border }]}>
                <View style={{ flex: 1, gap: 2 }}><T w="medium" s={14}>{t(label)}</T><T s={12.5} c="text2">{t(help)}</T></View>
                <Switch value={!!prefs[key]} onValueChange={(v) => pomodoroStore.setPref(key, v)} trackColor={{ true: colors.primary }} accessibilityLabel={t(label)} />
              </View>
            ))}
            <View style={{ gap: 10 }}>
              <View style={row}><T w="medium" s={14.5} style={{ flex: 1 }}>{t("Tik-tak sesi")}</T>
                <IconBtn icon="volume-minus" size={36} label={t("{label} azalt", { label: t("Tik-tak ses düzeyi") })} onPress={() => volume(-0.1)} />
                <T w="displayMedium" s={16} style={{ minWidth: 56, textAlign: "center" }}>%{Math.round(prefs.tickVolume * 100)}</T>
                <IconBtn icon="volume-plus" size={36} label={t("{label} artır", { label: t("Tik-tak ses düzeyi") })} onPress={() => volume(0.1)} />
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {TICK_SOUNDS.map(([key, name]) => <Chip key={key} small active={prefs.tickSound === key} onPress={() => { pomodoroStore.setPref("tickSound", key); zenStore.preview(key, prefs.tickVolume); }}>{t(name)}</Chip>)}
              </View>
            </View>
            <View style={{ borderRadius: 16, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border }}>
              <Pressable onPress={() => setHow(!how)} accessibilityRole="button" accessibilityState={{ expanded: how }} style={[row, { gap: 10, padding: 14 }]}>
                <Icon name="lightbulb-outline" size={19} color={colors.primary} />
                <T w="medium" s={14} style={{ flex: 1 }}>{t("Pomodoro nasıl çalışır?")}</T>
                <Icon name={how ? "chevron-up" : "chevron-down"} size={21} color={colors.text3} />
              </Pressable>
              {how ? (
                <View style={{ paddingHorizontal: 14, paddingBottom: 12 }}>
                  {[t("{work} tek bir işe odaklan.", { work: m("workMinutes") }), t("{short} kısa mola ver, ekrandan uzaklaş.", { short: m("shortBreakMinutes") }),
                    t("Her {cycles} turda bir {long} uzun mola hak edersin.", { cycles: settings.sessionsBeforeLongBreak, long: m("longBreakMinutes") }),
                    t("Rutine bağlarsan çalıştığın odak süresi rutinine eklenir.")].map((text, i) => (
                    <View key={i} style={[row, { gap: 12, paddingVertical: 6 }]}>
                      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surface3, alignItems: "center", justifyContent: "center" }}><T w="semibold" s={12.5} color={colors.primary}>{i + 1}</T></View>
                      <T c="text2" style={{ flex: 1, lineHeight: 20 }}>{text}</T>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
            {state ? <T s={12.5} c="text2">{t("Yeni süreler bir sonraki fazdan itibaren geçerli olur.")}</T> : null}
          </ScrollView>
          <View style={[row, { gap: 10, paddingHorizontal: 20, paddingTop: 10 }]}>
            <Btn kind="soft" label={t("Varsayılan")} onPress={() => setDraft({ ...DEFAULT_POMODORO_SETTINGS })} />
            <Btn label={t("Kaydet")} onPress={save} disabled={saving} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default SettingsSheet;

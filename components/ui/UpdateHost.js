import React from "react";
import { Modal, ScrollView, View } from "react-native";
import { Btn, Icon, T } from "./index";
import { useTheme } from "../../constants/ThemeContext";
import { appUpdate, useAppUpdate } from "../../util/appUpdate";
import { t } from "../../util/i18n";

// Güncelleme penceresi (yönetim → Uygulama). Zorunluysa kapatılamaz (geri tuşu da kapatmaz), tam ekran odak modunun da üstünde.
const UpdateHost = () => {
  const { colors } = useTheme();
  const u = useAppUpdate();
  const visible = u.modal === "force" || u.modal === "soft";
  const force = u.modal === "force";
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={force ? () => {} : appUpdate.later}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "rgba(20,10,20,0.55)" }} accessibilityViewIsModal>
        <View style={{ width: "100%", maxWidth: 360, maxHeight: "85%", gap: 10, padding: 24, borderRadius: 28, backgroundColor: colors.surface }}>
          <View style={{ width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2, alignSelf: "center" }}>
            <Icon name="rocket-launch-outline" size={28} color={colors.primary} />
          </View>
          <T w="displaySemibold" s={22} style={{ textAlign: "center" }}>{force ? t("Güncelleme gerekli") : t("Yeni sürüm hazır")}</T>
          <T c="text2" style={{ textAlign: "center", lineHeight: 21 }}>
            {force ? t("untilTime'ı kullanmaya devam etmek için {version} sürümüne güncelle.", { version: u.latest }) : t("untilTime {version} mağazada. Şimdi güncelleyebilirsin.", { version: u.latest })}
          </T>
          {u.notes.length ? (
            <View style={{ gap: 8, padding: 14, borderRadius: 18, backgroundColor: colors.surface2, flexShrink: 1 }}>
              <T w="semibold" s={13} color={colors.primary}>{t("Bu sürümde neler var")}</T>
              <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 7 }}>
                {u.notes.map((n, i) => (
                  <View key={i} style={{ flexDirection: "row", gap: 8 }}>
                    <T color={colors.primary} style={{ lineHeight: 20 }}>•</T>
                    <T s={14} style={{ flex: 1, lineHeight: 20 }}>{n}</T>
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}
          <Btn label={t("Güncelle")} onPress={appUpdate.open} disabled={!u.url} style={{ marginTop: 6 }} />
          {force ? null : <Btn kind="soft" label={t("Sonra")} onPress={appUpdate.later} />}
        </View>
      </View>
    </Modal>
  );
};

export default UpdateHost;

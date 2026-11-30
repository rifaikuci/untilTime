import React from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon, T, TopBar } from "../../components/ui";
import { useTheme } from "../../constants/ThemeContext";
import { t } from "../../util/i18n";

// Yeni tasarımı henüz yapılmamış sekmeler için geçici ekran.
const Soon = ({ title, icon }) => {
  const { colors } = useTheme();
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 8, padding: 32 }}>
        <Icon name={icon} size={46} color={colors.primary} />
        <T w="displaySemibold" s={22}>{t(title)}</T>
        <T c="text2" style={{ textAlign: "center" }}>{t("Bu ekran yeni tasarımla hazırlanıyor.")}</T>
      </View>
    </SafeAreaView>
  );
};

export default Soon;

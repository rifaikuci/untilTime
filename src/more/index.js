import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Btn, Card, Chip, Icon, T, TopBar } from "../../components/ui";
import { ACCENTS, useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { LANGS, getLang, setLang, t } from "../../util/i18n";

const PAGES = [["Countdowns", "timer-sand", "Geri sayım"], ["Stats", "chart-bar", "İstatistikler"]];
const MODES = [["light", "Açık"], ["dark", "Koyu"], ["system", "Sistem"]];

const More = ({ navigation }) => {
  const { colors, mode, setMode, accent, setAccent } = useTheme();
  const { user, isAuthenticated, isBusy, logout } = useAuth();
  const name = user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : t("Misafir");

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
        <Card>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 16 }}>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}><T w="displaySemibold" s={21} color="#fff">{name.slice(0, 1).toUpperCase()}</T></View>
            <View style={{ flex: 1 }}><T w="displayMedium" s={18}>{name}</T>{user?.email ? <T s={13} c="text2">{user.email}</T> : null}</View>
          </View>
          {isAuthenticated ? <Btn kind="soft" label={t("Çıkış yap")} disabled={isBusy} onPress={logout} /> : <Btn label={t("Giriş yap")} onPress={() => navigation.navigate("AuthEntry")} />}
        </Card>
        <Card style={{ padding: 8 }}>
          {PAGES.map(([screen, icon, label]) => (
            <Pressable key={screen} onPress={() => navigation.navigate(screen)} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 12, borderRadius: 16, backgroundColor: pressed ? colors.surface2 : "transparent" })}>
              <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2 }}><Icon name={icon} size={21} color={colors.primary} /></View>
              <T w="medium" s={15.5} style={{ flex: 1 }}>{t(label)}</T><Icon name="chevron-right" size={22} color={colors.text3} />
            </Pressable>
          ))}
        </Card>
        <Card title={t("Tema")} icon="theme-light-dark">
          <View style={{ flexDirection: "row", gap: 8 }}>{MODES.map(([k, l]) => <Chip key={k} active={mode === k} onPress={() => setMode(k)}>{t(l)}</Chip>)}</View>
        </Card>
        <Card title={t("Uygulama rengi")} icon="palette-outline">
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {ACCENTS.map(([hex, label]) => {
              const on = hex.toUpperCase() === accent.toUpperCase();
              return (
                <Pressable key={hex} onPress={() => setAccent(hex)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={t(label)}
                  style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: hex, alignItems: "center", justifyContent: "center", borderWidth: on ? 3 : 0, borderColor: colors.text }}>
                  {on ? <Icon name="check" size={20} color="#fff" /> : null}
                </Pressable>
              );
            })}
          </View>
        </Card>
        <Card title={t("Dil")} icon="translate">
          <View style={{ flexDirection: "row", gap: 8 }}>{LANGS.map(([k, l]) => <Chip key={k} active={getLang() === k} onPress={() => setLang(k)}>{l}</Chip>)}</View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
};

export default More;

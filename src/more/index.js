import React, { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Btn, Card, Chip, Icon, T, TopBar } from "../../components/ui";
import Avatar from "../../components/ui/Avatar";
import { ACCENTS, useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { LANGS, getLang, setLang, t } from "../../util/i18n";
import { openMail } from "../../util/mail";
import { routineReminders } from "../../util/routineReminders";
import { toast } from "../../util/toast";
import { PAGES as NAV_PAGES, PAGE_KEYS, goTo, useTabs } from "../../util/navTabs";
import TabsEditor from "./TabsEditor";

// Dış bağlantılar: e-posta yazma ekranını (util/mail.js) ya da tarayıcıyı açar.
const LINKS = [["email-outline", "İletişim", "info@untiltime.app", "mailto"], ["web", "Web sitesi", "https://untiltime.app/", "https://untiltime.app/"]];
const MODES = [["light", "Açık"], ["dark", "Koyu"], ["system", "Sistem"]];

const More = ({ navigation }) => {
  const { colors, mode, setMode, accent, setAccent } = useTheme();
  const { user, isAuthenticated, isBusy, logout, setRoutineReminders } = useAuth();
  // Rutin hatırlatmalarının genel ayarı: hesapta sunucudan (web profildeki düğmeyle aynı), misafirde bu cihazdan.
  const [guestOn, setGuestOn] = useState(true);
  const [remBusy, setRemBusy] = useState(false);
  useEffect(() => { if (!isAuthenticated) routineReminders.guestOn().then(setGuestOn); }, [isAuthenticated]);
  const remindersOn = isAuthenticated ? user?.routineReminders !== false : guestOn;
  const toggleReminders = async (on) => {
    setRemBusy(true);
    if (!isAuthenticated) setGuestOn(on);
    if (on) await routineReminders.ensurePermission();
    const res = await setRoutineReminders(on);
    setRemBusy(false);
    if (!res?.success) { if (!isAuthenticated) setGuestOn(!on); toast(res?.message || t("İşlem tamamlanamadı."), "err"); return; }
    toast(on ? t("Rutin hatırlatmaları açıldı.") : t("Rutin hatırlatmaları kapatıldı."));
  };
  const name = user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : t("Misafir");
  const tabs = useTabs();
  const [editTabs, setEditTabs] = useState(false);
  // Alt menüde olmayan sayfalar burada listelenir; rehber ve alt menü düzenleme her zaman.
  const pages = [
    ...PAGE_KEYS.filter((k) => !tabs.includes(k)).map((k) => [NAV_PAGES[k].icon, NAV_PAGES[k].title, () => goTo(navigation, k)]),
    // Motivasyon yalnızca girişte açık; misafire kilitli görünür, sayfa giriş ister.
    ["format-quote-open", "Motivasyon", () => navigation.navigate("Motivation"), !isAuthenticated],
    ["help-circle-outline", "Nasıl kullanılır?", () => navigation.navigate("Guide")],
    ["dock-bottom", "Alt menüyü düzenle", () => setEditTabs(true)],
  ];

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
        <Card>
          {/* Girişliyse karta dokununca Profil açılır. */}
          <Pressable disabled={!isAuthenticated} onPress={() => navigation.navigate("Profile")} accessibilityRole={isAuthenticated ? "button" : undefined} accessibilityLabel={isAuthenticated ? `${t("Profil")}: ${name}` : undefined}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 16, opacity: pressed ? 0.7 : 1 })}>
            <Avatar user={user} size={52} fallback={name.slice(0, 1)} />
            <View style={{ flex: 1 }}><T w="displayMedium" s={18}>{name}</T>{user?.email ? <T s={13} c="text2">{user.email}</T> : null}</View>
            {isAuthenticated ? <Icon name="chevron-right" size={22} color={colors.text3} /> : null}
          </Pressable>
          {isAuthenticated ? <Btn kind="soft" label={t("Çıkış yap")} disabled={isBusy} onPress={logout} /> : <Btn label={t("Giriş yap")} onPress={() => navigation.navigate("AuthEntry")} />}
        </Card>
        <Card style={{ padding: 8 }}>
          {pages.map(([icon, label, onPress, locked]) => (
            <Pressable key={label} onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 12, borderRadius: 16, backgroundColor: pressed ? colors.surface2 : "transparent" })}>
              <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2 }}><Icon name={icon} size={21} color={colors.primary} /></View>
              <View style={{ flex: 1 }}><T w="medium" s={15.5}>{t(label)}</T>{locked ? <T s={12.5} c="text3">{t("Giriş yapınca açılır")}</T> : null}</View>
              <Icon name={locked ? "lock-outline" : "chevron-right"} size={locked ? 19 : 22} color={colors.text3} />
            </Pressable>
          ))}
        </Card>
        <Card title={t("Bildirimler")} icon="bell-outline">
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T w="medium" s={15.5}>{t("Rutin hatırlatmaları")}</T>
              <T s={12.5} c="text2" style={{ lineHeight: 18 }}>{t("Kapatınca hiçbir rutin için hatırlatma gelmez; rutinlerdeki gün ve saat ayarları korunur.")}</T>
            </View>
            <Switch value={remindersOn} disabled={remBusy} onValueChange={toggleReminders} trackColor={{ true: colors.primary }} accessibilityLabel={t("Rutin hatırlatmaları")} />
          </View>
        </Card>
        <Card title={t("Bağlantılar")} icon="link-variant" style={{ paddingBottom: 8 }}>
          {LINKS.map(([icon, label, value, url]) => (
            <Pressable key={url} onPress={() => (url === "mailto" ? openMail() : Linking.openURL(url).catch(() => {}))} accessibilityRole="link" accessibilityLabel={`${t(label)}: ${value}`}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 14, backgroundColor: pressed ? colors.surface2 : "transparent" })}>
              <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2 }}><Icon name={icon} size={21} color={colors.primary} /></View>
              <View style={{ flex: 1 }}><T w="medium" s={15.5}>{t(label)}</T><T s={13} c="text2">{value}</T></View>
              <Icon name="open-in-new" size={19} color={colors.text3} />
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
      <TabsEditor visible={editTabs} onClose={() => setEditTabs(false)} />
    </SafeAreaView>
  );
};

export default More;

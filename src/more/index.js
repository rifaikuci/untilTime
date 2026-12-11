import React, { useCallback, useEffect, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { Linking, Pressable, ScrollView, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Btn, Card, Chip, Icon, T, TopBar } from "../../components/ui";
import Avatar from "../../components/ui/Avatar";
import { ACCENTS, useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { LANGS, getLang, setLang, t } from "../../util/i18n";
import { CONTACT_EMAIL, openMail } from "../../util/mail";
import { appConfig } from "../../util/appConfig";
import { appUpdate, currentBuild, useAppUpdate } from "../../util/appUpdate";
import { routineReminders } from "../../util/routineReminders";
import { taskReminderPrefs } from "../../util/taskReminders";
import { countdownReminders } from "../../util/countdownReminders";
import { PickerButton, TimePanel } from "../../components/ui/DateTimePicker";
import { toast } from "../../util/toast";
import { PAGES as NAV_PAGES, PAGE_KEYS, goTo, useTabs } from "../../util/navTabs";
import TabsEditor from "./TabsEditor";

// Dış bağlantılar: e-posta yazma ekranını (util/mail.js) ya da tarayıcıyı açar.
// Bağlantılar yönetim panelinden gelir (getAppConfig → links). Sunucu hiç göndermediyse (eski sunucu, ilk açılış çevrimdışı) bu liste.
const DEFAULT_LINKS = [
  { type: "email", label: "İletişim", value: CONTACT_EMAIL, url: `mailto:${CONTACT_EMAIL}`, icon: "email-outline" },
  { type: "website", label: "Web sitesi", value: "untiltime.app", url: "https://untiltime.app/", icon: "web" },
];
// Yalnızca https ve e-posta açılır; ikon bu sürümde yoksa genel link ikonu.
const safeLinks = (list) => (Array.isArray(list) ? list : DEFAULT_LINKS)
  .filter((l) => l && typeof l.url === "string" && /^(https:\/\/|mailto:)/i.test(l.url))
  .map((l) => ({ ...l, icon: l.icon && Icon.hasIcon?.(l.icon) ? l.icon : "link-variant", label: l.custom ? l.label : t(l.label || "Bağlantı"), value: l.value || l.url }));
const openLink = (l) => (/^mailto:/i.test(l.url) ? openMail(l.url.slice(7).split("?")[0]) : Linking.openURL(l.url).catch(() => {}));
const MODES = [["light", "Açık"], ["dark", "Koyu"], ["system", "Sistem"]];

const More = ({ navigation }) => {
  const { colors, mode, setMode, accent, setAccent } = useTheme();
  const { user, isAuthenticated, isBusy, logout, setReminderPrefs } = useAuth();
  // Hatırlatma ayarları: hesapta sunucudan (web profildeki Bildirimler kartıyla aynı), misafirde bu cihazdan.
  const [guest, setGuest] = useState({ routine: true, task: true, time: "22:00", countdown: true });
  const [remBusy, setRemBusy] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const [draftTime, setDraftTime] = useState(null); // panelde seçilmekte olan saat (dakika seçilince kaydedilir)
  const refreshGuest = async () => {
    const [routine, task, countdown] = await Promise.all([routineReminders.guestOn(), taskReminderPrefs(), countdownReminders.guestOn()]);
    setGuest({ routine, task: task.on, time: task.time, countdown });
  };
  useEffect(() => { if (!isAuthenticated) refreshGuest(); }, [isAuthenticated]);
  const prefs = isAuthenticated
    ? { routine: user?.routineReminders !== false, task: user?.taskReminders !== false, time: user?.taskReminderTime || "22:00", countdown: user?.countdownReminders !== false }
    : guest;
  const savePrefs = async (patch, okText) => {
    setRemBusy(true);
    if ((patch.routineReminders || patch.taskReminders || patch.countdownReminders) === true) await routineReminders.ensurePermission();
    const res = await setReminderPrefs(patch);
    setRemBusy(false);
    if (!res?.success) { toast(res?.message || t("İşlem tamamlanamadı."), "err"); return; }
    if (!isAuthenticated) refreshGuest();
    toast(okText);
  };
  const [links, setLinks] = useState(null);
  // Sayfa her açıldığında: önce saklı liste, sonra (10 dakikadan eskiyse) sunucudaki.
  useFocusEffect(useCallback(() => {
    let live = true;
    appConfig.cached().then((c) => { if (live) setLinks(c.links); });
    appConfig.get().then((c) => { if (live) setLinks(c.links); });
    return () => { live = false; };
  }, []));
  const shownLinks = safeLinks(links);
  const update = useAppUpdate();
  useFocusEffect(useCallback(() => { appUpdate.check(); }, []));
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
            <Switch value={prefs.routine} disabled={remBusy} trackColor={{ true: colors.primary }} accessibilityLabel={t("Rutin hatırlatmaları")}
              onValueChange={(on) => savePrefs({ routineReminders: on }, on ? t("Rutin hatırlatmaları açıldı.") : t("Rutin hatırlatmaları kapatıldı."))} />
          </View>
          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 14 }} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T w="medium" s={15.5}>{t("Görev hatırlatması")}</T>
              <T s={12.5} c="text2" style={{ lineHeight: 18 }}>{t("Seçtiğin saatte o gün tiklenmemiş görevin varsa hatırlatır; geciken görevler de sayılır.")}</T>
            </View>
            <Switch value={prefs.task} disabled={remBusy} trackColor={{ true: colors.primary }} accessibilityLabel={t("Görev hatırlatması")}
              onValueChange={(on) => savePrefs({ taskReminders: on }, on ? t("Görev hatırlatması açıldı.") : t("Görev hatırlatması kapatıldı."))} />
          </View>
          {prefs.task ? (
            <View style={{ gap: 10, marginTop: 12 }}>
              <PickerButton icon="clock-outline" label={t("Görev hatırlatma saati")} text={prefs.time} open={timeOpen} onPress={() => { setDraftTime(null); setTimeOpen((v) => !v); }} />
              {timeOpen ? (
                <TimePanel value={draftTime || prefs.time} onPick={(time, close) => {
                  // "Saat yok" seçilemez; saat seçilince taslakta durur, dakika da seçilince (close) kaydedilir.
                  if (!time) return;
                  setDraftTime(time);
                  if (!close) return;
                  setTimeOpen(false);
                  setDraftTime(null);
                  if (time !== prefs.time) savePrefs({ taskReminderTime: time }, t("Görev hatırlatma saati {time} olarak kaydedildi.", { time }));
                }} />
              ) : null}
            </View>
          ) : null}
          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 14 }} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T w="medium" s={15.5}>{t("Geri sayım hatırlatması")}</T>
              <T s={12.5} c="text2" style={{ lineHeight: 18 }}>{t("Bildirimi açık geri sayımlarda saatliyse 12 saat kala, saatsizse o gün 00:00'da hatırlatır.")}</T>
            </View>
            <Switch value={prefs.countdown} disabled={remBusy} trackColor={{ true: colors.primary }} accessibilityLabel={t("Geri sayım hatırlatması")}
              onValueChange={(on) => savePrefs({ countdownReminders: on }, on ? t("Geri sayım hatırlatması açıldı.") : t("Geri sayım hatırlatması kapatıldı."))} />
          </View>
        </Card>
        {shownLinks.length ? <Card title={t("Bağlantılar")} icon="link-variant" style={{ paddingBottom: 8 }}>
          {shownLinks.map((l) => (
            <Pressable key={`${l.type}|${l.url}`} onPress={() => openLink(l)} accessibilityRole="link" accessibilityLabel={`${l.label}: ${l.value}`}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 14, backgroundColor: pressed ? colors.surface2 : "transparent" })}>
              <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2 }}><Icon name={l.icon} size={21} color={colors.primary} /></View>
              <View style={{ flex: 1 }}><T w="medium" s={15.5}>{l.label}</T><T s={13} c="text2" numberOfLines={1}>{l.value}</T></View>
              <Icon name="open-in-new" size={19} color={colors.text3} />
            </Pressable>
          ))}
        </Card> : null}
        <Card title={t("Uygulama bilgisi")} icon="information-outline">
          {[[t("Sürüm"), `${update.version} (${currentBuild()})`], [t("Platform"), appUpdate.platform === "ios" ? "iOS" : "Android"]].map(([k, v]) => (
            <View key={k} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 }}>
              <T c="text2" s={14.5}>{k}</T><T w="medium" s={14.5} style={{ writingDirection: "ltr" }}>{v}</T>
            </View>
          ))}
          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 10 }} />
          {update.status === "none" ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Icon name="check-circle-outline" size={20} color={colors.primary} />
              <T s={14.5}>{update.latest ? t("Güncel sürümü kullanıyorsun.") : t("Uygulama güncel.")}</T>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Icon name="rocket-launch-outline" size={20} color={colors.primary} />
                <T w="medium" s={14.5} style={{ flex: 1 }}>{t("Yeni sürüm var: {version}", { version: update.latest })}</T>
              </View>
              {update.notes.length ? <View style={{ gap: 4 }}>{update.notes.map((n, i) => <T key={i} s={13} c="text2" style={{ lineHeight: 19 }}>{`•  ${n}`}</T>)}</View> : null}
              <Btn label={t("Güncelle")} onPress={appUpdate.open} disabled={!update.url} />
            </View>
          )}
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

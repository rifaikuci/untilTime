import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Share, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Btn, Card, Icon, T } from "../../components/ui";
import PageHead from "../../components/ui/PageHead";
import { alpha } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { post } from "../../util/api";
import { MONTHS_LONG, WEEKDAYS_LONG, isoDay, parseDay } from "../../util/format";
import { getOwner } from "../../util/session";
import { getLang, t } from "../../util/i18n";

// Günün sözü (getDailyMotivation): girişli kullanıcıya her gün bir söz, adıyla. Aynı gün her cihazda aynı söz;
// kullanıcılar birbirinden farklı söz görür. Son yanıt hesap başına saklanır: çevrimdışıyken de o günün sözü açılır.
const cacheKey = () => `@untiltime/daily_${getOwner()}_${getLang()}`;
const dayText = (iso) => { const d = parseDay(iso); return `${d.getDate()} ${t(MONTHS_LONG[d.getMonth()])} ${t(WEEKDAYS_LONG[d.getDay()])}`; };

const Motivation = ({ navigation }) => {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const [data, setData] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | empty | error

  const load = useCallback(async () => {
    if (!isAuthenticated) return;
    const today = isoDay(new Date());
    const cached = JSON.parse((await AsyncStorage.getItem(cacheKey()).catch(() => null)) || "null");
    if (cached?.date === today) { setData(cached); setState("ready"); }
    try {
      const res = await post("getDailyMotivation", { date: today });
      if (!res?.success) throw new Error(res?.message);
      if (!res.data?.text) { if (cached?.date !== today) setState("empty"); return; }
      setData(res.data);
      setState("ready");
      AsyncStorage.setItem(cacheKey(), JSON.stringify(res.data)).catch(() => {});
    } catch (error) {
      if (cached?.date !== today) setState("error");
    }
  }, [isAuthenticated]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const share = () => Share.share({ message: `“${data.text}”\n— untilTime` }).catch(() => {});

  const body = () => {
    if (!isAuthenticated) {
      return (
        <Card>
          <View style={{ alignItems: "center", gap: 12, paddingVertical: 12 }}>
            <View style={{ width: 64, height: 64, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: alpha(colors.primary, 0.12) }}><Icon name="lock-outline" size={30} color={colors.primary} /></View>
            <T w="displaySemibold" s={19} style={{ textAlign: "center" }}>{t("Önce giriş yapmalısın")}</T>
            <T s={14} c="text2" style={{ textAlign: "center", lineHeight: 20 }}>{t("Giriş yapınca her gün sana özel, adınla yazılmış yeni bir motivasyon sözü seni bekler.")}</T>
            <Btn label={t("Giriş yap")} onPress={() => navigation.navigate("AuthEntry")} style={{ alignSelf: "stretch", marginTop: 4 }} />
          </View>
        </Card>
      );
    }
    if (state === "loading") return <View style={{ paddingVertical: 60 }}><ActivityIndicator color={colors.primary} /></View>;
    if (state !== "ready") {
      return (
        <Card>
          <View style={{ alignItems: "center", gap: 12, paddingVertical: 10 }}>
            <T s={34}>{state === "empty" ? "🌱" : "📡"}</T>
            <T c="text2" style={{ textAlign: "center" }}>{state === "empty" ? t("Bu dilde henüz söz yok. Yakında eklenecek.") : t("İnternet bağlantınızı kontrol edin.")}</T>
            {state === "error" ? <Btn kind="soft" label={t("Tekrar dene")} onPress={load} /> : null}
          </View>
        </Card>
      );
    }
    return (
      <>
        <View style={{ borderRadius: 28, padding: 24, gap: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: alpha(colors.primary, 0.3), overflow: "hidden" }}>
          <View pointerEvents="none" style={{ position: "absolute", inset: 0, backgroundColor: alpha(colors.primary, 0.08) }} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Icon name="white-balance-sunny" size={18} color={colors.primary} />
            <T w="semibold" s={13} color={colors.primary} style={{ flex: 1 }}>{dayText(data.date)}</T>
          </View>
          <Icon name="format-quote-open" size={40} color={alpha(colors.primary, 0.55)} />
          <T w="displayMedium" s={23} style={{ lineHeight: 33 }} accessibilityRole="header">{data.text}</T>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Pressable onPress={share} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, minHeight: 44, borderRadius: 14, backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 })}>
              <Icon name="share-variant" size={18} color="#fff" /><T w="semibold" s={14.5} color="#fff">{t("Paylaş")}</T>
            </Pressable>
          </View>
        </View>
      </>
    );
  };

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <PageHead title={t("Motivasyon")} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 16, paddingBottom: 40 }}>{body()}</ScrollView>
    </SafeAreaView>
  );
};

export default Motivation;

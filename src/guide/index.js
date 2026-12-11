import React, { useState } from "react";
import { LayoutAnimation, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Btn, Card, Icon, T, alpha } from "../../components/ui";
import PageHead from "../../components/ui/PageHead";
import { useTheme } from "../../constants/ThemeContext";
import { t } from "../../util/i18n";
import { CONTACT_EMAIL as CONTACT, openMail } from "../../util/mail";
import LegalSheet from "../auth/LegalSheet";
import { FACTS, FAQ, SECTIONS } from "./content";
import { goTo } from "../../util/navTabs";

// "Nasıl kullanılır?" rehberi (Diğer sekmesinden açılır). Her bölüm açılır-kapanır bir kart:
// kısa giriş, adımlar, ipuçları ve o ekrana götüren düğme. Metinler content.js'te.

// "**kalın**" işaretli metni parçalara ayırır; çeviri de aynı işaretleri taşır.
const Rich = ({ text, s = 14.5, c = "text", style }) => (
  <T s={s} c={c} style={[{ lineHeight: s * 1.5 }, style]}>
    {String(text).split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <T key={i} w="semibold" s={s} c="text">{part}</T> : part))}
  </T>
);

const animate = () => LayoutAnimation.configureNext(LayoutAnimation.create(180, "easeInEaseOut", "opacity"));

const Section = ({ sec, open, onToggle, onGo }) => {
  const { colors } = useTheme();
  const tone = { ok: colors.success, info: colors.info, no: colors.danger };
  return (
    <Card style={{ padding: 0, overflow: "hidden" }}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, backgroundColor: pressed ? colors.surface2 : "transparent" })}>
        <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: alpha(colors.primary, 0.12) }}>
          <Icon name={sec.icon} size={21} color={colors.primary} />
        </View>
        <T w="displayMedium" s={16.5} style={{ flex: 1 }}>{t(sec.title)}</T>
        <Icon name={open ? "chevron-up" : "chevron-down"} size={22} color={colors.text3} />
      </Pressable>

      {open ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 18, gap: 14 }}>
          <Rich text={t(sec.lead)} c="text2" />

          {sec.steps ? (
            <View style={{ gap: 10 }}>
              {sec.steps.map((step, i) => (
                <View key={i} style={{ flexDirection: "row", gap: 10 }}>
                  <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, marginTop: 1 }}>
                    <T w="semibold" s={12} color="#fff">{i + 1}</T>
                  </View>
                  <Rich text={t(step)} style={{ flex: 1 }} />
                </View>
              ))}
            </View>
          ) : null}

          {sec.rules ? (
            <View style={{ gap: 8 }}>
              {sec.rules.map(([kind, icon, title, text]) => (
                <View key={title} style={{ flexDirection: "row", gap: 10, padding: 12, borderRadius: 14, backgroundColor: alpha(tone[kind], 0.09) }}>
                  <Icon name={icon} size={20} color={tone[kind]} style={{ marginTop: 1 }} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T w="semibold" s={14.5}>{t(title)}</T>
                    <Rich text={t(text)} s={13.5} c="text2" />
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {sec.note ? (
            <View style={{ flexDirection: "row", gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border }}>
              <Icon name="information-outline" size={19} color={colors.text2} style={{ marginTop: 1 }} />
              <Rich text={t(sec.note)} s={13.5} c="text2" style={{ flex: 1 }} />
            </View>
          ) : null}

          {sec.tips?.length ? (
            <View style={{ gap: 8, padding: 12, borderRadius: 14, backgroundColor: colors.surface2 }}>
              {sec.tips.map((tip, i) => (
                <View key={i} style={{ flexDirection: "row", gap: 8 }}>
                  <Icon name="lightbulb-on-outline" size={17} color={colors.warning} style={{ marginTop: 2 }} />
                  <Rich text={t(tip)} s={13.5} c="text2" style={{ flex: 1 }} />
                </View>
              ))}
            </View>
          ) : null}

          {sec.go ? <Btn kind="soft" label={`${t(sec.go[1])}  →`} onPress={() => onGo(sec.go[0])} style={{ alignSelf: "flex-start", paddingHorizontal: 18 }} /> : null}
        </View>
      ) : null}
    </Card>
  );
};

const Faq = ({ q, a, open, onToggle }) => {
  const { colors } = useTheme();
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: colors.border }}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 14 }}>
        <T w="medium" s={14.5} style={{ flex: 1 }}>{t(q)}</T>
        <Icon name={open ? "minus" : "plus"} size={20} color={colors.primary} />
      </Pressable>
      {open ? <Rich text={t(a)} s={14} c="text2" style={{ paddingBottom: 14 }} /> : null}
    </View>
  );
};

const Guide = ({ navigation }) => {
  const { colors } = useTheme();
  const [open, setOpen] = useState(["pomodoro"]);
  const [legal, setLegal] = useState(null);
  const toggle = (id) => { animate(); setOpen((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])); };

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <PageHead title={t("Nasıl kullanılır?")} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12 }}>
        <View style={{ paddingHorizontal: 4, gap: 8, marginBottom: 4 }}>
          <T w="medium" s={12.5} color={colors.primary} style={{ letterSpacing: 1, textTransform: "uppercase" }}>{t("Rehber")}</T>
          <T s={15} c="text2" style={{ lineHeight: 22 }}>{t("untilTime’ı birkaç dakikada öğren. Bir bölüme dokun, adım adım anlatımı aç.")}</T>
        </View>

        <Card style={{ gap: 10, paddingVertical: 14 }}>
          {FACTS.map(([icon, text]) => (
            <View key={text} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Icon name={icon} size={19} color={colors.primary} />
              <T s={14.5} style={{ flex: 1 }}>{t(text)}</T>
            </View>
          ))}
        </Card>

        {SECTIONS.map((sec) => <Section key={sec.id} sec={sec} open={open.includes(sec.id)} onToggle={() => toggle(sec.id)} onGo={(name) => goTo(navigation, name)} />)}

        <Card title={t("Sık sorulanlar")} icon="help-circle-outline" style={{ paddingBottom: 6 }}>
          {FAQ.map(([q, a]) => <Faq key={q} q={q} a={a} open={open.includes(q)} onToggle={() => toggle(q)} />)}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
            <Btn kind="soft" label={t("Veri güvenliği")} onPress={() => setLegal("safety")} style={{ paddingHorizontal: 16 }} />
            <Btn kind="soft" label={t("Gizlilik")} onPress={() => setLegal("privacy")} style={{ paddingHorizontal: 16 }} />
          </View>
        </Card>

        <Pressable onPress={() => openMail()} accessibilityRole="link" style={{ alignItems: "center", paddingVertical: 8 }}>
          <T s={13.5} c="text2" style={{ textAlign: "center", lineHeight: 20 }}>
            {t("Başka bir sorun mu var? {email} adresine yaz.").split(/(\{email\})/).map((part, i) => (part === "{email}" ? <T key={i} w="semibold" s={13.5} color={colors.primary}>{CONTACT}</T> : part))}
          </T>
        </Pressable>
      </ScrollView>
      <LegalSheet kind={legal} onClose={() => setLegal(null)} />
    </SafeAreaView>
  );
};

export default Guide;

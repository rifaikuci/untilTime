import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, DeviceEventEmitter, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Btn, Chip, Icon, IconBtn, T } from "../../components/ui";
import PageHead from "../../components/ui/PageHead";
import { Empty, Tag, alpha } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { countdownStore, useCountdowns } from "../../util/countdownStore";
import { classify, countdownText, dayWord, fmtDate, fmtShort, keyOf, pad, partsOf, progressOf } from "../../util/countdowns";
import { useSecond } from "../../util/useSecond";
import { toast } from "../../util/toast";
import { getLang, t } from "../../util/i18n";
import { EmojiBox } from "../routines/shared";
import { useZen, zenStore } from "../zen/zenStore";
import CountdownForm, { PRESETS } from "./Form";

const num = { fontVariant: ["tabular-nums"], writingDirection: "ltr" };
const lower = (s) => s.toLocaleLowerCase(getLang());

const Progress = ({ st, color, height = 8 }) => {
  const { colors } = useTheme();
  const now = useSecond();
  return <View style={{ height, borderRadius: height, backgroundColor: colors.ringTrack, overflow: "hidden" }}><View style={{ height, borderRadius: height, width: `${(progressOf(st, now) * 100).toFixed(2)}%`, backgroundColor: color }} /></View>;
};

const RepeatTag = ({ cd, st }) => (cd.repeatYearly ? <Tag icon="autorenew" label={st.nth > 0 ? t("{n}. yıl", { n: st.nth }) : t("Her yıl")} /> : null);

const Units = ({ cd, st }) => {
  const { colors } = useTheme();
  const now = useSecond();
  if (st.state === "today") return <T w="displaySemibold" s={40} color={cd.color} style={{ textAlign: "center", paddingVertical: 8 }}>🎉 {t("Bugün!")}</T>;
  const p = partsOf(st.at - now);
  return (
    <View accessible accessibilityLabel={countdownText(cd, st, now)} style={{ flexDirection: "row", gap: 8 }}>
      {[[p.d, "gün"], [pad(p.h), "saat"], [pad(p.m), "dakika"], [pad(p.s), "saniye"]].map(([v, unit]) => (
        <View key={unit} style={{ flex: 1, alignItems: "center", gap: 3, paddingVertical: 14, paddingHorizontal: 2, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: alpha(cd.color, 0.09) }}>
          <T w="displayMedium" s={31} numberOfLines={1} adjustsFontSizeToFit style={num}>{v}</T><T w="medium" s={12} c="text2">{t(unit)}</T>
        </View>
      ))}
    </View>
  );
};

const Hero = ({ cd, st, now, nearest, onEdit, onZen }) => {
  const { colors } = useTheme();
  const label = t(st.state === "today" ? "Bugün" : nearest ? "Sıradaki" : "Seçili");
  return (
    <View style={{ borderRadius: 28, padding: 18, gap: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: alpha(cd.color, 0.35), overflow: "hidden" }}>
      <View pointerEvents="none" style={{ position: "absolute", inset: 0, backgroundColor: alpha(cd.color, 0.07) }} />
      <View style={{ flexDirection: "row", gap: 14, alignItems: "flex-start" }}>
        <EmojiBox routine={cd} size={56} />
        <View style={{ flex: 1, gap: 4 }}>
          <T w="semibold" s={12} color={cd.color}>{label === dayWord(st.at, now) ? label : `${label} · ${dayWord(st.at, now)}`}</T>
          <T w="displaySemibold" s={23}>{cd.title}</T>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <IconBtn icon="arrow-expand-all" label={t("Tam ekran: {title}", { title: cd.title })} onPress={onZen} />
          <IconBtn icon="pencil-outline" label={t("Düzenle: {title}", { title: cd.title })} onPress={onEdit} />
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}><Tag icon="calendar-outline" label={fmtDate(st.at)} /><RepeatTag cd={cd} st={st} />{typeof cd.id === "string" ? <Tag icon="cloud-upload-outline" label={t("Eşitlenmeyi bekliyor")} /> : null}</View>
      <Units cd={cd} st={st} />
      {cd.note ? <T c="text2" style={{ lineHeight: 21 }}>{cd.note}</T> : null}
      <Progress st={st} color={cd.color} />
      {nearest ? null : <Pressable onPress={() => countdownStore.select(null)} accessibilityRole="button" style={{ flexDirection: "row", alignSelf: "flex-start", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: colors.border }}><Icon name="restore" size={15} color={colors.text2} /><T w="medium" s={13} c="text2">{t("En yakına dön")}</T></Pressable>}
    </View>
  );
};

const CardTime = ({ st }) => {
  const now = useSecond();
  const p = partsOf(st.at - now);
  const clock = `${pad(p.h)}:${pad(p.m)}:${pad(p.s)}`;
  const [big, small] = st.state === "today" ? [`🎉 ${t("Bugün")}`, ""] : p.d > 0 ? [t("{n} gün", { n: p.d }), clock] : [clock, t("kaldı")];
  return <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}><T w="displayMedium" s={28} style={num}>{big}</T><T c="text2" style={num}>{small}</T></View>;
};

const CountdownCard = ({ cd, st, now, onEdit }) => {
  const { colors } = useTheme();
  return (
    <View style={{ borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: "hidden" }}>
      <View style={{ position: "absolute", top: 0, bottom: 0, start: 0, width: 5, backgroundColor: cd.color }} />
      <Pressable onPress={() => countdownStore.select(cd.id)} accessibilityRole="button" accessibilityLabel={t("Büyük göster: {text}", { text: countdownText(cd, st, now) })} style={({ pressed }) => ({ padding: 16, gap: 12, backgroundColor: pressed ? colors.surface2 : "transparent" })}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingEnd: 38 }}>
          <EmojiBox routine={cd} size={44} />
          <View style={{ flex: 1, gap: 2 }}><T w="displayMedium" s={16.5} numberOfLines={1}>{cd.title}</T><T s={12.5} c="text2">{fmtShort(st.at)}</T></View>
        </View>
        <CardTime st={st} />
        <View style={{ flexDirection: "row", alignItems: "center" }}><T w="medium" s={12.5} c="text2" style={{ flex: 1 }}>{dayWord(st.at, now)}</T><RepeatTag cd={cd} st={st} /></View>
        <Progress st={st} color={cd.color} height={5} />
      </Pressable>
      <Pressable onPress={onEdit} hitSlop={6} accessibilityRole="button" accessibilityLabel={t("Düzenle: {title}", { title: cd.title })} style={{ position: "absolute", top: 14, end: 12, width: 38, height: 38, alignItems: "center", justifyContent: "center" }}><Icon name="pencil-outline" size={19} color={colors.text3} /></Pressable>
    </View>
  );
};

// Saati her saniye yoklar; yalnızca durum değişince (sıfıra ulaşma, gün dönümü) haber verir.
const Watcher = ({ items, onChange }) => {
  const now = useSecond();
  const key = keyOf(items, now);
  const last = useRef(key);
  useEffect(() => {
    if (last.current === key) return;
    const before = last.current;
    last.current = key;
    onChange(before);
  }, [key, onChange]);
  return null;
};

const Countdowns = ({ navigation }) => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { items, error, selectedId } = useCountdowns();
  const zen = useZen();
  const [form, setForm] = useState(undefined);
  const [now, setNow] = useState(() => new Date());
  const [pastOpen, setPastOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const scroll = useRef(null);

  useFocusEffect(useCallback(() => { setNow(new Date()); countdownStore.load(); }, [user?.id]));
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") { setNow(new Date()); countdownStore.load(); } });
    return () => sub.remove();
  }, []);
  useEffect(() => { setNow(new Date()); }, [items]);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: true }); }, [selectedId]);

  const onState = useCallback((before) => {
    const at = new Date();
    setNow(at);
    classify(items || [], at).live.filter((r) => r.st.state === "today" && before.includes(`${r.cd.id}:upcoming:`)).forEach((r) => toast(`${r.cd.emoji} ${t("{title}: o gün geldi! 🎉", { title: r.cd.title })}`, "ok", 6000));
  }, [items]);

  const { live, past } = useMemo(() => classify(items || [], now), [items, now]);
  const featured = live.find((r) => r.cd.id === selectedId) || live[0] || null;
  const rest = live.filter((r) => r !== featured);
  const first = live[0];

  // Tam ekran: aynı sayfa arka planları kullanır; içerik buradan gider.
  const zenData = useCallback((id) => ({
    id, items: live.map(({ cd, st }) => ({ id: cd.id, emoji: cd.emoji, title: cd.title, color: cd.color, today: st.state === "today", at: st.at.getTime(), from: st.from.getTime(), sub: [fmtDate(st.at), dayWord(st.at, now), ...(st.nth > 0 ? [t("{n}. yıl", { n: st.nth })] : [])].join(" · ") })),
  }), [live, now]);
  const featuredId = featured?.cd.id;
  useEffect(() => {
    if (!zen.open || !zen.countdown) return;
    if (featuredId === undefined) zenStore.close(); else zenStore.setCountdown(zenData(featuredId));
  // Yalnızca içerik değişince gönderilir.
  }, [zen.open, featuredId, zenData]);
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener("countdownStep", (dir) => {
      if (live.length < 2) return;
      const i = live.findIndex((r) => r.cd.id === featuredId);
      countdownStore.select(live[(i + dir + live.length) % live.length].cd.id);
    });
    return () => sub.remove();
  }, [live, featuredId]);

  const summary = first
    ? `${t("{n} yaklaşan gün", { n: live.length })} · ${first.st.state === "today" ? t("bugün: {title} 🎉", { title: first.cd.title }) : t("sıradaki: {title}, {when}", { title: first.cd.title, when: lower(dayWord(first.st.at, now)) })}`
    : past.length ? t("{n} geçmiş geri sayım.", { n: past.length }) : t("Sınav, tatil, doğum günü… Kaç gün kaldığını tek bakışta gör.");

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <PageHead title={t("Geri sayım")} onBack={() => navigation.goBack()} onAdd={() => setForm(null)} addLabel={t("Yeni Geri Sayım")} />
      {items?.length ? <Watcher items={items} onChange={onState} /> : null}
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={async () => { setRefreshing(true); await countdownStore.load(); setRefreshing(false); }} />}>
        <View><T w="displaySemibold" s={26}>{t("Önemli günlerin")}</T><T c="text2" s={13.5}>{items ? summary : ""}</T></View>
        {items === null ? (error ? <Empty art="📡" title={t("Geri sayımlar yüklenemedi")} text={error}><Btn kind="soft" label={t("Tekrar dene")} onPress={countdownStore.load} /></Empty> : <View style={{ height: 250, borderRadius: 28, backgroundColor: colors.surface2 }} />)
          : !items.length ? (
            <Empty art="⏳" title={t("Henüz geri sayım yok")} text={t("Sınav, tatil, doğum günü… Beklediğin günü ekle, kaç gün kaldığını buradan takip et.")}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>{PRESETS.map((p) => <Chip key={p.title} small onPress={() => setForm({ ...p, title: t(p.title) })}>{`${p.emoji} ${t(p.title)}`}</Chip>)}</View>
            </Empty>
          ) : featured ? <Hero cd={featured.cd} st={featured.st} now={now} nearest={featured === first} onEdit={() => setForm(featured.cd)} onZen={() => zenStore.openCountdown(zenData(featured.cd.id))} />
            : <Empty art="🗓️" title={t("Yaklaşan bir gün yok")} text={t("Tüm geri sayımların geçmişte kaldı. Yenisini ekle!")} />}
        {rest.length ? <T w="displayMedium" s={18} style={{ marginTop: 6 }}>{t(featured !== first ? "Diğer günler" : "Yaklaşanlar")} <T s={14} c="text2">{rest.length}</T></T> : null}
        {rest.map((r) => <CountdownCard key={r.cd.ref || r.cd.id} cd={r.cd} st={r.st} now={now} onEdit={() => setForm(r.cd)} />)}
        {past.length ? (
          <Pressable onPress={() => setPastOpen(!pastOpen)} accessibilityRole="button" accessibilityState={{ expanded: pastOpen }} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, marginTop: 4 }}>
            <T w="displayMedium" s={18} style={{ flex: 1 }}>{t("Geçmiş")} <T s={14} c="text2">{past.length}</T></T><Icon name={pastOpen ? "chevron-up" : "chevron-down"} size={22} color={colors.text3} />
          </Pressable>
        ) : null}
        {pastOpen ? past.map(({ cd, st }) => (
          <Pressable key={cd.ref || cd.id} onPress={() => setForm(cd)} accessibilityRole="button" accessibilityLabel={t("Düzenle: {title}", { title: cd.title })} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
            <EmojiBox routine={cd} size={40} /><View style={{ flex: 1 }}><T w="medium" numberOfLines={1}>{cd.title}</T><T s={12.5} c="text2">{fmtShort(st.at)}</T></View><T s={12.5} c="text2">{dayWord(st.at, now)}</T>
          </Pressable>
        )) : null}
      </ScrollView>
      <CountdownForm item={form} onClose={() => setForm(undefined)} />
    </SafeAreaView>
  );
};

export default Countdowns;

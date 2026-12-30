import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AppState, FlatList, Pressable, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Btn, Icon, IconBtn, T, TopBar } from "../../components/ui";
import { Empty, Input, MenuItem, Segmented, Sheet, Tag, alpha, badgeIcon } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { clock, duration, goal } from "../../util/format";
import { elapsed, routineStore, useRoutines } from "../../util/routineStore";
import { getLang, t } from "../../util/i18n";
import RoutineForm from "./Form";
import RoutineSort from "./Sort";
import { EmojiBox, PlayBtn, PriorityTag, colorOf, confirmDelete, useTick } from "./shared";

const Card = React.memo(({ r, busy, onOpen, onMenu }) => {
  const { colors, isDark } = useTheme();
  useTick(r.active);
  const c = colorOf(r);
  return (
    <View style={{ borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: r.active ? alpha(c, 0.55) : colors.border, overflow: "hidden", opacity: r.local ? 0.75 : 1 }}>
      {r.active ? <View pointerEvents="none" style={{ position: "absolute", inset: 0, backgroundColor: alpha(c, isDark ? 0.1 : 0.05) }} /> : null}
      <View style={{ position: "absolute", top: 0, bottom: 0, start: 0, width: 5, backgroundColor: c }} />
      <View style={{ padding: 18, gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Pressable onPress={onOpen} disabled={r.local} accessibilityRole="button" accessibilityLabel={r.title} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12 }}>
            <EmojiBox routine={r} />
            <View style={{ flex: 1, gap: 5 }}>
              <T w="displayMedium" s={17} numberOfLines={1}>{r.title}</T>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <PriorityTag value={r.priority} />
                {r.dailyGoalMinutes > 0 ? <Tag icon="bullseye" label={goal(r.dailyGoalMinutes)} /> : null}
                {r.isMainPage ? <Tag icon="home-outline" /> : null}
              </View>
            </View>
          </Pressable>
          <Pressable onPress={onMenu} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("{title} seçenekleri", { title: r.title })} style={{ width: 34, height: 34, alignItems: "center", justifyContent: "center" }}><Icon name="dots-vertical" size={22} color={colors.text3} /></Pressable>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T w="displayMedium" s={30} c={r.active ? "text" : "text3"} style={{ fontVariant: ["tabular-nums"], writingDirection: "ltr" }}>{clock(elapsed(r))}</T>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              {r.active ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} /> : null}
              <T s={12.5} c="text2">{r.active ? t("Şu an çalışıyor") : r.local ? t("Eşitlenmeyi bekliyor") : t("Başlatmak için dokun")}</T>
            </View>
          </View>
          <PlayBtn routine={r} busy={busy} />
        </View>
        <View style={{ flexDirection: "row", gap: 16, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}><Icon name="history" size={15} color={c} /><T s={12.5} c="text2">{duration(r.totalAllTimeSeconds)}</T></View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}><Icon name="fire" size={15} color={colors.flame} /><T s={12.5} c="text2">{t("{n} gün seri", { n: r.streakDays })} {badgeIcon(r)}</T></View>
        </View>
      </View>
    </View>
  );
});

const Routines = ({ navigation }) => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { routines, error, pending } = useRoutines();
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(undefined);
  const [menu, setMenu] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [sorting, setSorting] = useState(false);

  useFocusEffect(useCallback(() => { routineStore.load(); }, [user?.id]));
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") routineStore.load(); });
    return () => sub.remove();
  }, []);

  const list = useMemo(() => {
    const q = query.trim().toLocaleLowerCase(getLang());
    return (routines || []).filter((r) => (filter !== "main" || r.isMainPage) && (filter !== "active" || r.active) && (!q || String(r.title).toLocaleLowerCase(getLang()).includes(q)));
  }, [routines, filter, query]);
  const running = (routines || []).filter((r) => r.active).length;
  const item = menu ? routineStore.find(menu) : null;
  const pick = (fn) => { setMenu(null); setTimeout(fn, 350); }; // menü kapanmadan yeni pencere açılmaz

  const header = (
    <View style={{ gap: 14, marginBottom: 2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T w="displaySemibold" s={28}>{t("Rutinlerim")}</T>
          <T c="text2" s={13.5}>{routines?.length ? t("{n} rutin", { n: routines.length }) + (running ? ` · ${t("{n} tanesi şu an çalışıyor", { n: running })}` : "") : t("Her gün biraz daha ileri. Kronometreyi başlat, gerisini untilTime halletsin.")}</T>
        </View>
        {routines?.length > 1 ? <IconBtn icon="sort" size={48} label={t("Rutinleri sırala")} onPress={() => setSorting(true)} /> : null}
        <Pressable onPress={() => setForm(null)} accessibilityRole="button" accessibilityLabel={t("Yeni Rutin")} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 16, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 })}><Icon name="plus" size={26} color="#fff" /></Pressable>
      </View>
      {routines?.length ? <><Input value={query} onChangeText={setQuery} placeholder={t("Rutin ara…")} accessibilityLabel={t("Rutin ara…")} clearButtonMode="while-editing" style={{ backgroundColor: colors.surface }} /><Segmented value={filter} onChange={setFilter} items={[["all", t("Tümü")], ["main", t("Ana sayfa")], ["active", t("Çalışan")]]} /></> : null}
    </View>
  );
  const empty = routines === null
    ? error ? <Empty art="📡" title={t("Rutinler yüklenemedi")} text={error}><Btn kind="soft" label={t("Tekrar dene")} onPress={routineStore.load} /></Empty>
      : <View style={{ gap: 14 }}>{[0, 1, 2].map((i) => <View key={i} style={{ height: 190, borderRadius: 24, backgroundColor: colors.surface2 }} />)}</View>
    : routines.length ? <Empty art="🔍" title={t("Sonuç yok")} text={t("Bu filtreyle eşleşen rutin bulunamadı.")} />
      : <Empty art="🌱" title={t("İlk rutinini oluştur")} text={t("Kitap okumak, spor, dil çalışması… Takip etmek istediğin her şey bir rutin olabilir.")}><Btn label={t("Rutin oluştur")} onPress={() => setForm(null)} /></Empty>;

  if (sorting && routines?.length > 1) {
    return (
      <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
        <TopBar />
        <RoutineSort routines={routines} onDone={() => setSorting(false)} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar />
      <FlatList data={list} keyExtractor={(r) => String(r.id)} ListHeaderComponent={header} ListEmptyComponent={empty} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 14, paddingBottom: 32 }}
        renderItem={({ item: r }) => <Card r={r} busy={pending.includes(r.id)} onOpen={() => navigation.navigate("RoutineDetail", { id: r.id })} onMenu={() => setMenu(r.id)} />}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={async () => { setRefreshing(true); await routineStore.load(); setRefreshing(false); }} />} />
      <RoutineForm routine={form} onClose={() => setForm(undefined)} />
      <Sheet visible={!!item} onClose={() => setMenu(null)} title={item ? `${item.emoji || "⏱️"}  ${item.title}` : ""}>
        {item ? (
          <View>
            {item.local ? null : <MenuItem icon="chart-line" label={t("Detay ve geçmiş")} onPress={() => pick(() => navigation.navigate("RoutineDetail", { id: item.id }))} />}
            <MenuItem icon="pencil-outline" label={t("Düzenle")} onPress={() => pick(async () => setForm(await routineStore.full(item.id)))} />
            <MenuItem icon={item.isMainPage ? "home-minus-outline" : "home-plus-outline"} label={item.isMainPage ? t("Ana sayfadan kaldır") : t("Ana sayfaya ekle")} onPress={() => pick(() => routineStore.toggleMain(item.id))} />
            <MenuItem icon="trash-can-outline" danger label={t("Sil")} onPress={() => pick(() => confirmDelete(item))} />
          </View>
        ) : null}
      </Sheet>
    </SafeAreaView>
  );
};

export default Routines;

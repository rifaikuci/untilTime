import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Btn, Card, Icon, T, TopBar } from "../../components/ui";
import { Input, Segmented, Sheet } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { goTo } from "../../util/navTabs";
import { doneTasks, openTasks, taskStore, useTasks } from "../../util/taskStore";
import { t } from "../../util/i18n";

// Görevler: tarihten bağımsız tek liste (web gorevler/ ile aynı): Yapılacaklar ve Tamamlananlar sekmeleri.

const Item = ({ item, onOpen }) => {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", opacity: item.saving ? 0.6 : 1 }}>
      <Pressable onPress={() => taskStore.toggle(item.id)} disabled={item.saving} accessibilityRole="checkbox" accessibilityState={{ checked: item.done }} accessibilityLabel={item.title}
        style={{ width: 46, minHeight: 46, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: item.done ? colors.primary : colors.border, backgroundColor: item.done ? colors.primary : "transparent", alignItems: "center", justifyContent: "center" }}>
          {item.done ? <Icon name="check-bold" size={15} color="#fff" /> : null}
        </View>
      </Pressable>
      <Pressable onPress={() => onOpen(item.id)} disabled={item.saving} accessibilityRole="button" accessibilityLabel={t("Düzenle: {title}", { title: item.title })} style={({ pressed }) => ({ flex: 1, minHeight: 46, justifyContent: "center", paddingVertical: 8, paddingHorizontal: 6, borderRadius: 12, backgroundColor: pressed ? colors.surface2 : "transparent" })}>
        <T s={15} c={item.done ? "text3" : "text"} style={{ lineHeight: 21, textDecorationLine: item.done ? "line-through" : "none" }}>{item.title}</T>
        {typeof item.id === "string" && !item.saving ? <T s={11.5} c="text3">{t("Eşitlenmeyi bekliyor")}</T> : null}
      </Pressable>
    </View>
  );
};

const EditSheet = ({ id, onClose }) => {
  const { colors } = useTheme();
  const item = id == null ? null : taskStore.find(id);
  const [title, setTitle] = useState("");
  useEffect(() => { setTitle((id == null ? null : taskStore.find(id))?.title || ""); }, [id]);
  const save = async () => {
    if (!title.trim()) { taskStore.rename(id, title); return; }
    onClose();
    taskStore.rename(id, title);
  };
  return (
    <Sheet visible={!!item} onClose={onClose} title={t("Görevi düzenle")} footer={<>
      <Btn kind="soft" label={t("Vazgeç")} onPress={onClose} />
      <Btn label={t("Kaydet")} onPress={save} style={{ flex: 1 }} />
    </>}>
      <Input value={title} onChangeText={setTitle} maxLength={200} autoFocus returnKeyType="done" onSubmitEditing={save} accessibilityLabel={t("Görevi düzenle")} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <ActionBtn icon="trash-can-outline" label={t("Sil")} color={colors.danger} onPress={() => { onClose(); taskStore.remove(id); }} />
      </View>
    </Sheet>
  );
};
const ActionBtn = ({ icon, label, color, onPress }) => {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, flexDirection: "row", gap: 8, minHeight: 46, alignItems: "center", justifyContent: "center", borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.surface2 : "transparent" })}>
      <Icon name={icon} size={19} color={color} /><T w="medium" s={14.5} color={color}>{label}</T>
    </Pressable>
  );
};

const Tasks = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation();
  const data = useTasks();
  const [tab, setTab] = useState("open"); // "open" | "done"
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const input = useRef(null);

  useFocusEffect(useCallback(() => { taskStore.load(); }, [user?.id]));
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") taskStore.load(); });
    return () => sub.remove();
  }, []);

  const open = openTasks(data.tasks);
  const done = doneTasks(data.tasks);
  const doneCount = done.length + data.doneMore;
  const known = data.loaded || data.tasks.length > 0;
  const list = tab === "open" ? open : done;

  const add = async () => {
    const title = text;
    if (!title.trim()) { input.current?.focus(); return; }
    setText("");
    setTab("open"); // eklenen görev görünsün
    if (!(await taskStore.add(title))) setText((now) => now || title);
  };

  const summary = open.length ? `${t("{n} görev kaldı", { n: open.length })}.` : doneCount ? t("Hepsi tamam! ✅") : t("Aklındakini yaz, bitirdikçe işaretle.");
  const withCount = (label, n) => (n ? `${label} ${n}` : label);

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar />
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 16, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={async () => { setRefreshing(true); await taskStore.load(); setRefreshing(false); }} />}>
        <View>
          <T w="displaySemibold" s={28}>{t("Yapılacaklar")}</T>
          <T c="text2" s={13.5}>{known ? summary : ""}</T>
        </View>

        <Card>
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 14 }}>
            <Input ref={input} value={text} onChangeText={setText} maxLength={200} returnKeyType="done" submitBehavior="submit" onSubmitEditing={add} accessibilityLabel={t("Yeni görev")}
              placeholder={t("Yeni görev ekle…")} style={{ flex: 1 }} />
            <Pressable onPress={add} accessibilityRole="button" accessibilityLabel={t("Görevi ekle")} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 14, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 })}><Icon name="plus" size={25} color="#fff" /></Pressable>
          </View>
          <Segmented items={[["open", withCount(t("Yapılacaklar"), open.length)], ["done", withCount(t("Tamamlananlar"), doneCount)]]} value={tab} onChange={setTab} />
          <View style={{ height: 10 }} />

          {list.map((x) => <Item key={x.id} item={x} onOpen={setEditing} />)}

          {list.length ? null : data.loaded ? (
            <T c="text2" style={{ textAlign: "center", paddingVertical: 18 }}>{tab === "open" ? t("Listen boş. Yukarıdan görev ekleyebilirsin.") : t("Henüz tamamlanan görev yok.")}</T>
          ) : data.error ? (
            <View style={{ gap: 12, paddingVertical: 12 }}><T c="text2" style={{ textAlign: "center" }}>{t("Görevler yüklenemedi: {error}", { error: data.error })}</T><Btn kind="soft" label={t("Tekrar dene")} onPress={() => taskStore.load()} /></View>
          ) : <View style={{ height: 46, borderRadius: 14, backgroundColor: colors.surface2 }} />}

          {tab === "open" && !open.length && data.loaded ? (
            <Pressable onPress={() => goTo(navigation, "Countdowns")} accessibilityRole="link" style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, paddingVertical: 8 }}>
              <Icon name="timer-sand" size={16} color={colors.text3} />
              <T s={13} c="text2" style={{ flexShrink: 1 }}>{t("Belirli bir günü olan işler için")} <T w="medium" s={13} color={colors.primary}>{t("Geri sayım’ı kullan")}</T></T>
            </Pressable>
          ) : null}
        </Card>
      </ScrollView>
      <EditSheet id={editing} onClose={() => setEditing(null)} />
    </SafeAreaView>
  );
};

export default Tasks;

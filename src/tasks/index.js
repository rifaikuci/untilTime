import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, RefreshControl, ScrollView, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Btn, Card, Icon, IconBtn, T, TopBar } from "../../components/ui";
import { Input, Segmented, Sheet, alpha } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { MONTHS, MONTHS_LONG, WEEKDAYS_LONG, WEEKDAYS_TINY, addDays, dayDiff, isoDay, parseDay } from "../../util/format";
import { dayTasks, monthOf, overdueTasks, taskStore, useTasks, weekOf } from "../../util/taskStore";
import { getLang, t } from "../../util/i18n";

const todayIso = () => isoDay(new Date());
const longDate = (d) => `${d.getDate()} ${t(MONTHS_LONG[d.getMonth()])}`;
const dayLabel = (iso) => {
  const diff = dayDiff(iso, todayIso());
  const d = parseDay(iso);
  return { 0: t("Bugün"), 1: t("Yarın"), "-1": t("Dün") }[diff] || `${longDate(d)} ${t(WEEKDAYS_LONG[d.getDay()])}`;
};
// Cümle içinde İngilizce "Today/Tomorrow/Yesterday" küçük harfle yazılır.
const inSentence = (iso) => (getLang() === "en" && Math.abs(dayDiff(iso, todayIso())) <= 1 ? dayLabel(iso).toLowerCase() : dayLabel(iso));

const Week = ({ days, selected, today, onPick }) => {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 5 }}>
      {days.map((w) => {
        const d = parseDay(w.date);
        const on = w.date === selected;
        const full = w.total > 0 && w.done === w.total;
        const soft = on ? "rgba(255,255,255,0.9)" : null;
        return (
          <Pressable key={w.date} onPress={() => onPick(w.date)} accessibilityRole="button" accessibilityState={{ selected: on }}
            accessibilityLabel={`${longDate(d)} ${t(WEEKDAYS_LONG[d.getDay()])}: ${w.total ? t("{done}/{total} görev", { done: w.done, total: w.total }) : t("görev yok")}`}
            style={({ pressed }) => ({ flex: 1, alignItems: "center", gap: 2, paddingVertical: 9, borderRadius: 14, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : pressed ? colors.surface3 : colors.surface2 })}>
            <T w="semibold" s={11} color={soft || (w.date === today ? colors.primary : colors.text3)}>{t(WEEKDAYS_TINY[d.getDay()])}</T>
            <T w="displayMedium" s={19} color={on ? "#fff" : colors.text}>{d.getDate()}</T>
            <View style={{ height: 16, justifyContent: "center" }}>
              {full ? <Icon name="check-bold" size={13} color={soft || colors.primary} /> : <T w="semibold" s={11} color={soft || colors.text2}>{w.total ? `${w.done}/${w.total}` : "·"}</T>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
};

// Aylık takvim: her günde görev durumu (✓ hepsi bitti · 2/3 · geçmişte biten olmayan kırmızı).
const VIEW_KEY = "@untiltime/tasks_view";
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];
const shiftMonth = (month, delta) => { const [y, m] = month.split("-").map(Number); return isoDay(new Date(y, m - 1 + delta, 1)).slice(0, 7); };

const MonthCal = ({ data, month, selected, today, onPick, onMonth }) => {
  const { colors } = useTheme();
  const [y, m] = month.split("-").map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const cells = [...Array(lead).fill(null), ...monthOf(data, month)];
  while (cells.length % 7) cells.push(null);
  return (
    <View style={{ padding: 12, gap: 6, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2 }}>
        <IconBtn icon="chevron-left" label={t("Önceki ay")} onPress={() => onMonth(-1)} />
        <T w="semibold" s={16} style={{ flex: 1, textAlign: "center" }}>{`${t(MONTHS_LONG[m - 1])} ${y}`}</T>
        <IconBtn icon="chevron-right" label={t("Sonraki ay")} onPress={() => onMonth(1)} />
      </View>
      <View style={{ direction: "ltr", gap: 4 }}>
        <View style={{ flexDirection: "row" }}>{MONDAY_FIRST.map((k) => <T key={k} w="semibold" s={11} c="text3" style={{ flex: 1, textAlign: "center" }}>{t(WEEKDAYS_TINY[k])}</T>)}</View>
        {Array.from({ length: cells.length / 7 }, (_, row) => (
          <View key={row} style={{ flexDirection: "row", gap: 4 }}>
            {cells.slice(row * 7, row * 7 + 7).map((w, col) => {
              if (!w) return <View key={col} style={{ flex: 1 }} />;
              const d = parseDay(w.date);
              const on = w.date === selected;
              const full = w.total > 0 && w.done === w.total;
              const late = w.date < today && w.done < w.total;
              const tone = on ? "#fff" : late ? colors.danger : colors.text2;
              return (
                <Pressable key={col} onPress={() => onPick(w.date)} accessibilityRole="button" accessibilityState={{ selected: on }}
                  accessibilityLabel={`${longDate(d)} ${t(WEEKDAYS_LONG[d.getDay()])}: ${w.total ? t("{done}/{total} görev", { done: w.done, total: w.total }) : t("görev yok")}`}
                  style={({ pressed }) => ({ flex: 1, height: 50, alignItems: "center", justifyContent: "center", gap: 1, borderRadius: 12, borderWidth: w.date === today && !on ? 1.5 : 0, borderColor: colors.primary, backgroundColor: on ? colors.primary : late ? alpha(colors.danger, 0.08) : pressed ? colors.surface3 : "transparent" })}>
                  <T w={on || w.date === today ? "semibold" : "medium"} s={14.5} color={on ? "#fff" : w.date === today ? colors.primary : colors.text}>{d.getDate()}</T>
                  <View style={{ height: 13, justifyContent: "center" }}>
                    {full ? <Icon name="check-bold" size={11} color={on ? "#fff" : colors.primary} /> : w.total ? <T w="semibold" s={9.5} color={tone}>{`${w.done}/${w.total}`}</T> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
};

const Item = ({ item, showDate, onOpen }) => {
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
        {showDate ? <T w="semibold" s={11.5} color={colors.danger}>{`${parseDay(item.date).getDate()} ${t(MONTHS[parseDay(item.date).getMonth()])}`}</T> : null}
        {typeof item.id === "string" && !item.saving ? <T s={11.5} c="text3">{t("Eşitlenmeyi bekliyor")}</T> : null}
      </Pressable>
      {showDate ? (
        <Pressable onPress={() => taskStore.moveToToday([item.id])} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${t("Bugüne taşı")}: ${item.title}`} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.surface3 : colors.surface })}>
          <Icon name="arrow-down-circle-outline" size={15} color={colors.text2} /><T w="medium" s={12.5} c="text2">{t("Bugüne")}</T>
        </Pressable>
      ) : null}
    </View>
  );
};

const EditSheet = ({ id, onClose }) => {
  const { colors } = useTheme();
  const item = id == null ? null : taskStore.find(id);
  const [title, setTitle] = useState("");
  const [late, setLate] = useState(false);
  useEffect(() => {
    const x = id == null ? null : taskStore.find(id);
    setTitle(x?.title || "");
    setLate(!!x && !x.done && x.date < todayIso());
  }, [id]);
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
        {late ? <ActionBtn icon="arrow-down-circle-outline" label={t("Bugüne taşı")} color={colors.text} onPress={() => { onClose(); taskStore.moveToToday([id]); }} /> : null}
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
  const { colors, isDark } = useTheme();
  const { user } = useAuth();
  const data = useTasks();
  const [today, setToday] = useState(todayIso);
  const [day, setDay] = useState(todayIso);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(null);
  const [lateOpen, setLateOpen] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [view, setView] = useState("week"); // "week" | "month"; cihazda hatırlanır
  const [shown, setShown] = useState(() => todayIso().slice(0, 7)); // aylık takvimde gösterilen ay
  const input = useRef(null);

  useEffect(() => { AsyncStorage.getItem(VIEW_KEY).then((v) => { if (v === "month") setView("month"); }).catch(() => {}); }, []);
  const changeView = (v) => { setView(v); AsyncStorage.setItem(VIEW_KEY, v).catch(() => {}); };
  useEffect(() => { setShown(day.slice(0, 7)); }, [day]);
  useFocusEffect(useCallback(() => { if (view === "month") taskStore.loadMonth(shown); }, [view, shown, user?.id]));

  useFocusEffect(useCallback(() => { taskStore.load(day); }, [day, user?.id]));
  // Gece yarısı geçince ve uygulamaya dönünce "bugün" yenilenir.
  useEffect(() => {
    const check = () => {
      const now = todayIso();
      if (now === today) return false;
      setToday(now);
      if (day === today) setDay(now);
      return true;
    };
    const id = setInterval(check, 30000);
    const sub = AppState.addEventListener("change", (s) => { if (s === "active" && !check()) taskStore.load(day); });
    return () => { clearInterval(id); sub.remove(); };
  }, [today, day]);

  const isToday = day === today;
  const list = dayTasks(data.tasks, day);
  const open = list.filter((x) => !x.done);
  const done = list.filter((x) => x.done);
  const late = isToday ? overdueTasks(data.tasks, today) : [];
  const diff = dayDiff(day, today);
  const label = dayLabel(day);
  const known = data.loaded[day] || list.length > 0;

  const add = async () => {
    const title = text;
    if (!title.trim()) { input.current?.focus(); return; }
    setText("");
    if (!(await taskStore.add(title, day))) setText((now) => now || title);
  };

  const summary = !list.length
    ? isToday ? (late.length ? t("Bugün için görev yok; {n} geciken görev var.", { n: late.length }) : t("Günün yapılacakları. Yaz, bitirdikçe işaretle.")) : t("{day} için henüz görev yok.", { day: inSentence(day) })
    : open.length ? `${t("{n} görev kaldı", { n: open.length })}${late.length ? ` · ${t("{n} geciken", { n: late.length })}` : ""}.` : t("Hepsi tamam! ✅");

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar />
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 16, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={async () => { setRefreshing(true); await Promise.all([taskStore.load(day), view === "month" ? taskStore.loadMonth(shown) : null]); setRefreshing(false); }} />}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <T w="displaySemibold" s={26} numberOfLines={2}>{Math.abs(diff) <= 1 ? `${label} · ${longDate(parseDay(day))}` : label}</T>
            <T c="text2" s={13.5}>{known ? summary : ""}</T>
          </View>
          {isToday ? null : <Pressable onPress={() => setDay(today)} accessibilityRole="button" accessibilityLabel={t("Bugüne dön")} style={({ pressed }) => ({ height: 40, paddingHorizontal: 12, borderRadius: 12, justifyContent: "center", backgroundColor: pressed ? colors.surface3 : colors.surface2 })}><T w="medium" s={13.5}>{t("Bugün")}</T></Pressable>}
          <IconBtn icon="chevron-left" label={t("Önceki gün")} onPress={() => setDay(addDays(day, -1))} />
          <IconBtn icon="chevron-right" label={t("Sonraki gün")} onPress={() => setDay(addDays(day, 1))} />
        </View>

        <Segmented items={[["week", t("Hafta")], ["month", t("Ay")]]} value={view} onChange={changeView} />
        {view === "month"
          ? <MonthCal data={data} month={shown} selected={day} today={today} onPick={setDay} onMonth={(delta) => setShown(shiftMonth(shown, delta))} />
          : <Week days={weekOf(data, day)} selected={day} today={today} onPick={setDay} />}

        <Card title={{ 0: t("Bugünün görevleri"), 1: t("Yarının görevleri"), "-1": t("Dünün görevleri") }[diff] || t("Görevler")} icon="format-list-checks" right={list.length ? <T w="medium" c="text2">{`${done.length}/${list.length}`}</T> : null}>
          {list.length ? <View style={{ height: 6, borderRadius: 6, backgroundColor: colors.ringTrack, overflow: "hidden", marginBottom: 14 }}><View style={{ height: 6, borderRadius: 6, width: `${Math.round((done.length / list.length) * 100)}%`, backgroundColor: colors.primary }} /></View> : null}
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
            <Input ref={input} value={text} onChangeText={setText} maxLength={200} returnKeyType="done" submitBehavior="submit" onSubmitEditing={add} accessibilityLabel={t("Yeni görev")}
              placeholder={isToday ? t("Yeni görev ekle…") : t("{day} için görev ekle…", { day: inSentence(day) })} style={{ flex: 1 }} />
            <Pressable onPress={add} accessibilityRole="button" accessibilityLabel={t("Görevi ekle")} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 14, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 })}><Icon name="plus" size={25} color="#fff" /></Pressable>
          </View>

          {late.length ? (
            <View style={{ marginBottom: 10, padding: 6, borderRadius: 14, borderWidth: 1, borderColor: alpha(colors.danger, 0.24), backgroundColor: alpha(colors.danger, isDark ? 0.1 : 0.05) }}>
              <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap" }}>
                <Pressable onPress={() => setLateOpen(!lateOpen)} accessibilityRole="button" accessibilityState={{ expanded: lateOpen }} style={{ flexDirection: "row", alignItems: "center", gap: 7, padding: 8, flexGrow: 1 }}>
                  <Icon name="alert-circle-outline" size={17} color={colors.danger} /><T w="semibold">{t("Gecikenler")} {late.length}</T><Icon name={lateOpen ? "chevron-up" : "chevron-down"} size={18} color={colors.text3} />
                </Pressable>
                <Pressable onPress={() => taskStore.moveToToday(late.map((x) => x.id))} accessibilityRole="button" style={{ padding: 8 }}><T w="medium" s={12.5} color={colors.primary}>{t("Hepsini bugüne taşı")}</T></Pressable>
              </View>
              {lateOpen ? late.map((x) => <Item key={x.id} item={x} showDate onOpen={setEditing} />) : null}
            </View>
          ) : null}

          {open.map((x) => <Item key={x.id} item={x} onOpen={setEditing} />)}
          {open.length && done.length ? <View style={{ height: 1, marginVertical: 6, marginHorizontal: 8, backgroundColor: colors.border }} /> : null}
          {done.map((x) => <Item key={x.id} item={x} onOpen={setEditing} />)}

          {list.length ? null : data.loaded[day] ? (
            <T c="text2" style={{ textAlign: "center", paddingVertical: 18 }}>{isToday ? t("Bugün için görev yok. Yukarıdan ekleyebilirsin.") : t("{day} için görev yok.", { day: inSentence(day) })}</T>
          ) : data.error ? (
            <View style={{ gap: 12, paddingVertical: 12 }}><T c="text2" style={{ textAlign: "center" }}>{t("Görevler yüklenemedi: {error}", { error: data.error })}</T><Btn kind="soft" label={t("Tekrar dene")} onPress={() => taskStore.load(day)} /></View>
          ) : <View style={{ height: 46, borderRadius: 14, backgroundColor: colors.surface2 }} />}
        </Card>
      </ScrollView>
      <EditSheet id={editing} onClose={() => setEditing(null)} />
    </SafeAreaView>
  );
};

export default Tasks;

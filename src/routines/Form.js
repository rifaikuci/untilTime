import React, { useEffect, useState } from "react";
import { Pressable, Switch, View } from "react-native";
import { Btn, Chip, Icon, IconBtn, T } from "../../components/ui";
import { Field, Input, Sheet, alpha } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { goal, isTruthy } from "../../util/format";
import { routineStore } from "../../util/routineStore";
import { toast } from "../../util/toast";
import { t } from "../../util/i18n";
import { EmojiBox, PRIORITIES, PriorityTag, confirmDelete } from "./shared";

const COLORS = ["#FF6B6B", "#6366F1", "#3B82F6", "#10B981", "#F59E0B", "#EC4899", "#8B5CF6", "#14B8A6", "#F97316", "#EF4444", "#06B6D4", "#84CC16"];
const EMOJIS = ["⏱️", "💻", "📚", "🏋️", "🧘", "🇬🇧", "📋", "🎨", "🎵", "✍️", "🏃", "🧠", "🍳", "💤", "🌅", "🎯", "🔬", "📐", "🎸", "🏊", "🚴", "📷", "🌿", "💼"];
const DAYS = [[1, "Pt", "Pazartesi"], [2, "Sa", "Salı"], [3, "Ça", "Çarşamba"], [4, "Pe", "Perşembe"], [5, "Cu", "Cuma"], [6, "Ct", "Cumartesi"], [0, "Pz", "Pazar"]];
const GOALS = [15, 30, 45, 60, 90, 120];

const fill = (d) => ({
  title: d?.title || "", color: (d?.color || COLORS[0]).toUpperCase(), emoji: d?.emoji || "⏱️", priority: d?.priority || "medium",
  dailyGoalMinutes: Number(d?.dailyGoalMinutes) || 0, reminderDays: (Array.isArray(d?.reminderDays) ? d.reminderDays : []).map(Number),
  note: d?.note || "", isMainPage: d?.isMainPage === undefined ? true : isTruthy(d.isMainPage),
});

// routine: undefined = kapalı, null = yeni, nesne = düzenle
const RoutineForm = ({ routine, onClose, onDeleted }) => {
  const { colors } = useTheme();
  const [form, setForm] = useState(fill());
  const [saving, setSaving] = useState(false);
  const open = routine !== undefined;
  const id = routine?.id ? Number(routine.id) : null;

  useEffect(() => { if (open) setForm(fill(routine)); }, [open, routine]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setGoal = (v) => set({ dailyGoalMinutes: Math.min(600, Math.max(0, v)) });

  const save = async () => {
    const title = form.title.trim();
    if (!title) { toast(t("Rutin adı giriniz."), "err"); return; }
    setSaving(true);
    try {
      await routineStore.save(id, { ...form, title, note: form.note.trim(), isMainPage: form.isMainPage ? 1 : 0 });
      onClose();
    } catch (error) { toast(error.message, "err"); } finally { setSaving(false); }
  };
  const cell = (on) => ({ width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: on ? alpha(form.color, 0.16) : colors.surface2, borderWidth: on ? 2 : 1, borderColor: on ? form.color : colors.border });

  return (
    <Sheet visible={open} onClose={onClose} title={id ? t("Rutini Düzenle") : t("Yeni Rutin")}
      footer={<>{id ? <Btn kind="soft" label={t("Sil")} disabled={saving} onPress={() => confirmDelete({ ...routine, id }, () => { onClose(); onDeleted?.(); })} /> : null}<Btn label={saving ? t("Kaydediliyor") : t("Kaydet")} onPress={save} disabled={saving} style={{ flex: 1 }} /></>}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 18, backgroundColor: alpha(form.color, 0.08), borderWidth: 1, borderColor: alpha(form.color, 0.3) }}>
        <EmojiBox routine={form} />
        <View style={{ flex: 1, gap: 5 }}>
          <T w="displayMedium" s={17} c={form.title.trim() ? "text" : "text3"} numberOfLines={1}>{form.title.trim() || t("Rutin adı…")}</T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><PriorityTag value={form.priority} />{form.dailyGoalMinutes ? <T s={12} c="text2">🎯 {goal(form.dailyGoalMinutes)}</T> : null}</View>
        </View>
      </View>
      <Field icon="format-title" label={t("Rutin adı")}><Input value={form.title} onChangeText={(title) => set({ title })} maxLength={60} placeholder={t("Örn. İngilizce çalışma")} accessibilityLabel={t("Rutin adı")} /></Field>
      <Field icon="emoticon-happy-outline" label={t("Simge")}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {(EMOJIS.includes(form.emoji) ? EMOJIS : [...EMOJIS, form.emoji]).map((em) => <Pressable key={em} onPress={() => set({ emoji: em })} accessibilityRole="button" accessibilityLabel={em} accessibilityState={{ selected: form.emoji === em }} style={cell(form.emoji === em)}><T s={22}>{em}</T></Pressable>)}
        </View>
      </Field>
      <Field icon="palette-outline" label={t("Renk")}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {COLORS.map((c) => <Pressable key={c} onPress={() => set({ color: c })} accessibilityRole="button" accessibilityLabel={t("Renk {hex}", { hex: c })} accessibilityState={{ selected: form.color === c }} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c, alignItems: "center", justifyContent: "center", borderWidth: form.color === c ? 3 : 0, borderColor: colors.text }}>{form.color === c ? <Icon name="check" size={18} color="#fff" /> : null}</Pressable>)}
        </View>
      </Field>
      <Field icon="flag-outline" label={t("Öncelik")}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {PRIORITIES.map(([key, label, icon, c]) => {
            const on = form.priority === key;
            return <Pressable key={key} onPress={() => set({ priority: key })} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ flex: 1, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", paddingVertical: 12, borderRadius: 13, borderWidth: on ? 2 : 1, borderColor: on ? c : colors.border, backgroundColor: on ? alpha(c, 0.12) : colors.surface2 }}><Icon name={icon} size={16} color={on ? c : colors.text2} /><T w="medium" s={13.5} c={on ? "text" : "text2"}>{t(label)}</T></Pressable>;
          })}
        </View>
      </Field>
      <Field icon="bullseye" label={t("Günlük hedef")} right={goal(form.dailyGoalMinutes)}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <IconBtn icon="minus" label={t("Hedefi azalt")} onPress={() => setGoal(form.dailyGoalMinutes - 15)} />
          <T w="displayMedium" s={18} style={{ minWidth: 74, textAlign: "center" }}>{form.dailyGoalMinutes} <T s={12} c="text2">{t("dk")}</T></T>
          <IconBtn icon="plus" label={t("Hedefi artır")} onPress={() => setGoal(form.dailyGoalMinutes + 15)} />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{GOALS.map((g) => <Chip key={g} small active={form.dailyGoalMinutes === g} onPress={() => setGoal(g)}>{goal(g)}</Chip>)}</View>
      </Field>
      <Field icon="bell-outline" label={t("Hatırlatma günleri")}>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {DAYS.map(([key, short, long]) => {
            const on = form.reminderDays.includes(key);
            return <Pressable key={key} onPress={() => set({ reminderDays: on ? form.reminderDays.filter((d) => d !== key) : [...form.reminderDays, key].sort() })} accessibilityRole="button" accessibilityLabel={t(long)} accessibilityState={{ selected: on }} style={{ flex: 1, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: on ? form.color : colors.surface2, borderWidth: 1, borderColor: on ? form.color : colors.border }}><T w="medium" s={13} color={on ? "#fff" : colors.text2}>{t(short)}</T></Pressable>;
          })}
        </View>
      </Field>
      <Field icon="notebook-outline" label={t("Not")}><Input multiline value={form.note} onChangeText={(note) => set({ note })} maxLength={500} placeholder={t("Bu rutinle ilgili kısa bir not…")} accessibilityLabel={t("Not")} /></Field>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border }}>
        <View style={{ flex: 1, gap: 2 }}><T w="medium">{t("Ana sayfada göster")}</T><T s={12.5} c="text2">{t("Pomodoro ekranındaki rutin listesinde yer alır.")}</T></View>
        <Switch value={form.isMainPage} onValueChange={(isMainPage) => set({ isMainPage })} trackColor={{ true: colors.primary }} accessibilityLabel={t("Ana sayfada göster")} />
      </View>
    </Sheet>
  );
};

export default RoutineForm;

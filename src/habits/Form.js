import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Btn, Chip, T } from "../../components/ui";
import { Field, Input, Sheet, alpha } from "../../components/ui/extra";
import { ColorPicker, DayPicker, EmojiPicker } from "../../components/ui/pickers";
import { habitStore } from "../../util/habitStore";
import { useRoutines } from "../../util/routineStore";
import { toast } from "../../util/toast";
import { t } from "../../util/i18n";
import { EmojiBox } from "../routines/shared";
import { PRESETS, confirmDelete, daysText } from "./shared";

const EMOJIS = ["✅", "🕌", "📖", "🤲", "📿", "🏃", "💧", "🧘", "📚", "🛏️", "🌅", "🍎", "🥗", "🚭", "💊", "✍️", "🦷", "🧹", "💰", "🎸", "🙏", "🧠", "🚶", "❤️"];
const fill = (h) => ({ title: h?.title || "", emoji: h?.emoji || "✅", color: (h?.color || "#10B981").toUpperCase(), days: [...(h?.days || [])], note: h?.note || "", routineId: h?.routine?.id || 0 });

// habit: undefined = kapalı, null = yeni, nesne = düzenle (id yoksa hazır öneri)
const HabitForm = ({ habit, onClose, onDeleted }) => {
  const { routines } = useRoutines();
  const [form, setForm] = useState(fill());
  const [saving, setSaving] = useState(false);
  const open = habit !== undefined;
  const id = habit?.id || null;
  const linkable = (routines || []).filter((r) => !r.local);

  useEffect(() => { if (open) setForm(fill(habit)); }, [open, habit]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const usePreset = (p) => set({ title: t(p.title), emoji: p.emoji, color: p.color, days: [...p.days] });

  const save = async () => {
    const title = form.title.trim();
    if (!title) { toast(t("Bir ad giriniz."), "err"); return; }
    // Bağlı rutin silinmişse bağlantı kalkar; rutin listesi hiç gelmediyse mevcut bağlantı korunur.
    const linked = linkable.find((r) => r.id === form.routineId) || (!routines && habit?.routine) || null;
    setSaving(true);
    try {
      await habitStore.save(id, { title, emoji: form.emoji, color: form.color, days: form.days.length === 7 ? [] : form.days, note: form.note.trim(), routineId: linked?.id || 0 }, linked ? { id: linked.id, title: linked.title, emoji: linked.emoji } : null);
      onClose();
    } catch (error) { toast(error.message, "err"); } finally { setSaving(false); }
  };

  return (
    <Sheet visible={open} onClose={onClose} title={id ? t("Alışkanlığı Düzenle") : t("Yeni Alışkanlık")}
      footer={<>{id ? <Btn kind="soft" label={t("Sil")} disabled={saving} onPress={() => confirmDelete(habit, () => { onClose(); onDeleted?.(); })} /> : null}<Btn label={saving ? t("Kaydediliyor") : t("Kaydet")} onPress={save} disabled={saving} style={{ flex: 1 }} /></>}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 18, backgroundColor: alpha(form.color, 0.08), borderWidth: 1, borderColor: alpha(form.color, 0.3) }}>
        <EmojiBox routine={form} />
        <View style={{ flex: 1, gap: 3 }}>
          <T w="displayMedium" s={17} c={form.title.trim() ? "text" : "text3"} numberOfLines={1}>{form.title.trim() || t("Alışkanlık adı…")}</T>
          <T s={12.5} c="text2">{daysText(form.days)}</T>
        </View>
      </View>
      {id ? null : <Field icon="lightning-bolt-outline" label={t("Hızlı başla")}><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>{PRESETS.map((p) => <Chip key={p.title} small onPress={() => usePreset(p)}>{`${p.emoji} ${t(p.title)}`}</Chip>)}</View></Field>}
      <Field icon="format-title" label={t("Ad")}><Input value={form.title} onChangeText={(title) => set({ title })} maxLength={60} placeholder={t("Örn. Bir vakit cemaatle namaz")} accessibilityLabel={t("Ad")} /></Field>
      <Field icon="calendar-week" label={t("Hangi günler?")} right={daysText(form.days)}>
        <DayPicker value={form.days} color={form.color} onChange={(days) => set({ days })} />
        <T s={12.5} c="text2">{t("Seçmediğin günler seriyi bozmaz. Hiçbiri ya da hepsi seçiliyse her gün sayılır.")}</T>
      </Field>
      {linkable.length ? (
        <Field icon="link-variant" label={`${t("Rutine bağla")} ${t("(isteğe bağlı)")}`}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
            <Chip small active={!linkable.some((r) => r.id === form.routineId)} color={form.color} onPress={() => set({ routineId: 0 })}>{t("Bağlama (yalnızca elle işaretle)")}</Chip>
            {linkable.map((r) => <Chip key={r.id} small active={form.routineId === r.id} color={form.color} onPress={() => set({ routineId: r.id })}>{`${r.emoji || "⏱️"} ${r.title}`}</Chip>)}
          </View>
          <T s={12.5} c="text2">{t("Bağlarsan, o rutin için kronometre ya da pomodoro çalıştırdığın günler kendiliğinden işaretlenir. Geçmiş günler de dahil.")}</T>
        </Field>
      ) : null}
      <Field icon="emoticon-happy-outline" label={t("Simge")}><EmojiPicker options={EMOJIS} value={form.emoji} color={form.color} onChange={(emoji) => set({ emoji })} /></Field>
      <Field icon="palette-outline" label={t("Renk")}><ColorPicker value={form.color} onChange={(color) => set({ color })} /></Field>
      <Field icon="notebook-outline" label={t("Not")}><Input multiline value={form.note} onChangeText={(note) => set({ note })} maxLength={500} placeholder={t("Hedefin, neden önemli olduğu…")} accessibilityLabel={t("Not")} /></Field>
    </Sheet>
  );
};

export default HabitForm;

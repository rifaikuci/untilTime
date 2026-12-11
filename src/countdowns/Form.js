import React, { useEffect, useRef, useState } from "react";
import { Alert, Pressable, Switch, View } from "react-native";
import { Btn, Chip, T } from "../../components/ui";
import { DatePanel, PickerButton, TimePanel } from "../../components/ui/DateTimePicker";
import { Field, Input, Sheet, alpha } from "../../components/ui/extra";
import { ColorPicker, EmojiPicker } from "../../components/ui/pickers";
import { useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { countdownReminders } from "../../util/countdownReminders";
import { countdownStore } from "../../util/countdownStore";
import { routineReminders } from "../../util/routineReminders";
import { dayWord, fmtDate, hasTime, parseStamp, status, timeOf } from "../../util/countdowns";
import { MONTHS_LONG, WEEKDAYS_LONG, isoDay, parseDay } from "../../util/format";
import { toast } from "../../util/toast";
import { t } from "../../util/i18n";
import { EmojiBox } from "../routines/shared";

const EMOJIS = ["📅", "🎂", "🎓", "📝", "✈️", "🏖️", "🎉", "💍", "❤️", "🎁", "🏁", "💼", "🏠", "👶", "⚽", "🎮", "🎤", "🏥", "🚗", "🌙", "☀️", "🎯", "⭐"];
export const PRESETS = [["Doğum günüm", "🎂", "#EC4899", true], ["Sınav", "📝", "#6366F1", false], ["Tatil", "🏖️", "#06B6D4", false], ["Yıl dönümü", "❤️", "#FF6B6B", true]]
  .map(([title, emoji, color, repeatYearly]) => ({ title, emoji, color, repeatYearly }));

const fill = (cd) => {
  const at = cd?.targetDate ? parseStamp(cd.targetDate) : null;
  return { title: cd?.title || "", emoji: cd?.emoji || "📅", color: (cd?.color || "#6366F1").toUpperCase(), note: cd?.note || "", repeatYearly: !!cd?.repeatYearly, reminderEnabled: !!cd?.reminderEnabled, date: at ? isoDay(at) : "", time: at && hasTime(at) ? timeOf(at) : "" };
};

// item: undefined = kapalı, null = yeni, nesne = düzenle (id yoksa hazır öneri)
const CountdownForm = ({ item, onClose }) => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [guestOn, setGuestOn] = useState(true);
  const [form, setForm] = useState(fill());
  const [panel, setPanel] = useState(null);
  const [saving, setSaving] = useState(false);
  const open = item !== undefined;
  const id = item?.id || null;

  useEffect(() => { if (open) { setForm(fill(item)); setPanel(item && !item.id ? "date" : null); countdownReminders.guestOn().then(setGuestOn); } }, [open, item]);
  // Genel ayar kapalıysa (web profil / Diğer) formda uyarı gösterilir.
  const allMuted = user?.id ? user.countdownReminders === false : !guestOn;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const usePreset = (p) => { set({ title: t(p.title), emoji: p.emoji, color: p.color, repeatYearly: p.repeatYearly }); if (!form.date) setPanel("date"); };

  const save = async () => {
    const title = form.title.trim();
    if (!title) { toast(t("Bir ad giriniz."), "err"); return; }
    if (!form.date) { toast(t("Bir tarih seçiniz."), "err"); setPanel("date"); return; }
    setSaving(true);
    try {
      // Bildirim istendiyse izin sorulur (reddedilirse kayıt yine yapılır, uyarı gösterilir).
      if (form.reminderEnabled && !allMuted && !(await routineReminders.ensurePermission())) toast(t("Bildirim izni verilmedi. Hatırlatmalar için Ayarlar'dan izin verebilirsin."), "err", 5000);
      await countdownStore.save(id, { title, emoji: form.emoji, color: form.color, note: form.note.trim(), targetDate: `${form.date} ${form.time || "00:00"}:00`, repeatYearly: form.repeatYearly ? 1 : 0, reminderEnabled: form.reminderEnabled ? 1 : 0 });
      onClose();
    } catch (error) { toast(error.message, "err"); } finally { setSaving(false); }
  };
  const confirmDelete = () => Alert.alert(t("Geri sayım silinsin mi?"), t("“{title}” listeden kaldırılacak.", { title: item.title }), [
    { text: t("Vazgeç"), style: "cancel" },
    { text: t("Sil"), style: "destructive", onPress: async () => { if (await countdownStore.remove(id)) onClose(); } },
  ]);

  const titleRef = useRef(null);
  const now = new Date();
  const st = form.date ? status({ targetDate: `${form.date} ${form.time || "00:00"}`, repeatYearly: form.repeatYearly }, now) : null;
  const d = form.date ? parseDay(form.date) : null;

  return (
    <Sheet visible={open} onClose={onClose} title={id ? t("Geri Sayımı Düzenle") : t("Yeni Geri Sayım")}
      footer={<>{id ? <Btn kind="soft" label={t("Sil")} disabled={saving} onPress={confirmDelete} /> : null}<Btn label={saving ? t("Kaydediliyor") : t("Kaydet")} onPress={save} disabled={saving} style={{ flex: 1 }} /></>}>
      {/* Önizlemeye dokununca Ad alanına odaklanır. */}
      <Pressable onPress={() => titleRef.current?.focus()} accessibilityRole="button" accessibilityLabel={t("Ad")}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 18, backgroundColor: alpha(form.color, 0.08), borderWidth: 1, borderColor: alpha(form.color, 0.3), opacity: pressed ? 0.8 : 1 })}>
        <EmojiBox routine={form} />
        <View style={{ flex: 1, gap: 3 }}>
          <T w="displayMedium" s={17} c={form.title.trim() ? "text" : "text3"} numberOfLines={1}>{form.title.trim() || t("Etkinlik adı…")}</T>
          <T s={12.5} c="text2">{st ? `${fmtDate(st.at)} · ${dayWord(st.at, now)}` : t("Tarih seçilmedi")}</T>
        </View>
      </Pressable>
      {id ? null : <Field icon="lightning-bolt-outline" label={t("Hızlı başla")}><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>{PRESETS.map((p) => <Chip key={p.title} small onPress={() => usePreset(p)}>{`${p.emoji} ${t(p.title)}`}</Chip>)}</View></Field>}
      <Field icon="format-title" label={t("Ad")}><Input ref={titleRef} value={form.title} onChangeText={(title) => set({ title })} maxLength={60} placeholder={t("Örn. YKS sınavı")} accessibilityLabel={t("Ad")} /></Field>
      <Field icon="calendar-outline" label={t("Tarih")}>
        <PickerButton icon="calendar-month-outline" label={t("Tarih")} empty={!d} open={panel === "date"} text={d ? `${d.getDate()} ${t(MONTHS_LONG[d.getMonth()])} ${d.getFullYear()}, ${t(WEEKDAYS_LONG[d.getDay()])}` : t("Tarih seç")} onPress={() => setPanel(panel === "date" ? null : "date")} />
        {panel === "date" ? <DatePanel value={form.date} onPick={(date) => { set({ date }); setPanel(null); }} /> : null}
      </Field>
      <Field icon="clock-outline" label={`${t("Saat")} ${t("(isteğe bağlı)")}`}>
        <PickerButton icon="clock-outline" label={t("Saat")} empty={!form.time} open={panel === "time"} text={form.time || t("Saat ekle")} onPress={() => setPanel(panel === "time" ? null : "time")} onClear={() => set({ time: "" })} clearLabel={t("Saati kaldır")} />
        {panel === "time" ? <TimePanel value={form.time} onPick={(time, close) => { set({ time }); if (close) setPanel(null); }} /> : null}
      </Field>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border }}>
        <View style={{ flex: 1, gap: 2 }}><T w="medium">{t("Her yıl tekrarla")}</T><T s={12.5} c="text2">{t("Doğum günü, yıl dönümü gibi: tarih geçince bir sonraki yıla sayar.")}</T></View>
        <Switch value={form.repeatYearly} onValueChange={(repeatYearly) => set({ repeatYearly })} trackColor={{ true: colors.primary }} accessibilityLabel={t("Her yıl tekrarla")} />
      </View>
      <View style={{ gap: 8, padding: 14, borderRadius: 16, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}><T w="medium">{t("Bildirim gönder")}</T><T s={12.5} c="text2">{form.time ? t("Etkinlikten 12 saat önce hatırlatır.") : t("Etkinlik günü 00:00'da hatırlatır.")}</T></View>
          <Switch value={form.reminderEnabled} onValueChange={(reminderEnabled) => set({ reminderEnabled })} trackColor={{ true: colors.primary }} accessibilityLabel={t("Bildirim gönder")} />
        </View>
        {form.reminderEnabled && allMuted ? <T s={12.5} c="text3">{t("Tüm geri sayım hatırlatmaları kapalı; Diğer → Bildirimler'den açabilirsin.")}</T> : null}
      </View>
      <Field icon="emoticon-happy-outline" label={t("Simge")}><EmojiPicker options={EMOJIS} value={form.emoji} color={form.color} onChange={(emoji) => set({ emoji })} /></Field>
      <Field icon="palette-outline" label={t("Renk")}><ColorPicker value={form.color} onChange={(color) => set({ color })} /></Field>
      <Field icon="notebook-outline" label={t("Not")}><Input multiline value={form.note} onChangeText={(note) => set({ note })} maxLength={500} placeholder={t("Hazırlık listesi, adres, hatırlatma…")} accessibilityLabel={t("Not")} /></Field>
    </Sheet>
  );
};

export default CountdownForm;

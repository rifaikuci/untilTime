import React, { useEffect, useState } from "react";
import { Pressable, Switch, View } from "react-native";
import { Btn, Icon, IconBtn, T, alpha } from "../../components/ui";
import { Sheet } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { DEFAULT_TABS, MAX_TABS, PAGES, PAGE_KEYS, navTabs } from "../../util/navTabs";
import { toast } from "../../util/toast";
import { t } from "../../util/i18n";

// Alt menüyü düzenleme: en fazla 4 sayfa seçilir ve sıralanır; "Diğer" her zaman en sağda kalır.
// Seçili olanlar üstte, menüdeki sırasıyla; seçilmeyenler altta.
const TabsEditor = ({ visible, onClose }) => {
  const { colors } = useTheme();
  const [draft, setDraft] = useState(navTabs.get());

  useEffect(() => { if (visible) setDraft(navTabs.get()); }, [visible]);

  const full = draft.length >= MAX_TABS;
  const rest = PAGE_KEYS.filter((k) => !draft.includes(k));
  const toggle = (k) => setDraft((d) => (d.includes(k) ? (d.length > 1 ? d.filter((x) => x !== k) : d) : d.length < MAX_TABS ? [...d, k] : d));
  const move = (i, dir) => setDraft((d) => {
    const next = [...d];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    return next;
  });
  const save = () => { navTabs.set(draft); onClose(); toast(t("Alt menü güncellendi.")); };

  // Bileşen değil fonksiyon: her çizimde yeniden kurulmasın (anahtar animasyonu bozulmasın).
  const row = (k, i) => {
    const on = i != null;
    const label = t(PAGES[k].title);
    return (
      <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, opacity: on || !full ? 1 : 0.45 }}>
        <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: on ? alpha(colors.primary, 0.14) : colors.surface2 }}>
          <Icon name={PAGES[k].icon} size={21} color={on ? colors.primary : colors.text2} />
        </View>
        <T w="medium" s={15.5} style={{ flex: 1 }} numberOfLines={1}>{label}</T>
        {on ? (
          <View style={{ flexDirection: "row", gap: 4 }}>
            <IconBtn icon="chevron-up" size={36} label={t("{title}: yukarı taşı", { title: label })} onPress={i > 0 ? () => move(i, -1) : undefined} />
            <IconBtn icon="chevron-down" size={36} label={t("{title}: aşağı taşı", { title: label })} onPress={i < draft.length - 1 ? () => move(i, 1) : undefined} />
          </View>
        ) : null}
        <Switch value={on} onValueChange={() => toggle(k)} disabled={(!on && full) || (on && draft.length === 1)}
          trackColor={{ true: colors.primary, false: colors.surface2 }} accessibilityLabel={t("{title}: alt menüde göster", { title: label })} />
      </View>
    );
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t("Alt menüyü düzenle")}
      footer={<><Btn kind="soft" label={t("Varsayılan")} onPress={() => setDraft(DEFAULT_TABS)} /><Btn label={t("Kaydet")} onPress={save} style={{ flex: 1 }} /></>}>
      <T s={14} c="text2" style={{ lineHeight: 20 }}>
        {t("Alt menüde en fazla {n} sayfa durur; {more} her zaman en sağdadır. Seçmediğin sayfalar {more} sekmesinde listelenir.", { n: MAX_TABS, more: t("Diğer") })}
      </T>

      <View>
        <T w="semibold" s={13} c="text2" style={{ marginBottom: 4 }}>{t("Alt menüde ({n}/{max})", { n: draft.length, max: MAX_TABS })}</T>
        {draft.map((k, i) => row(k, i))}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, opacity: 0.6 }}>
          <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2 }}><Icon name="dots-horizontal" size={21} color={colors.text2} /></View>
          <T w="medium" s={15.5} style={{ flex: 1 }}>{t("Diğer")}</T>
          <Icon name="lock-outline" size={18} color={colors.text3} />
        </View>
      </View>

      {rest.length ? (
        <View>
          <T w="semibold" s={13} c="text2" style={{ marginBottom: 4 }}>{t("Diğer sekmesinde")}</T>
          {rest.map((k) => row(k))}
          {full ? <T s={13} c="text3" style={{ marginTop: 6 }}>{t("Eklemek için önce alt menüden bir sayfayı çıkar.")}</T> : null}
        </View>
      ) : null}
    </Sheet>
  );
};

export default TabsEditor;

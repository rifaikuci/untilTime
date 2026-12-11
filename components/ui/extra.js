import React, { useSyncExternalStore } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, IconBtn, T } from "./index";
import { FONT, alpha, useTheme } from "../../constants/ThemeContext";
import { TIERS, bestOf, topTier } from "../../util/badges";
import { toastStore } from "../../util/toast";
import { t } from "../../util/i18n";

export const badgeIcon = (src) => topTier(src)?.[2] || "";

// Seri rozetleri (web assets/js/badges.js).
export const Badges = ({ src, title = true }) => {
  const { colors } = useTheme();
  const current = Number(src?.streakDays) || 0;
  const best = bestOf(src);
  const next = TIERS.find(([d]) => best < d);
  return (
    <>
      {title ? <T w="semibold" s={13} c="text2" style={{ marginTop: 18, marginBottom: 10 }}>{t("Seri rozetleri")}</T> : null}
      <View style={{ flexDirection: "row", gap: 8 }}>
        {TIERS.map(([days, name, icon]) => {
          const ok = best >= days;
          return (
            <View key={days} accessible accessibilityLabel={`${t(name)}, ${t("{n} gün", { n: days })}, ${t(ok ? "kazanıldı" : "kilitli")}`}
              style={{ flex: 1, alignItems: "center", paddingVertical: 11, paddingHorizontal: 2, borderRadius: 10, borderWidth: 1, borderColor: colors.border, borderStyle: ok ? "solid" : "dashed", backgroundColor: ok ? colors.surface2 : "transparent" }}>
              <T s={25} style={{ opacity: ok ? 1 : 0.35 }}>{icon}</T>
              <T w="semibold" s={11.5} c={ok ? "text" : "text3"} numberOfLines={1} adjustsFontSizeToFit>{t(name)}</T>
              <T s={11} c={ok ? "text2" : "text3"}>{t("{n} gün", { n: days })}</T>
            </View>
          );
        })}
      </View>
      <View style={{ marginTop: 12, gap: 8 }}>
        <T s={13} c="text2">{next ? t("Sonraki: {badge}, {left}", { badge: `${next[2]} ${t(next[1])}`, left: t("{n} gün kaldı", { n: next[0] - current }) }) : t("Tüm rozetleri topladın! 💎")}</T>
        {next ? <View style={{ height: 6, borderRadius: 6, backgroundColor: colors.ringTrack, overflow: "hidden" }}><View style={{ height: 6, borderRadius: 6, width: `${Math.round(Math.min(1, current / next[0]) * 100)}%`, backgroundColor: colors.flame }} /></View> : null}
      </View>
    </>
  );
};

// full: satırın tamamını kaplar; glow: kenarlık ve alt yazı color rengine boyanır (ör. canlı rekor).
export const Stat = ({ icon, color, value, label, sub, full, glow }) => {
  const { colors } = useTheme();
  return (
    <View style={{ width: full ? "100%" : "47%", flexGrow: 1, padding: 15, borderRadius: 16, backgroundColor: colors.surface2, borderWidth: 1, borderColor: glow ? color : colors.border }}>
      <Icon name={icon} size={19} color={color} />
      <T w="displayMedium" s={24} style={{ marginTop: 6 }} numberOfLines={1} adjustsFontSizeToFit>{value}</T>
      <T w="medium" s={12.5} c="text2">{label}</T>
      {sub ? <T s={12} c={glow ? undefined : "text3"} color={glow ? color : undefined} w={glow ? "semibold" : undefined}>{sub}</T> : null}
    </View>
  );
};

export const Tag = ({ icon, label, bg, color }) => {
  const { colors } = useTheme();
  const c = color || colors.text2;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7, backgroundColor: bg || colors.surface2 }}>
      {icon ? <Icon name={icon} size={12} color={c} /> : null}{label ? <T w="medium" s={11.5} color={c}>{label}</T> : null}
    </View>
  );
};

export const Segmented = ({ items, value, onChange }) => {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", padding: 4, gap: 4, borderRadius: 14, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border }}>
      {items.map(([key, label]) => {
        const on = key === value;
        return (
          <Pressable key={key} onPress={() => onChange(key)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flex: 1, alignItems: "center", paddingVertical: 8, paddingHorizontal: 8, borderRadius: 10, backgroundColor: on ? colors.surface : "transparent" }}>
            <T w="medium" s={13.5} c={on ? "text" : "text2"} numberOfLines={1}>{label}</T>
          </Pressable>
        );
      })}
    </View>
  );
};

export const Input = ({ style, ...props }) => {
  const { colors } = useTheme();
  return <TextInput placeholderTextColor={colors.text3} {...props} style={[{ fontFamily: FONT.regular, fontSize: 15.5, color: colors.text, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, minHeight: 48 }, props.multiline ? { paddingTop: 12, paddingBottom: 12, minHeight: 92, textAlignVertical: "top" } : null, style]} />;
};

export const Field = ({ icon, label, right, children }) => {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
        <Icon name={icon} size={16} color={colors.text2} /><T w="medium" s={14} style={{ flex: 1 }}>{label}</T>{right ? <T w="medium" s={13} color={colors.primary}>{right}</T> : null}
      </View>
      {children}
    </View>
  );
};

// Alttan açılan pencere.
export const Sheet = ({ visible, onClose, title, children, footer, height = "90%" }) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(20,10,20,0.45)" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel={t("Kapat")} />
        <View style={{ maxHeight: height, flexShrink: 1, backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: insets.bottom + 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", padding: 20, paddingBottom: 8, gap: 12 }}>
            <T w="displaySemibold" s={21} style={{ flex: 1 }} numberOfLines={1}>{title}</T>
            <IconBtn icon="close" label={t("Kapat")} onPress={onClose} />
          </View>
          <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 20 }}>{children}</ScrollView>
          {footer ? <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 10 }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
      <ToastHost />
    </Modal>
  );
};

export const MenuItem = ({ icon, label, onPress, danger }) => {
  const { colors } = useTheme();
  const c = danger ? colors.danger : colors.text;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 14, backgroundColor: pressed ? colors.surface2 : "transparent" })}>
      <Icon name={icon} size={21} color={danger ? c : colors.text2} /><T w="medium" s={15.5} color={c}>{label}</T>
    </Pressable>
  );
};

export const Empty = ({ art, title, text, children }) => {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: "center", gap: 8, padding: 32, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
      <T s={46}>{art}</T><T w="displayMedium" s={19} style={{ textAlign: "center" }}>{title}</T>{text ? <T c="text2" style={{ textAlign: "center", lineHeight: 20, marginBottom: 8 }}>{text}</T> : null}
      {children}
    </View>
  );
};

export const ToastHost = () => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const item = useSyncExternalStore(toastStore.subscribe, toastStore.get);
  if (!item) return null;
  const [icon, color] = { err: ["alert-circle", colors.danger], info: ["information", colors.long] }[item.type] || ["check-circle", colors.success];
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 16, right: 16, top: insets.top + 8, alignItems: "center", zIndex: 200, elevation: 200 }}>
      <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, shadowColor: "#000", shadowOpacity: isDark ? 0.5 : 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}>
        <Icon name={icon} size={20} color={color} /><T w="medium" s={14} style={{ flexShrink: 1 }}>{item.message}</T>
      </View>
    </View>
  );
};

export { alpha };

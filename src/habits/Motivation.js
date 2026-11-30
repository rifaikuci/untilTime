import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Icon, T } from "../../components/ui";
import { alpha } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { post } from "../../util/api";
import { isoDay } from "../../util/format";
import { getOwner } from "../../util/session";
import { t } from "../../util/i18n";

const ART = { streak_broken: "🫣", idle: "👀", long_idle: "👋", near_record: "🏆", pending: "⏰", all_done: "🎉" };
const hideKey = () => `@untiltime/mv_hidden_${getOwner()}`;

// Esprili motivasyon kartı: cümleyi sunucu seçer. Kapatılan kart o gün o durum için bir daha görünmez. Çevrimdışıyken sessiz.
const Motivation = ({ stamp }) => {
  const { colors, isDark } = useTheme();
  const [card, setCard] = useState(null);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    const now = new Date();
    try {
      const res = await post("getMotivation", { date: isoDay(now), hour: now.getHours() });
      const hidden = JSON.parse((await AsyncStorage.getItem(hideKey())) || "null");
      if (mine !== seq.current) return;
      const m = res.success ? res.data : null;
      setCard(m?.text && !(hidden?.date === isoDay(now) && hidden.trigger === m.trigger) ? m : null);
    } catch (error) { if (mine === seq.current && !error.offline) setCard(null); }
  }, []);
  // İşaretlemeden sonra durum değişebilir: kısa bir beklemeyle yeniden sorulur.
  useEffect(() => { const id = setTimeout(load, 700); return () => clearTimeout(id); }, [load, stamp]);

  if (!card) return null;
  const c = { record: colors.warning, celebrate: colors.success }[card.mood] || colors.primary;
  const close = () => {
    seq.current += 1;
    AsyncStorage.setItem(hideKey(), JSON.stringify({ date: isoDay(new Date()), trigger: card.trigger })).catch(() => {});
    setCard(null);
  };
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: alpha(c, 0.3), backgroundColor: alpha(c, isDark ? 0.14 : 0.09) }}>
      <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: alpha(c, 0.16) }}><T s={21}>{ART[card.trigger] || "✨"}</T></View>
      <T s={14.5} style={{ flex: 1, lineHeight: 21 }}>{card.text}</T>
      <Pressable onPress={close} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Kapat")} style={{ width: 30, height: 30, alignItems: "center", justifyContent: "center" }}><Icon name="close" size={18} color={colors.text3} /></Pressable>
    </View>
  );
};

export default Motivation;

import React, { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { Btn, T } from "./index";
import { useTheme } from "../../constants/ThemeContext";
import { closeCelebration, useCelebration } from "../../util/badges";
import { t } from "../../util/i18n";

// Yeni rozet kutlaması. Tam ekran odak modunun altında kalır, çıkınca görünür.
const BadgeHost = () => {
  const { colors } = useTheme();
  const item = useCelebration();
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!item) return;
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 6, useNativeDriver: true }).start();
  }, [item, pop]);
  if (!item) return null;
  const [days, name, icon] = item.tier;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 90, elevation: 90, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "rgba(20,10,20,0.5)" }]} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} onPress={closeCelebration} accessibilityLabel={t("Kapat")} />
      <Animated.View style={{ width: "100%", maxWidth: 340, alignItems: "center", gap: 8, padding: 26, borderRadius: 28, backgroundColor: colors.surface, opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}>
        <T s={68}>{icon}</T>
        <T w="semibold" s={13} color={colors.primary}>{t("Yeni rozet")}</T>
        <T w="displaySemibold" s={24}>{t(name)}</T>
        <T c="text2" style={{ textAlign: "center", lineHeight: 21, marginBottom: 10 }}>{t("{subject} için {streak}. Zinciri kırma! 🔥", { subject: item.subject, streak: t("{n} gün seri", { n: days }) })}</T>
        <Btn label={t("Harika")} onPress={closeCelebration} style={{ alignSelf: "stretch" }} />
      </Animated.View>
    </View>
  );
};

export default BadgeHost;

import React from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import { FONT, alpha, useTheme } from "../../constants/ThemeContext";
import { usePageBack } from "./PageBack";
import { t } from "../../util/i18n";

// Web'deki yazı tipleri; w: FONT anahtarı, s: boyut, c: renk anahtarı.
export const T = ({ w = "regular", s = 14, c = "text", color, style, ...rest }) => {
  const { colors } = useTheme();
  return <Text {...rest} style={[{ fontFamily: FONT[w], fontSize: s, color: color || colors[c], textAlign: "auto" }, style]} />;
};

// Web'deki include/logo-mark.php ile aynı çizim; seçilen uygulama rengini alır.
export const LogoMark = ({ size = 34 }) => {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 512 512">
      <Defs><LinearGradient id="utLogo" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={colors.primaryLight} /><Stop offset="1" stopColor={colors.primaryDark} /></LinearGradient></Defs>
      <Rect width="512" height="512" rx="112" fill="url(#utLogo)" />
      <Circle cx="256" cy="256" r="164" fill="none" stroke="#fff" strokeOpacity={0.28} strokeWidth="34" />
      <Circle cx="256" cy="256" r="164" fill="none" stroke="#fff" strokeWidth="34" strokeLinecap="round" strokeDasharray="772.8 1030.4" transform="rotate(-90 256 256)" />
      <Rect x="190" y="150" width="132" height="22" rx="11" fill="#fff" />
      <Rect x="190" y="340" width="132" height="22" rx="11" fill="#fff" />
      <Path d="M206 172h100c0 34-18 58-38 84 20 26 38 50 38 84H206c0-34 18-58 38-84-20-26-38-50-38-84z" fill="#fff" />
      <Path d="M230 190h52c-4 16-14 28-26 40-12-12-22-24-26-40z" fill={colors.primaryDark} opacity={0.55} />
      <Path d="M256 290c14 12 26 24 30 34h-60c4-10 16-22 30-34z" fill={colors.primaryDark} />
    </Svg>
  );
};

// Ana sayfaların başlığı. Sayfa alt menüde değilse (geri oklu sayfa olarak açıldıysa) geri oku da gösterir.
export const TopBar = ({ right }) => {
  const { colors } = useTheme();
  const back = usePageBack(null);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: back ? 16 : 20, paddingVertical: 10, gap: 10 }}>
      {back ? <IconBtn icon="arrow-left" label={t("Geri")} onPress={back} /> : null}
      <LogoMark size={34} />
      <T w="displayMedium" s={21} style={{ flex: 1 }}>until<T w="displaySemibold" s={21} color={colors.primary}>Time</T></T>
      {right}
    </View>
  );
};

export const IconBtn = ({ icon, label, onPress, size = 40 }) => {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !onPress }} hitSlop={6}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? colors.surface3 : colors.surface, borderWidth: 1, borderColor: colors.border, opacity: onPress ? 1 : 0.35 })}>
      <Icon name={icon} size={20} color={colors.text2} />
    </Pressable>
  );
};

export const Card = ({ title, icon, right, children, style }) => {
  const { colors, isDark } = useTheme();
  return (
    <View style={[{ backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: 18, shadowColor: "#501E14", shadowOpacity: isDark ? 0 : 0.06, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: isDark ? 0 : 2 }, style]}>
      {title ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 9, marginBottom: 14 }}>
          <Icon name={icon} size={19} color={colors.primary} />
          <T w="displayMedium" s={17} style={{ flex: 1 }}>{title}</T>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
};

export const Chip = ({ active, color, disabled, onPress, children, small }) => {
  const { colors } = useTheme();
  const c = color || colors.primary;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ selected: !!active, disabled: !!disabled }}
      style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: small ? 11 : 14, paddingVertical: small ? 6 : 9, borderRadius: 999, borderWidth: 1, backgroundColor: active ? c : colors.surface, borderColor: active ? c : colors.border, opacity: disabled && !active ? 0.45 : 1 }}>
      {typeof children === "string" ? <T w="medium" s={small ? 12.5 : 13.5} color={active ? "#fff" : colors.text2}>{children}</T> : children}
    </Pressable>
  );
};

export const Btn = ({ label, onPress, kind = "primary", disabled, style }) => {
  const { colors } = useTheme();
  const primary = kind === "primary";
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={({ pressed }) => [{ minHeight: 48, paddingHorizontal: 18, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: primary ? colors.primary : colors.surface2, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, style]}>
      <T w="semibold" s={15} color={primary ? "#fff" : colors.text}>{label}</T>
    </Pressable>
  );
};

export { Icon, alpha };

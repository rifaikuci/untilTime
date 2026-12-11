import React, { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { Icon } from "./index";
import { FONT, useTheme } from "../../constants/ThemeContext";
import { t } from "../../util/i18n";

// Simgeli giriş alanı (giriş ekranı, profil). secure: şifre alanı, göster/gizle düğmesiyle.
const AuthInput = ({ icon, secure, inputRef, ...props }) => {
  const { colors } = useTheme();
  const [show, setShow] = useState(false);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 9, minHeight: 50, paddingHorizontal: 13, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2 }}>
      {icon ? <Icon name={icon} size={19} color={colors.text3} /> : null}
      <TextInput
        ref={inputRef}
        placeholderTextColor={colors.text3}
        secureTextEntry={!!secure && !show}
        autoCorrect={false}
        {...props}
        style={{ flex: 1, fontFamily: FONT.regular, fontSize: 15.5, color: colors.text, paddingVertical: 12, textAlign: "auto" }}
      />
      {secure ? (
        <Pressable onPress={() => setShow((v) => !v)} hitSlop={10} accessibilityRole="button" accessibilityLabel={show ? t("Şifreyi gizle") : t("Şifreyi göster")}>
          <Icon name={show ? "eye-off-outline" : "eye-outline"} size={20} color={colors.text2} />
        </Pressable>
      ) : null}
    </View>
  );
};

export default AuthInput;

import React from "react";
import { Pressable, View } from "react-native";
import { Icon, IconBtn, T } from "./index";
import { useTheme } from "../../constants/ThemeContext";
import { t } from "../../util/i18n";

// Alt sayfaların başlığı: geri düğmesi, başlık, isteğe bağlı "ekle" düğmesi.
const PageHead = ({ title, onBack, onAdd, addLabel }) => {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8 }}>
      <IconBtn icon="arrow-left" label={t("Geri")} onPress={onBack} />
      <T w="displayMedium" s={19} style={{ flex: 1 }} numberOfLines={1}>{title}</T>
      {onAdd ? <Pressable onPress={onAdd} accessibilityRole="button" accessibilityLabel={addLabel} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 15, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 })}><Icon name="plus" size={24} color="#fff" /></Pressable> : null}
    </View>
  );
};

export default PageHead;

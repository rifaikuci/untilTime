import React from "react";
import { SafeAreaView, Text, TouchableOpacity, View } from "react-native";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES, SHADOWS } from "../../constants/theme";
import AuthHeader from "./AuthHeader";

const AuthEntry = ({ navigation }) => {
  const { colors } = useTheme();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1, paddingHorizontal: SIZES.baseContainerHorizontalMargin, paddingTop: 12 }}>
        <AuthHeader title="Hesap" navigation={navigation} />

        <View style={{ flex: 1, justifyContent: "center" }}>
        <Text style={{ color: colors.text, fontSize: 30, fontWeight: "800", marginBottom: 8 }}>Hesabınla devam et</Text>
        <Text style={{ color: colors.textSecondary, fontSize: SIZES.fontMd, marginBottom: 28 }}>
          Misafir olarak devam edebilirsin. Giriş yapınca bilgiler cihazda saklanır, her seferinde tekrar giriş gerekmez.
        </Text>

        <TouchableOpacity
          onPress={() => navigation.navigate("AuthLogin")}
          style={{
            backgroundColor: colors.primary,
            paddingVertical: 14,
            borderRadius: SIZES.radiusMd,
            alignItems: "center",
            marginBottom: 10,
            ...SHADOWS.small,
          }}
          activeOpacity={0.8}
        >
          <Text style={{ color: colors.textInverse, fontWeight: "700", fontSize: SIZES.fontMd }}>Giriş Yap</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => navigation.navigate("AuthRegister")}
          style={{
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            paddingVertical: 14,
            borderRadius: SIZES.radiusMd,
            alignItems: "center",
          }}
          activeOpacity={0.8}
        >
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: SIZES.fontMd }}>Kayıt Ol</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate("AuthForgotPassword")} style={{ marginTop: 18, alignItems: "center" }}>
          <Text style={{ color: colors.primary, fontWeight: "600" }}>Şifremi Unuttum</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 10, alignItems: "center" }}>
          <Text style={{ color: colors.textSecondary }}>Şimdilik misafir olarak devam et</Text>
        </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

export default AuthEntry;


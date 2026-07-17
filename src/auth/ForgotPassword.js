import React, { useState } from "react";
import { Alert, SafeAreaView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES, SHADOWS } from "../../constants/theme";
import { useAuth } from "../../constants/AuthContext";
import { formatPhoneInputLockedZero, isValidEmail, isValidTRPhone } from "../../util/validation";
import AuthHeader from "./AuthHeader";

const IDENTIFIER_MODE = {
  PHONE: "phone",
  EMAIL: "email",
};

const ForgotPassword = ({ navigation }) => {
  const { colors } = useTheme();
  const { requestPasswordReset, isBusy } = useAuth();
  const [identifierMode, setIdentifierMode] = useState(IDENTIFIER_MODE.PHONE);
  const [phoneIdentifier, setPhoneIdentifier] = useState("0");
  const [emailIdentifier, setEmailIdentifier] = useState("");

  const identifier = identifierMode === IDENTIFIER_MODE.PHONE ? phoneIdentifier : emailIdentifier;

  const handleChange = (value) => {
    if (identifierMode === IDENTIFIER_MODE.EMAIL) {
      setEmailIdentifier(value.trim());
      return;
    }

    setPhoneIdentifier(formatPhoneInputLockedZero(value));
  };

  const handleSubmit = async () => {
    const normalized = identifier.trim();

    if (!normalized) {
      Alert.alert("Hata", "E-posta veya telefon giriniz.");
      return;
    }

    if (identifierMode === IDENTIFIER_MODE.EMAIL && !isValidEmail(normalized)) {
      Alert.alert("Hata", "Geçerli bir e-posta adresi giriniz.");
      return;
    }

    if (identifierMode === IDENTIFIER_MODE.PHONE && !isValidTRPhone(normalized)) {
      Alert.alert("Hata", "Telefon numarası 0XXXXXXXXXX formatında olmalıdır.");
      return;
    }

    const result = await requestPasswordReset({ identifier: normalized });
    if (!result?.success) {
      Alert.alert("Hata", result?.message || "İşlem başarısız.");
      return;
    }

    Alert.alert("Bilgi", result?.message || "Sıfırlama adımları gönderildi.", [
      { text: "Tamam", onPress: () => navigation.goBack() },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1, paddingHorizontal: SIZES.baseContainerHorizontalMargin, paddingTop: 12 }}>
        <AuthHeader title="Şifre Sıfırlama" navigation={navigation} />

        <View style={{ flex: 1, paddingTop: 8 }}>
        <Text style={{ color: colors.text, fontSize: 27, fontWeight: "800", marginBottom: 8 }}>Şifremi Unuttum</Text>
        <Text style={{ color: colors.textSecondary, marginBottom: 16 }}>
          Giriş tipini seçin ve bilgiyi girin.
        </Text>

        <View style={{ flexDirection: "row", marginBottom: 14 }}>
          <TouchableOpacity
            onPress={() => setIdentifierMode(IDENTIFIER_MODE.PHONE)}
            style={{
              flex: 1,
              marginRight: 6,
              borderRadius: SIZES.radiusMd,
              paddingVertical: 10,
              alignItems: "center",
              backgroundColor: identifierMode === IDENTIFIER_MODE.PHONE ? colors.primary : colors.chipBg,
            }}
            activeOpacity={0.8}
          >
            <Text style={{ color: identifierMode === IDENTIFIER_MODE.PHONE ? colors.textInverse : colors.text, fontWeight: "700" }}>Telefon</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setIdentifierMode(IDENTIFIER_MODE.EMAIL)}
            style={{
              flex: 1,
              marginLeft: 6,
              borderRadius: SIZES.radiusMd,
              paddingVertical: 10,
              alignItems: "center",
              backgroundColor: identifierMode === IDENTIFIER_MODE.EMAIL ? colors.primary : colors.chipBg,
            }}
            activeOpacity={0.8}
          >
            <Text style={{ color: identifierMode === IDENTIFIER_MODE.EMAIL ? colors.textInverse : colors.text, fontWeight: "700" }}>E-posta</Text>
          </TouchableOpacity>
        </View>

        <TextInput
          value={identifier}
          onChangeText={handleChange}
          onBlur={() => {
            if (identifierMode === IDENTIFIER_MODE.EMAIL) {
              setEmailIdentifier((prev) => prev.trim());
            } else {
              setPhoneIdentifier((prev) => prev.trim());
            }
          }}
          placeholder={identifierMode === IDENTIFIER_MODE.PHONE ? "0 5XX XXX XXXX" : "E-posta"}
          placeholderTextColor={colors.textTertiary}
          autoCapitalize="none"
          keyboardType={identifierMode === IDENTIFIER_MODE.PHONE ? "phone-pad" : "email-address"}
          style={{
            backgroundColor: colors.inputBackground,
            borderWidth: 1,
            borderColor: colors.inputBorder,
            color: colors.text,
            borderRadius: SIZES.radiusMd,
            paddingHorizontal: 14,
            paddingVertical: 12,
            marginBottom: 16,
          }}
        />

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={isBusy}
          style={{
            backgroundColor: colors.primary,
            paddingVertical: 14,
            borderRadius: SIZES.radiusMd,
            alignItems: "center",
            ...SHADOWS.small,
          }}
          activeOpacity={0.8}
        >
          <Text style={{ color: colors.textInverse, fontWeight: "700" }}>{isBusy ? "Bekleyin..." : "Sıfırlama Talebi Gönder"}</Text>
        </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

export default ForgotPassword;


import React, { useMemo, useState } from "react";
import { Alert, SafeAreaView, Text, TextInput, TouchableOpacity, View } from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES, SHADOWS } from "../../constants/theme";
import { useAuth } from "../../constants/AuthContext";
import { formatPhoneInputLockedZero, isValidEmail, isValidTRPhone } from "../../util/validation";
import AuthHeader from "./AuthHeader";
import GoogleAuthButton from "./GoogleAuthButton";

const IDENTIFIER_MODE = {
  PHONE: "phone",
  EMAIL: "email",
};

const Login = ({ navigation }) => {
  const { colors } = useTheme();
  const { login, isBusy } = useAuth();

  const [identifierMode, setIdentifierMode] = useState(IDENTIFIER_MODE.PHONE);
  const [phoneIdentifier, setPhoneIdentifier] = useState("0");
  const [emailIdentifier, setEmailIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const identifier = identifierMode === IDENTIFIER_MODE.PHONE ? phoneIdentifier : emailIdentifier;

  const canSubmit = useMemo(() => !!identifier.trim() && !!password, [identifier, password]);

  const onIdentifierChange = (value) => {
    if (identifierMode === IDENTIFIER_MODE.EMAIL) {
      setEmailIdentifier(value.trim());
      return;
    }

    setPhoneIdentifier(formatPhoneInputLockedZero(value));
  };

  const handleSubmit = async () => {
    const normalized = identifier.trim();

    if (identifierMode === IDENTIFIER_MODE.EMAIL && !isValidEmail(normalized)) {
      Alert.alert("Hata", "Geçerli bir e-posta adresi giriniz.");
      return;
    }

    if (identifierMode === IDENTIFIER_MODE.PHONE && !isValidTRPhone(normalized)) {
      Alert.alert("Hata", "Telefon numarası 0XXXXXXXXXX formatında olmalıdır.");
      return;
    }

    const result = await login({ identifier: normalized, password });
    if (!result?.success) {
      Alert.alert("Giriş Başarısız", result?.message || "Bilgilerinizi kontrol edin.");
      return;
    }

    Alert.alert("Başarılı", "Giriş yapıldı.", [{
      text: "Tamam",
      onPress: () => navigation.reset({
        index: 0,
        routes: [{ name: "Root" }],
      }),
    }]);
  };

  const handleGoogleSuccess = (result) => {
    const message = result?.data?.user?.needsPhone
      ? "Google ile bağlandı. Telefon numaranı istediğin zaman profilinden tamamlayabilirsin."
      : "Google ile giriş yapıldı.";

    Alert.alert("Başarılı", message, [{
      text: "Tamam",
      onPress: () => navigation.reset({
        index: 0,
        routes: [{ name: "Root" }],
      }),
    }]);
  };

  const handleGoogleError = (message) => {
    Alert.alert("Google ile Giriş Başarısız", message);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1, paddingHorizontal: SIZES.baseContainerHorizontalMargin, paddingTop: 12 }}>
        <AuthHeader title="Giriş Yap" navigation={navigation} />

        <View style={{ flex: 1, paddingTop: 8 }}>
        <Text style={{ color: colors.text, fontSize: 28, fontWeight: "800", marginBottom: 8 }}>Giriş Yap</Text>
        <Text style={{ color: colors.textSecondary, marginBottom: 12 }}>Giriş tipini seçin.</Text>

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
          onChangeText={onIdentifierChange}
          onBlur={() => {
            if (identifierMode === IDENTIFIER_MODE.EMAIL) {
              setEmailIdentifier((prev) => prev.trim());
            } else {
              setPhoneIdentifier((prev) => prev.trim());
            }
          }}
          placeholder={identifierMode === IDENTIFIER_MODE.PHONE ? "0 5XX XXX XXXX" : "E-posta"}
          placeholderTextColor={colors.textTertiary}
          keyboardType={identifierMode === IDENTIFIER_MODE.PHONE ? "phone-pad" : "email-address"}
          autoCapitalize="none"
          style={{
            backgroundColor: colors.inputBackground,
            borderWidth: 1,
            borderColor: colors.inputBorder,
            color: colors.text,
            borderRadius: SIZES.radiusMd,
            paddingHorizontal: 14,
            paddingVertical: 12,
            marginBottom: 12,
          }}
        />

        <View style={{ position: "relative", marginBottom: 18 }}>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Şifre"
            placeholderTextColor={colors.textTertiary}
            secureTextEntry={!isPasswordVisible}
            style={{
              backgroundColor: colors.inputBackground,
              borderWidth: 1,
              borderColor: colors.inputBorder,
              color: colors.text,
              borderRadius: SIZES.radiusMd,
              paddingHorizontal: 14,
              paddingVertical: 12,
              paddingRight: 46,
            }}
          />
          <TouchableOpacity
            onPress={() => setIsPasswordVisible((prev) => !prev)}
            style={{ position: "absolute", right: 12, top: 12 }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Icon name={isPasswordVisible ? "eye-off" : "eye"} size={20} color={colors.icon} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={!canSubmit || isBusy}
          style={{
            backgroundColor: canSubmit ? colors.primary : colors.border,
            paddingVertical: 14,
            borderRadius: SIZES.radiusMd,
            alignItems: "center",
            ...SHADOWS.small,
          }}
          activeOpacity={0.8}
        >
          <Text style={{ color: colors.textInverse, fontWeight: "700" }}>{isBusy ? "Bekleyin..." : "Giriş Yap"}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate("AuthForgotPassword")} style={{ marginTop: 16, alignItems: "center" }}>
          <Text style={{ color: colors.primary, fontWeight: "600" }}>Şifremi unuttum</Text>
        </TouchableOpacity>

        <View style={{ flexDirection: "row", alignItems: "center", marginVertical: 20 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
          <Text style={{ color: colors.textTertiary, marginHorizontal: 10, fontSize: SIZES.fontSm }}>veya</Text>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
        </View>

        <GoogleAuthButton onSuccess={handleGoogleSuccess} onError={handleGoogleError} />
        </View>
      </View>
    </SafeAreaView>
  );
};

export default Login;


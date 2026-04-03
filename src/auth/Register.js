import React, { useMemo, useState } from "react";
import { Alert, Modal, SafeAreaView, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES, SHADOWS } from "../../constants/theme";
import { useAuth } from "../../constants/AuthContext";
import {
  formatPhoneInputLockedZero,
  isStrongPassword,
  isValidEmail,
  isValidTRPhone,
} from "../../util/validation";
import AuthHeader from "./AuthHeader";

const LEGAL_TEXT = {
  kvkk: "KVKK Aydinlatma Metni\\n\\nBu uygulama; ad, soyad, telefon ve e-posta bilgilerinizi sadece hesap olusturma, kimlik dogrulama ve uygulama ici hizmetlerin saglanmasi amaciyla isler. Verileriniz yasal yukumlulukler disinda ucuncu kisilerle paylasilmaz. Hesabinizdan cikis yaptiginizda cihazdaki oturum kaldirilir. Hesabinizi silme veya veri talepleriniz icin uygulama sahibi ile iletisime gecebilirsiniz.",
  privacy: "Gizlilik Sozlesmesi\\n\\nUygulamayi kullanarak, temel hesap bilgilerinizin uygulama hizmetlerinin sunulmasi icin saklanmasini kabul etmis olursunuz. Sifreleriniz guvenli sekilde saklanir; uygulama performansini arttirmak icin teknik loglar toplanabilir. Hizmet kalitesini etkilemeyen degisiklikler bildirimle guncellenebilir.",
};

const Register = ({ navigation }) => {
  const { colors } = useTheme();
  const { register, isBusy } = useAuth();

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
    acceptedKvkk: false,
    acceptedPrivacy: false,
  });
  const [openLegalKey, setOpenLegalKey] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isConfirmPasswordVisible, setIsConfirmPasswordVisible] = useState(false);

  const canSubmit = useMemo(() => (
    !!form.firstName.trim()
    && !!form.lastName.trim()
    && !!form.phone.trim()
    && !!form.email.trim()
    && !!form.password
    && !!form.confirmPassword
    && form.acceptedKvkk
    && form.acceptedPrivacy
  ), [form]);

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const validate = () => {
    if (!isValidTRPhone(form.phone)) return "Telefon 0XXXXXXXXXX formatında olmalı.";
    if (!isValidEmail(form.email)) return "Geçerli bir e-posta giriniz.";
    if (!isStrongPassword(form.password)) {
      return "Şifre en az 8 karakter, bir büyük, bir küçük, bir sayı ve bir özel karakter içermeli.";
    }
    if (form.password !== form.confirmPassword) return "Sifre tekrari sifre ile ayni olmali.";
    if (!form.acceptedKvkk) return "KVKK metnini kabul etmeniz gerekir.";
    if (!form.acceptedPrivacy) return "Gizlilik sozlesmesini kabul etmeniz gerekir.";
    return "";
  };

  const handleSubmit = async () => {
    const message = validate();
    if (message) {
      Alert.alert("Hata", message);
      return;
    }

    const result = await register({
      ...form,
      kvkkApprovedAt: new Date().toISOString(),
      privacyApprovedAt: new Date().toISOString(),
    });
    if (!result?.success) {
      Alert.alert("Kayıt Başarısız", result?.message || "Bilgileri kontrol ediniz.");
      return;
    }

    Alert.alert("Başarılı", "Hesabınız oluşturuldu ve giriş yapıldı.", [
      { text: "Tamam", onPress: () => navigation.goBack() },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingHorizontal: SIZES.baseContainerHorizontalMargin, paddingTop: 12 }}>
        <AuthHeader title="Kayit Ol" navigation={navigation} />
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: SIZES.baseContainerHorizontalMargin, paddingTop: 8, paddingBottom: 40 }}>
        <Text style={{ color: colors.text, fontSize: 28, fontWeight: "800", marginBottom: 6 }}>Kayıt Ol</Text>
        <Text style={{ color: colors.textSecondary, marginBottom: 18 }}>Sadece temel bilgiler yeterli.</Text>

        <TextInput
          value={form.firstName}
          onChangeText={(v) => setField("firstName", v)}
          onBlur={() => setField("firstName", form.firstName.trim())}
          placeholder="Ad"
          placeholderTextColor={colors.textTertiary}
          style={styles.input(colors)}
        />
        <TextInput
          value={form.lastName}
          onChangeText={(v) => setField("lastName", v)}
          onBlur={() => setField("lastName", form.lastName.trim())}
          placeholder="Soyad"
          placeholderTextColor={colors.textTertiary}
          style={styles.input(colors)}
        />
        <TextInput
          value={form.phone}
          onChangeText={(v) => setField("phone", formatPhoneInputLockedZero(v))}
          placeholder="0 5XX XXX XXXX"
          placeholderTextColor={colors.textTertiary}
          keyboardType="phone-pad"
          style={styles.input(colors)}
        />
        <TextInput
          value={form.email}
          onChangeText={(v) => setField("email", v.trim())}
          onBlur={() => setField("email", form.email.trim())}
          placeholder="E-posta"
          placeholderTextColor={colors.textTertiary}
          autoCapitalize="none"
          keyboardType="email-address"
          style={styles.input(colors)}
        />
        <View style={{ position: "relative" }}>
          <TextInput
            value={form.password}
            onChangeText={(v) => setField("password", v)}
            placeholder="Şifre"
            placeholderTextColor={colors.textTertiary}
            secureTextEntry={!isPasswordVisible}
            style={styles.input(colors, true)}
          />
          <TouchableOpacity
            onPress={() => setIsPasswordVisible((prev) => !prev)}
            style={{ position: "absolute", right: 12, top: 12 }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Icon name={isPasswordVisible ? "eye-off" : "eye"} size={20} color={colors.icon} />
          </TouchableOpacity>
        </View>
        <View style={{ position: "relative" }}>
          <TextInput
            value={form.confirmPassword}
            onChangeText={(v) => setField("confirmPassword", v)}
            placeholder="Sifre Tekrari"
            placeholderTextColor={colors.textTertiary}
            secureTextEntry={!isConfirmPasswordVisible}
            style={styles.input(colors, true)}
          />
          <TouchableOpacity
            onPress={() => setIsConfirmPasswordVisible((prev) => !prev)}
            style={{ position: "absolute", right: 12, top: 12 }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Icon name={isConfirmPasswordVisible ? "eye-off" : "eye"} size={20} color={colors.icon} />
          </TouchableOpacity>
        </View>

        <View style={{ backgroundColor: colors.chipBg, borderRadius: SIZES.radiusMd, padding: 12, marginBottom: 18 }}>
          <Text style={{ color: colors.textSecondary, fontSize: SIZES.fontSm }}>
            Şifre kuralı: En az 8 karakter, 1 büyük harf, 1 küçük harf, 1 sayı, 1 özel karakter.
          </Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setField("acceptedKvkk", !form.acceptedKvkk)}
          style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 10 }}
        >
          <Icon
            name={form.acceptedKvkk ? "check-square" : "square"}
            size={18}
            color={form.acceptedKvkk ? colors.primary : colors.textSecondary}
            style={{ marginTop: 2, marginRight: 8 }}
          />
          <Text style={{ color: colors.textSecondary, flex: 1, lineHeight: 20 }}>
            <Text style={{ color: colors.text }}>KVKK metnini</Text> okudum ve kabul ediyorum. {" "}
            <Text style={{ color: colors.primary }} onPress={() => setOpenLegalKey("kvkk")}>Metni Gor</Text>
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setField("acceptedPrivacy", !form.acceptedPrivacy)}
          style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 18 }}
        >
          <Icon
            name={form.acceptedPrivacy ? "check-square" : "square"}
            size={18}
            color={form.acceptedPrivacy ? colors.primary : colors.textSecondary}
            style={{ marginTop: 2, marginRight: 8 }}
          />
          <Text style={{ color: colors.textSecondary, flex: 1, lineHeight: 20 }}>
            <Text style={{ color: colors.text }}>Gizlilik sozlesmesini</Text> kabul ediyorum. {" "}
            <Text style={{ color: colors.primary }} onPress={() => setOpenLegalKey("privacy")}>Metni Gor</Text>
          </Text>
        </TouchableOpacity>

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
          <Text style={{ color: colors.textInverse, fontWeight: "700" }}>{isBusy ? "Bekleyin..." : "Kayıt Ol"}</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={!!openLegalKey} animationType="slide" transparent>
        <View style={{ flex: 1, backgroundColor: colors.modalOverlay, justifyContent: "center", padding: 16 }}>
          <View style={{ backgroundColor: colors.card, borderRadius: SIZES.radiusLg, maxHeight: "80%", padding: 16 }}>
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: SIZES.fontLg, marginBottom: 10 }}>
              {openLegalKey === "kvkk" ? "KVKK Aydinlatma Metni" : "Gizlilik Sozlesmesi"}
            </Text>
            <ScrollView style={{ marginBottom: 14 }}>
              <Text style={{ color: colors.textSecondary, lineHeight: 20 }}>
                {openLegalKey ? LEGAL_TEXT[openLegalKey] : ""}
              </Text>
            </ScrollView>
            <TouchableOpacity
              onPress={() => setOpenLegalKey("")}
              style={{ backgroundColor: colors.primary, borderRadius: SIZES.radiusMd, paddingVertical: 12, alignItems: "center" }}
            >
              <Text style={{ color: colors.textInverse, fontWeight: "700" }}>Kapat</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = {
  input: (colors, withRightIcon = false) => ({
    backgroundColor: colors.inputBackground,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    color: colors.text,
    borderRadius: SIZES.radiusMd,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    paddingRight: withRightIcon ? 46 : 14,
  }),
};

export default Register;


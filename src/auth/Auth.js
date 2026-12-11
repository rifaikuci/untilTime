import React, { useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Btn, Card, Icon, T } from "../../components/ui";
import PageHead from "../../components/ui/PageHead";
import { Segmented, alpha } from "../../components/ui/extra";
import { FONT, useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { t } from "../../util/i18n";
import { toast } from "../../util/toast";
import { isStrongPassword, isValidEmail, isValidTRPhone } from "../../util/validation";
import LegalSheet from "./LegalSheet";

// Web'deki giriş sayfasının (giris/main.php + assets/js/auth.js) karşılığı: tek ekran, Giriş / Kayıt sekmeleri.
// Telefonla kayıtlı eski hesaplar telefon numarasıyla da girebilir; arayüz e-postayı öne çıkarır.
const validIdentifier = (v) => (v.includes("@") ? isValidEmail(v) : isValidTRPhone(v.replace(/\D/g, "")));

// "{link} okudum" gibi metinlerdeki yer tutucuları dokunulabilir bağlantıya çevirir.
const withLinks = (text, links, color) => text.split(/(\{\w+\})/).map((part, i) => {
  const link = links[part.slice(1, -1)];
  if (!link) return part;
  return <T key={i} w="semibold" s={13.5} color={color} onPress={link.onPress} accessibilityRole="link" style={{ textDecorationLine: "underline" }}>{link.label}</T>;
});

const GoogleLogo = ({ size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 48 48">
    <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </Svg>
);

const Label = ({ children }) => <T w="medium" s={13.5} c="text2" style={{ marginBottom: 7 }}>{children}</T>;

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

const Check = ({ checked, onToggle, children }) => {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onToggle} accessibilityRole="checkbox" accessibilityState={{ checked }} style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
      <Icon name={checked ? "checkbox-marked" : "checkbox-blank-outline"} size={22} color={checked ? colors.primary : colors.text3} />
      <T s={13.5} c="text2" style={{ flex: 1, lineHeight: 20 }}>{children}</T>
    </Pressable>
  );
};

const ALERT_STYLE = { error: ["alert-circle-outline", "danger"], info: ["information-outline", "long"], ok: ["check-circle-outline", "success"] };

const Auth = ({ navigation, route }) => {
  const { colors } = useTheme();
  const { login, register, loginWithGoogle, requestPasswordReset } = useAuth();
  const scrollRef = useRef(null);
  const refs = { lPassword: useRef(null), rFirst: useRef(null), rLast: useRef(null), rEmail: useRef(null), rPassword: useRef(null), rPassword2: useRef(null) };

  const [tab, setTab] = useState(route?.params?.tab === "register" ? "register" : "login");
  const [alert, setAlert] = useState(null);
  const [busy, setBusy] = useState(null); // "login" | "register" | "google" | "forgot"
  const [legal, setLegal] = useState(null);
  const [attn, setAttn] = useState(false);
  const attnTimer = useRef(null);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [reg, setReg] = useState({ firstName: "", lastName: "", email: "", password: "", password2: "" });
  const [kvkk, setKvkk] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const setRegField = (key) => (value) => setReg((r) => ({ ...r, [key]: value }));

  const consentsOk = kvkk && privacy;
  const consentMessage = t("Kayıt olmadan önce hemen alttaki gizlilik/KVKK ve veri güvenliği kutucuklarını işaretlemelisin.");
  const linkColor = colors.primary;
  const openLegal = (kind) => () => setLegal(kind);

  const showAlert = (text, type = "error") => {
    setAlert(text ? { text, type } : null);
    if (text) scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const switchTab = (next) => { setTab(next); setAlert(null); };

  const nudgeConsent = () => {
    setAttn(true);
    clearTimeout(attnTimer.current);
    attnTimer.current = setTimeout(() => setAttn(false), 1600);
  };

  const goRegister = (email, message) => {
    setTab("register");
    if (email && email.includes("@")) setReg((r) => ({ ...r, email: email.toLowerCase() }));
    showAlert(message, "info");
  };

  const goLogin = (email, message) => {
    setTab("login");
    if (email) setIdentifier(email);
    setPassword("");
    showAlert(message, "info");
    setTimeout(() => refs.lPassword.current?.focus(), 250);
  };

  // Başarılı girişten sonra ekran kapanır, kullanıcı geldiği yere döner.
  const finish = (message, ms) => {
    toast(message, "ok", ms);
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.reset({ index: 0, routes: [{ name: "Root" }] });
  };

  const onLogin = async () => {
    const id = identifier.trim();
    if (!id) return showAlert(t("E-posta zorunlu."));
    if (!validIdentifier(id)) return showAlert(t("Geçerli bir e-posta adresi giriniz."));
    if (!password) return showAlert(t("Şifre zorunlu."));

    setBusy("login");
    const res = await login({ identifier: id, password });
    setBusy(null);
    if (res?.code === "notRegistered") return goRegister(id, t("Bu e-postayla kayıtlı bir hesap bulamadık. Birkaç bilgiyle hemen hesabını oluşturabilirsin."));
    if (res?.code === "googleOnly") return showAlert(t("Bu hesap Google ile oluşturulmuş. Yukarıdan “Google ile devam et”i kullan ya da “Şifremi unuttum” ile bir şifre belirle."), "info");
    if (!res?.success) return showAlert(res?.message || t("Giriş başarısız."));
    finish(t("Hoş geldin! Yönlendiriliyorsun…"));
  };

  const onRegister = async () => {
    const payload = { firstName: reg.firstName.trim(), lastName: reg.lastName.trim(), email: reg.email.trim().toLowerCase(), password: reg.password };
    const msg = !payload.firstName || !payload.lastName ? t("Ad ve soyad zorunludur.")
      : !isValidEmail(payload.email) ? t("Geçerli bir e-posta adresi giriniz.")
      : !isStrongPassword(payload.password) ? t("Şifre en az 8 karakter, bir büyük, bir küçük harf, bir rakam ve bir özel karakter içermelidir.")
      : payload.password !== reg.password2 ? t("Şifre tekrarı şifre ile aynı olmalıdır.")
      : !kvkk ? t("Kayıt için gizlilik politikası ve KVKK aydınlatma metni kutucuğu işaretlenmelidir.")
      : !privacy ? t("Kayıt için veri güvenliği bilgilendirmesi kutucuğunu işaretlemelisin.")
      : "";
    if (msg) { if (!consentsOk) nudgeConsent(); return showAlert(msg); }

    setBusy("register");
    const res = await register(payload);
    setBusy(null);
    if (res?.code === "alreadyRegistered") return goLogin(payload.email, t("Bu e-posta zaten kayıtlı, giriş yapabilirsin. Hesabı Google ile açtıysan “Google ile devam et”i kullan."));
    if (!res?.success) return showAlert(res?.message || t("Kayıt başarısız."));
    if (res.data?.verificationSent) return finish(t("Hesabın oluşturuldu! 🎉 {email} adresine bir doğrulama bağlantısı gönderdik. Yönlendiriliyorsun…", { email: payload.email }), 6000);
    finish(t("Hesabın oluşturuldu! 🎉"));
  };

  // Giriş sekmesinde Google yalnızca kayıtlı hesaba girer; yeni hesap yalnızca Kayıt ol sekmesinde (onaylarla) açılır.
  const onGoogle = async () => {
    if (busy) return;
    if (tab === "register" && !consentsOk) { nudgeConsent(); return showAlert(consentMessage); }
    setAlert(null);
    setBusy("google");
    const res = await loginWithGoogle(tab);
    setBusy(null);
    if (res?.cancelled) return;
    if (res?.code === "notRegistered") return goRegister("", t("Bu Google hesabıyla kayıtlı bir hesap yok. Hemen alttaki iki kutucuğu işaretleyip “Google ile devam et”e tekrar dokunarak kayıt olabilirsin."));
    if (!res?.success) return showAlert(res?.message || t("Google ile giriş başarısız."));
    if (res.data?.linked && res.data?.passwordCleared) {
      // Hesabın e-postası doğrulanmamıştı: başkası açmış olabileceği için şifre kaldırıldı, eski oturumlar kapandı.
      return finish(t("Google hesabın, bu e-postayla açılmış hesaba bağlandı. E-posta daha önce doğrulanmadığı için güvenliğin adına eski şifre kaldırıldı ve diğer cihazlardaki oturumlar kapatıldı. İstersen “Şifremi unuttum” ile yeni bir şifre belirleyebilirsin. Yönlendiriliyorsun…"), 10000);
    }
    if (res.data?.linked) return finish(t("Google hesabın, aynı e-postayla kayıtlı mevcut hesabına bağlandı. Artık iki yolla da girebilirsin. Yönlendiriliyorsun…"), 6000);
    finish(t("Hoş geldin! Yönlendiriliyorsun…"));
  };

  // Şifremi unuttum: e-postaya tek kullanımlık sıfırlama bağlantısı gider (hesap var/yok aynı yanıt).
  const onForgot = async () => {
    const id = identifier.trim();
    if (!id) return showAlert(t("Önce e-posta adresini yaz, sonra “Şifremi unuttum”a dokun."));
    if (!validIdentifier(id)) return showAlert(t("Geçerli bir e-posta adresi giriniz."));
    setBusy("forgot");
    const res = await requestPasswordReset({ identifier: id });
    setBusy(null);
    showAlert(res?.message || t("Talebin alındı."), res?.success ? "ok" : "error");
  };

  const titleParts = t("Zamanını {you}{br}yönet.").split(/(\{you\}|\{br\})/);
  const alertStyle = alert ? ALERT_STYLE[alert.type] || ALERT_STYLE.error : null;
  const googleLocked = tab === "register" && !consentsOk;

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <PageHead title={t("Hesap")} onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 18 }}>
          <View style={{ paddingHorizontal: 4, gap: 14 }}>
            <T w="displaySemibold" s={36} style={{ lineHeight: 42, letterSpacing: -0.5 }}>
              {titleParts.map((part, i) => (part === "{you}" ? <T key={i} w="displaySemibold" s={36} color={colors.primary}>{t("sen")}</T> : part === "{br}" ? "\n" : part))}
            </T>
            {/* İki sütun: dört etiket telefon genişliğine tek satırda sığmaz, biri tek başına aşağı düşmesin. */}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {[`⏱️ ${t("{m} dk odak", { m: 25 })}`, `☕ ${t("{m} dk mola", { m: 5 })}`, `🔥 ${t("Günlük seri")}`, `📈 ${t("İstatistik")}`].map((label) => (
                <View key={label} style={{ flexBasis: "47%", flexGrow: 1, alignItems: "center", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
                  <T w="medium" s={13} numberOfLines={1}>{label}</T>
                </View>
              ))}
            </View>
          </View>

          <Card style={{ gap: 16 }}>
            <Segmented items={[["login", t("Giriş yap")], ["register", t("Kayıt ol")]]} value={tab} onChange={switchTab} />

            {alert ? (
              <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", gap: 10, padding: 12, borderRadius: 14, backgroundColor: alpha(colors[alertStyle[1]], 0.12), borderWidth: 1, borderColor: alpha(colors[alertStyle[1]], 0.3) }}>
                <Icon name={alertStyle[0]} size={19} color={colors[alertStyle[1]]} style={{ marginTop: 1 }} />
                <T s={14} style={{ flex: 1, lineHeight: 20 }}>{alert.text}</T>
              </View>
            ) : null}

            {tab === "register" ? (
              <View style={{ gap: 12, padding: 14, borderRadius: 14, backgroundColor: colors.surface2, borderWidth: attn ? 2 : 1, borderColor: attn ? colors.primary : colors.border }}>
                <Check checked={kvkk} onToggle={() => setKvkk((v) => !v)}>
                  {withLinks(t("{link} okudum, kabul ediyorum."), { link: { label: t("Gizlilik politikasını ve KVKK aydınlatma metnini"), onPress: openLegal("privacy") } }, linkColor)}
                </Check>
                <Check checked={privacy} onToggle={() => setPrivacy((v) => !v)}>
                  {withLinks(t("{link} okudum."), { link: { label: t("Veri güvenliği bilgilendirmesini"), onPress: openLegal("safety") } }, linkColor)}
                </Check>
              </View>
            ) : null}

            <View style={{ gap: 12 }}>
              <Pressable onPress={onGoogle} disabled={!!busy} accessibilityRole="button" accessibilityState={{ disabled: googleLocked || !!busy }}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 50, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.surface2 : colors.surface, opacity: googleLocked ? 0.55 : 1 })}>
                {busy === "google" ? <ActivityIndicator color={colors.text2} /> : <><GoogleLogo /><T w="semibold" s={15}>{t("Google ile devam et")}</T></>}
              </Pressable>
              {tab === "login" ? (
                <T s={12.5} c="text3" style={{ textAlign: "center", lineHeight: 18 }}>
                  {withLinks(t("Google ile devam ederek {privacy} ve {safety} kabul etmiş olursun."), {
                    privacy: { label: t("gizlilik politikasını ve KVKK aydınlatma metnini"), onPress: openLegal("privacy") },
                    safety: { label: t("veri güvenliği bilgilendirmesini"), onPress: openLegal("safety") },
                  }, colors.text2)}
                </T>
              ) : null}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
                <T w="medium" s={12.5} c="text3">{t("veya e-postayla")}</T>
                <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
              </View>
            </View>

            {tab === "login" ? (
              <View style={{ gap: 14 }}>
                <View>
                  <Label>{t("E-posta")}</Label>
                  <AuthInput icon="account-outline" value={identifier} onChangeText={setIdentifier} placeholder={t("ornek@mail.com")}
                    keyboardType="email-address" autoCapitalize="none" autoComplete="username" textContentType="username" returnKeyType="next" onSubmitEditing={() => refs.lPassword.current?.focus()} />
                </View>
                <View>
                  <Label>{t("Şifre")}</Label>
                  <AuthInput icon="lock-outline" secure inputRef={refs.lPassword} value={password} onChangeText={setPassword} placeholder="••••••••"
                    autoCapitalize="none" autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={onLogin} />
                </View>
                <Pressable onPress={onForgot} disabled={!!busy} accessibilityRole="button" hitSlop={6} style={{ alignSelf: "flex-start" }}>
                  <T w="semibold" s={13.5} color={colors.primary}>{busy === "forgot" ? t("Gönderiliyor…") : t("Şifremi unuttum")}</T>
                </Pressable>
                <Btn label={busy === "login" ? t("Lütfen bekleyin") : t("Giriş yap")} onPress={onLogin} disabled={!!busy} />
              </View>
            ) : (
              <View style={{ gap: 14 }}>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Label>{t("Ad")}</Label>
                    <AuthInput inputRef={refs.rFirst} value={reg.firstName} onChangeText={setRegField("firstName")} autoComplete="given-name" textContentType="givenName" returnKeyType="next" onSubmitEditing={() => refs.rLast.current?.focus()} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Label>{t("Soyad")}</Label>
                    <AuthInput inputRef={refs.rLast} value={reg.lastName} onChangeText={setRegField("lastName")} autoComplete="family-name" textContentType="familyName" returnKeyType="next" onSubmitEditing={() => refs.rEmail.current?.focus()} />
                  </View>
                </View>
                <View>
                  <Label>{t("E-posta")}</Label>
                  <AuthInput icon="email-outline" inputRef={refs.rEmail} value={reg.email} onChangeText={setRegField("email")} placeholder={t("ornek@mail.com")}
                    keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" returnKeyType="next" onSubmitEditing={() => refs.rPassword.current?.focus()} />
                </View>
                <View>
                  <Label>{t("Şifre")}</Label>
                  <AuthInput icon="lock-outline" secure inputRef={refs.rPassword} value={reg.password} onChangeText={setRegField("password")}
                    autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="next" onSubmitEditing={() => refs.rPassword2.current?.focus()} />
                  <T s={12.5} c="text3" style={{ marginTop: 6, lineHeight: 17 }}>{t("En az 8 karakter; büyük harf, küçük harf, rakam ve özel karakter içermeli.")}</T>
                </View>
                <View>
                  <Label>{t("Şifre tekrar")}</Label>
                  <AuthInput icon="lock-outline" secure inputRef={refs.rPassword2} value={reg.password2} onChangeText={setRegField("password2")}
                    autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={onRegister} />
                </View>
                <Btn label={busy === "register" ? t("Lütfen bekleyin") : t("Hesap oluştur")} onPress={onRegister} disabled={!!busy} />
              </View>
            )}

            <View style={{ flexDirection: "row", gap: 10, padding: 12, borderRadius: 14, backgroundColor: colors.surface2 }}>
              <Icon name="shield-check-outline" size={18} color={colors.success} style={{ marginTop: 1 }} />
              <T s={13} c="text2" style={{ flex: 1, lineHeight: 19 }}>{t("Giriş yapmadan da kullanabilirsin; o zaman verilerin bu cihazda kalır. Giriş yapınca hesabına aktarılır ve hangi cihazdan girersen gir aynı verileri görürsün.")}</T>
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
      <LegalSheet kind={legal} onClose={() => setLegal(null)} />
    </SafeAreaView>
  );
};

export default Auth;

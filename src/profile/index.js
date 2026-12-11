import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActionSheetIOS, ActivityIndicator, Alert, Platform, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import ImagePicker from "react-native-image-crop-picker";
import { Btn, Card, Icon, T } from "../../components/ui";
import Avatar from "../../components/ui/Avatar";
import AuthInput from "../../components/ui/AuthInput";
import PageHead from "../../components/ui/PageHead";
import { Input, Sheet, alpha } from "../../components/ui/extra";
import { useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { MONTHS_LONG } from "../../util/format";
import { toast } from "../../util/toast";
import { t } from "../../util/i18n";
import { isStrongPassword, isValidEmail } from "../../util/validation";

// Profil (web /profil ile aynı bölümler): fotoğraf, e-posta doğrulama, giriş yöntemleri, çıkış ve hesap silme.
const pickOptions = () => ({ width: 512, height: 512, cropping: true, cropperCircleOverlay: true, includeBase64: true, mediaType: "photo", forceJpg: true, compressImageQuality: 0.85,
  cropperToolbarTitle: t("Fotoğrafı ayarla"), cropperChooseText: t("Kaydet"), cropperCancelText: t("Vazgeç") });

const since = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${Number(m[3])} ${t(MONTHS_LONG[Number(m[2]) - 1])} ${m[1]}` : "";
};

const Pill = ({ ok, label }) => {
  const { colors } = useTheme();
  const c = ok ? colors.success : colors.danger;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: alpha(c, 0.12) }}>
      <Icon name={ok ? "check-decagram" : "alert-circle-outline"} size={14} color={c} /><T w="semibold" s={12} color={c}>{label}</T>
    </View>
  );
};

const Method = ({ icon, title, state, ok, action }) => {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 }}>
      <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2 }}><Icon name={icon} size={20} color={colors.text2} /></View>
      <View style={{ flex: 1 }}><T w="medium" s={15}>{title}</T><T s={12.5} c="text2">{state}</T></View>
      {action || (ok ? <Icon name="check-circle" size={20} color={colors.success} /> : null)}
    </View>
  );
};

const Small = ({ label, onPress, disabled, danger }) => {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" style={({ pressed }) => ({ alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 11, backgroundColor: danger ? alpha(colors.danger, 0.12) : colors.surface2, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 })}>
      <T w="semibold" s={13} color={danger ? colors.danger : colors.text}>{label}</T>
    </Pressable>
  );
};

// Yeni şifre kuralları (web profil ile aynı); yazdıkça işaretlenir.
const RULES = [
  ["En az 8 karakter", (v) => v.length >= 8],
  ["Büyük harf", (v) => /[A-Z]/.test(v)],
  ["Küçük harf", (v) => /[a-z]/.test(v)],
  ["Rakam", (v) => /\d/.test(v)],
  ["Özel karakter", (v) => /[^A-Za-z\d]/.test(v)],
];
const Rules = ({ value }) => {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
      {RULES.map(([label, ok]) => {
        const on = ok(value);
        return (
          <View key={label} style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: on ? alpha(colors.success, 0.12) : colors.surface2 }}>
            <Icon name={on ? "check" : "circle-small"} size={14} color={on ? colors.success : colors.text3} /><T s={12} color={on ? colors.success : colors.text2}>{t(label)}</T>
          </View>
        );
      })}
    </View>
  );
};

const Label = ({ children }) => <T w="medium" s={13.5} c="text2" style={{ marginBottom: 7 }}>{children}</T>;

const FormAlert = ({ text }) => {
  const { colors } = useTheme();
  if (!text) return null;
  return (
    <View style={{ flexDirection: "row", gap: 8, padding: 12, borderRadius: 14, backgroundColor: alpha(colors.danger, 0.1) }} accessibilityRole="alert">
      <Icon name="alert-circle-outline" size={18} color={colors.danger} /><T s={13.5} color={colors.danger} style={{ flex: 1, lineHeight: 19 }}>{text}</T>
    </View>
  );
};

// Şifre değiştirme: mevcut şifre + yeni şifre (iki kez). Bu cihaz açık kalır, diğer oturumlar kapanır.
const PasswordSheet = ({ visible, onClose }) => {
  const { changePassword } = useAuth();
  const [f, setF] = useState({ current: "", next: "", next2: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const r2 = useRef(null);
  const r3 = useRef(null);
  useEffect(() => { if (visible) { setF({ current: "", next: "", next2: "" }); setErr(""); } }, [visible]);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  const submit = async () => {
    const msg = !f.current ? t("Mevcut şifreni yaz.")
      : !isStrongPassword(f.next) ? t("Şifre en az 8 karakter olmalı; büyük harf, küçük harf, rakam ve özel karakter içermeli.")
      : f.next !== f.next2 ? t("Şifreler eşleşmiyor.")
      : f.next === f.current ? t("Yeni şifren mevcut şifrenden farklı olmalı.") : "";
    if (msg) { setErr(msg); return; }
    setBusy(true);
    const res = await changePassword(f.current, f.next);
    setBusy(false);
    if (!res?.success) {
      setErr(res?.message || t("Şifre kaydedilemedi."));
      if (res?.code === "wrongPassword") set("current")("");
      return;
    }
    onClose();
    toast(res.message || t("Şifren değiştirildi. Diğer cihazlardaki oturumların kapatıldı."), "ok", 5000);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t("Şifreyi değiştir")}
      footer={<><Btn kind="soft" style={{ flex: 1 }} label={t("Vazgeç")} onPress={onClose} /><Btn style={{ flex: 1 }} label={busy ? t("Kaydediliyor") : t("Şifreyi kaydet")} disabled={busy} onPress={submit} /></>}>
      <FormAlert text={err} />
      <View>
        <Label>{t("Mevcut şifre")}</Label>
        <AuthInput icon="lock-outline" secure value={f.current} onChangeText={set("current")} autoCapitalize="none" autoComplete="current-password" textContentType="password" returnKeyType="next" onSubmitEditing={() => r2.current?.focus()} />
      </View>
      <View>
        <Label>{t("Yeni şifre")}</Label>
        <AuthInput icon="lock-outline" secure inputRef={r2} value={f.next} onChangeText={set("next")} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="next" onSubmitEditing={() => r3.current?.focus()} />
        <Rules value={f.next} />
      </View>
      <View>
        <Label>{t("Yeni şifre (tekrar)")}</Label>
        <AuthInput icon="lock-outline" secure inputRef={r3} value={f.next2} onChangeText={set("next2")} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={submit} />
      </View>
      <T s={12.5} c="text3" style={{ lineHeight: 18 }}>{t("Şifren değişince diğer cihazlardaki oturumların kapanır; bu cihazda açık kalırsın.")}</T>
    </Sheet>
  );
};

// E-posta değiştirme: yeni adrese onay bağlantısı gider; şifresi olan hesapta mevcut şifre istenir.
const EmailSheet = ({ visible, onClose, user }) => {
  const { requestEmailChange } = useAuth();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const pwRef = useRef(null);
  useEffect(() => { if (visible) { setEmail(""); setPw(""); setErr(""); } }, [visible]);

  const submit = async () => {
    const newEmail = email.trim();
    if (!isValidEmail(newEmail)) { setErr(t("Geçerli bir e-posta adresi giriniz.")); return; }
    if (user.hasPassword && !pw) { setErr(t("Mevcut şifreni yaz.")); return; }
    setBusy(true);
    const res = await requestEmailChange(newEmail, pw);
    setBusy(false);
    if (!res?.success) {
      setErr(res?.message || t("Değiştirilemedi"));
      if (res?.code === "wrongPassword") setPw("");
      return;
    }
    onClose();
    toast(res.message, "ok", 6000);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t("E-posta adresini değiştir")}
      footer={<><Btn kind="soft" style={{ flex: 1 }} label={t("Vazgeç")} onPress={onClose} /><Btn style={{ flex: 1 }} label={busy ? t("Gönderiliyor…") : t("Onay bağlantısı gönder")} disabled={busy} onPress={submit} /></>}>
      <FormAlert text={err} />
      <T s={14} c="text2">{t("Şu anki adresin:")} <T w="semibold" s={14}>{user.email}</T></T>
      <View>
        <Label>{t("Yeni e-posta adresi")}</Label>
        <AuthInput icon="email-outline" value={email} onChangeText={setEmail} placeholder={t("ornek@mail.com")} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress"
          returnKeyType={user.hasPassword ? "next" : "go"} onSubmitEditing={() => (user.hasPassword ? pwRef.current?.focus() : submit())} />
      </View>
      {user.hasPassword ? (
        <View>
          <Label>{t("Mevcut şifre")}</Label>
          <AuthInput icon="lock-outline" secure inputRef={pwRef} value={pw} onChangeText={setPw} autoCapitalize="none" autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={submit} />
        </View>
      ) : null}
      <T s={12.5} c="text3" style={{ lineHeight: 18 }}>{t("Yeni adresine bir onay bağlantısı göndereceğiz. Bağlantıyı açana kadar hesabın şu anki adresle çalışmaya devam eder.")}</T>
    </Sheet>
  );
};

const Profile = ({ navigation }) => {
  const { colors } = useTheme();
  const { user, isAuthenticated, isBusy, logout, deleteAccount, refreshUser, setAvatar, removeAvatar, resendVerification, requestPasswordReset, resendEmailChange, cancelEmailChange } = useAuth();
  const [photoBusy, setPhotoBusy] = useState(false);
  const [sending, setSending] = useState(null); // "verify" | "password" | "resendChange" | "cancelChange"
  const [sheet, setSheet] = useState(null); // "password" | "email"
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState("");

  useFocusEffect(useCallback(() => { refreshUser(); }, [refreshUser]));

  if (!isAuthenticated || !user) {
    return (
      <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
        <PageHead title={t("Profil")} onBack={() => navigation.goBack()} />
        <View style={{ padding: 16 }}><Btn label={t("Giriş yap")} onPress={() => navigation.navigate("AuthEntry")} /></View>
      </SafeAreaView>
    );
  }

  const name = user.fullName || `${user.firstName || ""} ${user.lastName || ""}`.trim();
  const verified = user.emailVerified !== false;
  const knowsMethods = "google" in user || "hasPassword" in user;
  const memberSince = since(user.createdAt);

  const upload = async (open) => {
    try {
      const image = await open(pickOptions());
      if (!image?.data) return;
      setPhotoBusy(true);
      const res = await setAvatar(image.data);
      toast(res.message || (res.success ? t("Profil fotoğrafın güncellendi.") : t("Fotoğraf kaydedilemedi. Lütfen tekrar dene.")), res.success ? "ok" : "err");
    } catch (error) {
      if (error?.code === "E_PICKER_CANCELLED") return;
      if (error?.code === "E_NO_LIBRARY_PERMISSION" || error?.code === "E_NO_CAMERA_PERMISSION") toast(t("İzin verilmedi. Ayarlar'dan izin verebilirsin."), "err");
      else toast(t("Fotoğraf okunamadı. JPG, PNG ya da WebP bir resim seç."), "err");
    } finally { setPhotoBusy(false); }
  };
  const drop = async () => {
    setPhotoBusy(true);
    const res = await removeAvatar();
    setPhotoBusy(false);
    toast(res.message || t("Profil fotoğrafın kaldırıldı."), res.success ? "ok" : "err");
  };
  const photoMenu = () => {
    const items = [[t("Galeriden seç"), () => upload(ImagePicker.openPicker)], [t("Fotoğraf çek"), () => upload(ImagePicker.openCamera)]];
    if (user.avatar) items.push([t("Fotoğrafı kaldır"), drop, true]);
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions({ options: [...items.map((x) => x[0]), t("Vazgeç")], cancelButtonIndex: items.length, destructiveButtonIndex: user.avatar ? items.length - 1 : undefined, title: t("Profil fotoğrafı") },
        (i) => items[i]?.[1]());
    } else {
      Alert.alert(t("Profil fotoğrafı"), undefined, [...items.map(([text, onPress, destructive]) => ({ text, onPress, style: destructive ? "destructive" : "default" })), { text: t("Vazgeç"), style: "cancel" }], { cancelable: true });
    }
  };

  const sendVerify = async () => {
    setSending("verify");
    const res = await resendVerification();
    setSending(null);
    toast(res.message, res.success ? "ok" : "err", 5000);
  };
  const sendPassword = async () => {
    setSending("password");
    const res = await requestPasswordReset({ identifier: user.email });
    setSending(null);
    toast(res.success ? t("Şifre belirleme bağlantısını e-postana gönderdik.") : res.message, res.success ? "ok" : "err", 5000);
  };
  const pendingAction = async (kind) => {
    setSending(kind);
    const res = kind === "resendChange" ? await resendEmailChange() : await cancelEmailChange();
    setSending(null);
    toast(res?.message || (res?.success ? "" : t("Bir hata oluştu, lütfen tekrar deneyin.")), res?.success ? "ok" : "err", 5000);
  };
  const remove = async () => {
    const res = await deleteAccount(confirm.trim());
    if (!res?.success) { toast(res?.message || t("Hesap silinemedi."), "err"); return; }
    setDeleting(false);
    toast(res.message || t("Hesabın silindi."));
    navigation.goBack();
  };
  const matches = confirm.trim().toLowerCase() === String(user.email || "").toLowerCase();

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <PageHead title={t("Profil")} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 16, paddingBottom: 40 }}>
        <Card>
          <View style={{ alignItems: "center", gap: 10 }}>
            <Pressable onPress={photoMenu} disabled={photoBusy} accessibilityRole="button" accessibilityLabel={user.avatar ? t("Fotoğrafı değiştir") : t("Fotoğraf yükle")}>
              <Avatar user={user} size={96} />
              <View style={{ position: "absolute", right: -2, bottom: -2, width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, borderWidth: 3, borderColor: colors.surface }}>
                {photoBusy ? <ActivityIndicator size="small" color="#fff" /> : <Icon name="camera" size={16} color="#fff" />}
              </View>
            </Pressable>
            <View style={{ alignItems: "center", gap: 2 }}>
              <T w="displaySemibold" s={21} style={{ textAlign: "center" }}>{name}</T>
              <T s={13.5} c="text2">{user.email}</T>
              {memberSince ? <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 }}><Icon name="calendar-heart" size={14} color={colors.text3} /><T s={12.5} c="text3">{t("Üyelik: {date}", { date: memberSince })}</T></View> : null}
            </View>
          </View>
        </Card>

        <Card title={t("E-posta")} icon="email-outline">
          <View style={{ gap: 8 }}>
            <T w="medium" s={15}>{user.email}</T>
            <Pill ok={verified} label={verified ? t("Doğrulandı") : t("E-posta doğrulanmadı")} />
            {verified ? null : (
              <>
                <T s={13} c="text2" style={{ lineHeight: 19 }}>{t("Doğrulama bağlantısı e-postana gönderildi. Bulamazsan gereksiz/spam klasörüne bak ya da yeniden iste.")}</T>
                <Btn kind="soft" label={sending === "verify" ? t("Gönderiliyor…") : t("Doğrulama e-postası gönder")} disabled={!!sending} onPress={sendVerify} />
              </>
            )}
            <Small label={t("Değiştir")} onPress={() => setSheet("email")} />
            {user.pendingEmail ? (
              <View style={{ gap: 10, padding: 13, marginTop: 4, borderRadius: 14, backgroundColor: alpha(colors.primary, 0.08), borderWidth: 1, borderColor: alpha(colors.primary, 0.25) }}>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Icon name="timer-sand" size={20} color={colors.primary} style={{ marginTop: 1 }} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <T w="semibold" s={14}>{t("Onay bekleniyor")}</T>
                    <T s={13} c="text2" style={{ lineHeight: 19 }}>{t("Yeni adresine ({email}) gönderdiğimiz bağlantıyı açınca e-posta adresin değişecek.", { email: user.pendingEmail })}</T>
                  </View>
                </View>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Small label={sending === "resendChange" ? t("Gönderiliyor…") : t("Yeniden gönder")} disabled={!!sending} onPress={() => pendingAction("resendChange")} />
                  <Small label={t("İptal et")} disabled={!!sending} onPress={() => pendingAction("cancelChange")} />
                </View>
              </View>
            ) : null}
          </View>
        </Card>

        {knowsMethods ? (
          <Card title={t("Giriş yöntemleri")} icon="shield-lock-outline">
            <Method icon="google" title="Google" state={user.google ? t("Bağlı") : t("Bağlı değil")} ok={!!user.google} />
            <Method icon="key-outline" title={t("E-posta ve şifre")} state={user.hasPassword ? t("Şifre belirlendi") : t("Şifre yok")} ok={!!user.hasPassword}
              action={user.hasPassword ? <Small label={t("Şifreyi değiştir")} onPress={() => setSheet("password")} />
                : <Small label={sending === "password" ? t("Gönderiliyor…") : t("Şifre belirle")} disabled={!!sending} onPress={sendPassword} />} />
          </Card>
        ) : null}

        <Btn kind="soft" label={t("Çıkış yap")} disabled={isBusy} onPress={async () => { await logout(); navigation.goBack(); }} />

        <Card title={t("Tehlikeli bölge")} icon="alert-outline" style={{ borderColor: alpha(colors.danger, 0.35) }}>
          <View style={{ gap: 10 }}>
            <T w="medium" s={15}>{t("Hesabı sil")}</T>
            <T s={13} c="text2" style={{ lineHeight: 19 }}>{t("Hesabın ve tüm verilerin (rutinler, çalışma süreleri, pomodoro, alışkanlıklar, görevler, geri sayımlar) kalıcı olarak silinir. Bu işlem geri alınamaz.")}</T>
            <Small danger label={t("Hesabı sil")} onPress={() => { setConfirm(""); setDeleting(true); }} />
          </View>
        </Card>
      </ScrollView>

      <PasswordSheet visible={sheet === "password"} onClose={() => setSheet(null)} />
      <EmailSheet visible={sheet === "email"} onClose={() => setSheet(null)} user={user} />

      <Sheet visible={deleting} onClose={() => setDeleting(false)} title={t("Hesabın silinsin mi?")}
        footer={<><Btn kind="soft" label={t("Vazgeç")} onPress={() => setDeleting(false)} /><Pressable onPress={remove} disabled={!matches || isBusy} accessibilityRole="button"
          style={({ pressed }) => ({ flex: 1, minHeight: 48, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.danger, opacity: !matches || isBusy ? 0.45 : pressed ? 0.85 : 1 })}>
          <T w="semibold" s={15} color="#fff">{isBusy ? t("Siliniyor…") : t("Hesabı kalıcı olarak sil")}</T></Pressable></>}>
        <T s={14} c="text2" style={{ lineHeight: 20 }}>{t("Bu işlem geri alınamaz. Onaylamak için e-posta adresini yaz:")}</T>
        <T w="semibold" s={15}>{user.email}</T>
        <Input value={confirm} onChangeText={setConfirm} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" placeholder={user.email} accessibilityLabel={t("E-posta adresin")} />
      </Sheet>
    </SafeAreaView>
  );
};

export default Profile;

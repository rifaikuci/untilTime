import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AppState, DeviceEventEmitter } from "react-native";
import {
  forgotPassword,
  logoutUser,
  loginUser,
  loginWithGoogleIdToken,
  registerUser,
  deleteAccount as deleteAccountRequest,
  fetchMe,
  removeAvatar as removeAvatarRequest,
  resendVerification as resendVerificationRequest,
  setAvatar as setAvatarRequest,
  setPreferences as setPreferencesRequest,
  changePassword as changePasswordRequest,
  requestEmailChange as requestEmailChangeRequest,
  resendEmailChange as resendEmailChangeRequest,
  cancelEmailChange as cancelEmailChangeRequest,
} from "../util/authService";
import { getGoogleIdToken } from "../util/googleAuth";
import { t } from "../util/i18n";
import { SESSION_EXPIRED_EVENT, getSession, initSession, setSession as storeSession } from "../util/session";
import { pomodoroStore } from "../util/pomodoroStore";
import { routineReminders } from "../util/routineReminders";
import { routineStore } from "../util/routineStore";
import { taskReminders } from "../util/taskReminders";
import { countdownReminders } from "../util/countdownReminders";
import { countdownStore } from "../util/countdownStore";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(null);
  const [isReady, setIsReady] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    initSession().finally(() => {
      setSession(getSession());
      setIsReady(true);
    });
    const sub = DeviceEventEmitter.addListener(SESSION_EXPIRED_EVENT, async () => {
      await storeSession(null);
      setSession(null);
      pomodoroStore.ownerChanged();
      routineReminders.clear().then(() => routineStore.load());
      taskReminders.clear().then(() => taskReminders.sync());
      countdownReminders.clear().then(() => countdownStore.load());
    });
    return () => sub.remove();
  }, []);

  const persistSession = useCallback(async (nextSession) => {
    await storeSession(nextSession);
    setSession(getSession());
    pomodoroStore.ownerChanged();
    // Önceki hesabın hatırlatmaları silinir; yeni hesabın (ya da misafirin) rutinleri yüklenince yeniden kurulur.
    routineReminders.clear().then(() => routineStore.load());
    taskReminders.clear().then(() => taskReminders.sync());
    countdownReminders.clear().then(() => countdownStore.load());
  }, []);

  const login = useCallback(async (payload) => {
    setIsBusy(true);
    try {
      const result = await loginUser(payload);
      if (result?.success && result?.data?.user && result?.data?.token) {
        await persistSession(result.data);
      }
      return result;
    } finally {
      setIsBusy(false);
    }
  }, [persistSession]);

  const register = useCallback(async (payload) => {
    setIsBusy(true);
    try {
      const result = await registerUser(payload);
      if (result?.success && result?.data?.user && result?.data?.token) {
        await persistSession(result.data);
      }
      return result;
    } finally {
      setIsBusy(false);
    }
  }, [persistSession]);

  const loginWithGoogle = useCallback(async (mode) => {
    setIsBusy(true);
    try {
      const googleResult = await getGoogleIdToken();
      if (googleResult.cancelled) {
        return { success: false, cancelled: true };
      }
      if (googleResult.error) {
        return { success: false, message: googleResult.error };
      }

      const result = await loginWithGoogleIdToken(googleResult.idToken, mode);
      if (result?.success && result?.data?.user && result?.data?.token) {
        await persistSession(result.data);
      }
      return result;
    } finally {
      setIsBusy(false);
    }
  }, [persistSession]);

  const requestPasswordReset = useCallback(async (payload) => {
    setIsBusy(true);
    try {
      return await forgotPassword(payload);
    } finally {
      setIsBusy(false);
    }
  }, []);

  const logout = useCallback(async () => {
    // Çalışan tur durdurulmaz (web ile aynı): hesabın canlı kaydında sürer, diğer cihazlar devam eder.
    // Bu cihazdaki kopyası persistSession → ownerChanged ile sunucuya gönderilmeden silinir.
    await logoutUser();
    await persistSession(null);
  }, [persistSession]);

  // Hesap silme: e-posta onayı ekranda yazdırılır, sunucu da karşılaştırır.
  const deleteAccount = useCallback(async (confirmEmail) => {
    if (!session?.user) return { success: false, message: t("Hesabı silmek için giriş yapmalısın.") };
    setIsBusy(true);
    try {
      const result = await deleteAccountRequest(confirmEmail);
      if (result?.success) {
        // Sunucu hesabın tüm kayıtlarını sildi; yerel tur ownerChanged ile temizlenir.
        await persistSession(null);
      }
      return result;
    } finally {
      setIsBusy(false);
    }
  }, [persistSession, session]);

  // Oturumdaki kullanıcı bilgisini değiştirir (hesap sahibi aynı kalır).
  const patchUser = useCallback(async (changes) => {
    const current = getSession();
    if (!current?.user) return;
    await storeSession({ ...current, user: { ...current.user, ...changes } });
    setSession(getSession());
  }, []);

  // Sunucudaki güncel bilgi (e-posta doğrulandı mı, fotoğraf, giriş yöntemleri). authMe yoksa sessizce geçer.
  const refreshUser = useCallback(async () => {
    if (!getSession()?.token) return;
    const result = await fetchMe();
    if (!(result?.success && result.data?.user && String(result.data.user.id) === String(getSession()?.user?.id))) return;
    const prev = getSession()?.user || {};
    await patchUser(result.data.user);
    // Hatırlatma ayarları başka cihazda (ör. web profil) değiştiyse bildirimler yeniden düzenlenir.
    const next = result.data.user;
    if (prev.routineReminders !== next.routineReminders) routineStore.load();
    if (prev.taskReminders !== next.taskReminders || prev.taskReminderTime !== next.taskReminderTime) taskReminders.sync();
    if (prev.countdownReminders !== next.countdownReminders) countdownReminders.sync();
  }, [patchUser]);

  const setAvatar = useCallback(async (base64) => {
    const result = await setAvatarRequest(base64);
    if (result?.success) await patchUser({ avatar: result.data?.avatar || null });
    return result;
  }, [patchUser]);

  const removeAvatar = useCallback(async () => {
    const result = await removeAvatarRequest();
    if (result?.success) await patchUser({ avatar: null });
    return result;
  }, [patchUser]);

  const resendVerification = useCallback(async () => {
    const result = await resendVerificationRequest();
    if (result?.code === "alreadyVerified") await patchUser({ emailVerified: true });
    return result;
  }, [patchUser]);

  // Şifre değişince bu oturum açık kalır, diğer cihazlardakiler kapanır (sunucu).
  const changePassword = useCallback(async (currentPassword, newPassword) => {
    const result = await changePasswordRequest(currentPassword, newPassword);
    if (result?.success) await patchUser({ hasPassword: true });
    return result;
  }, [patchUser]);

  // Yeni adrese onay bağlantısı gider; bağlantı açılana kadar hesap eski adresle çalışır (pendingEmail).
  const requestEmailChange = useCallback(async (newEmail, currentPassword) => {
    const result = await requestEmailChangeRequest(newEmail, currentPassword);
    if (result?.success) await patchUser({ pendingEmail: result.data?.pendingEmail || newEmail });
    return result;
  }, [patchUser]);

  const resendEmailChange = useCallback(async () => {
    const result = await resendEmailChangeRequest();
    if (result?.code === "noPending") await patchUser({ pendingEmail: null });
    return result;
  }, [patchUser]);

  const cancelEmailChange = useCallback(async () => {
    const result = await cancelEmailChangeRequest();
    if (result?.success) await patchUser({ pendingEmail: null });
    return result;
  }, [patchUser]);

  // Hatırlatma ayarları (rutin hatırlatmaları, görev hatırlatması ve saati): hesapta sunucuya yazılır (web profildeki
  // Bildirimler kartıyla aynı), misafirde bu cihazda. patch: { routineReminders?, taskReminders?, taskReminderTime?, countdownReminders? }
  const setReminderPrefs = useCallback(async (patch) => {
    if (getSession()?.user?.id) {
      const result = await setPreferencesRequest(patch);
      if (!result?.success) return result;
      await patchUser(result.data || {});
    } else {
      if ("routineReminders" in patch) await routineReminders.setGuestOn(!!patch.routineReminders);
      const guestTask = {};
      if ("taskReminders" in patch) guestTask.on = !!patch.taskReminders;
      if ("taskReminderTime" in patch) guestTask.time = patch.taskReminderTime;
      if (Object.keys(guestTask).length) await taskReminders.setGuest(guestTask);
      if ("countdownReminders" in patch) await countdownReminders.setGuestOn(!!patch.countdownReminders);
    }
    if ("routineReminders" in patch) await routineStore.load();
    if ("taskReminders" in patch || "taskReminderTime" in patch) await taskReminders.sync();
    if ("countdownReminders" in patch) await countdownReminders.sync();
    return { success: true };
  }, [patchUser]);

  // Uygulamaya dönünce (ör. e-postadaki doğrulama bağlantısından sonra) bilgiler tazelenir.
  useEffect(() => {
    if (!session?.token) return undefined;
    refreshUser();
    const sub = AppState.addEventListener("change", (state) => { if (state === "active") refreshUser(); });
    return () => sub.remove();
  }, [session?.token, refreshUser]);

  const value = useMemo(() => ({
    isReady,
    isBusy,
    user: session?.user || null,
    token: session?.token || null,
    isAuthenticated: !!session?.token,
    login,
    loginWithGoogle,
    register,
    logout,
    requestPasswordReset,
    deleteAccount,
    refreshUser,
    setAvatar,
    removeAvatar,
    resendVerification,
    changePassword,
    requestEmailChange,
    resendEmailChange,
    cancelEmailChange,
    setReminderPrefs,
  }), [isReady, isBusy, session, login, loginWithGoogle, register, logout, requestPasswordReset, deleteAccount, refreshUser, setAvatar, removeAvatar, resendVerification, changePassword, requestEmailChange, resendEmailChange, cancelEmailChange, setReminderPrefs]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
};

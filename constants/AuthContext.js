import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DeviceEventEmitter } from "react-native";
import {
  forgotPassword,
  logoutUser,
  loginUser,
  loginWithGoogleIdToken,
  registerUser,
  deleteAccount as deleteAccountRequest,
  getAccountDeletionPreview,
} from "../util/authService";
import { getGoogleIdToken } from "../util/googleAuth";
import { SESSION_EXPIRED_EVENT, getSession, initSession, setSession as storeSession } from "../util/session";
import { pomodoroStore } from "../util/pomodoroStore";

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
    });
    return () => sub.remove();
  }, []);

  const persistSession = useCallback(async (nextSession) => {
    await storeSession(nextSession);
    setSession(getSession());
    pomodoroStore.ownerChanged();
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

  const loginWithGoogle = useCallback(async () => {
    setIsBusy(true);
    try {
      const googleResult = await getGoogleIdToken();
      if (googleResult.cancelled) {
        return { success: false, cancelled: true };
      }
      if (googleResult.error) {
        return { success: false, message: googleResult.error };
      }

      const result = await loginWithGoogleIdToken(googleResult.idToken);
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
    // Çalışan tur bu hesabındır: oturum kapanmadan bitirilir.
    await pomodoroStore.stop();
    await logoutUser();
    await persistSession(null);
  }, [persistSession]);

  const deleteAccount = useCallback(async () => {
    if (!session?.user) {
      return { success: false, message: "Aktif oturum bulunamadi." };
    }

    setIsBusy(true);
    try {
      const result = await deleteAccountRequest({ confirmEmail: session.user.email });

      if (result?.success) {
        await persistSession(null);
      }

      return result;
    } finally {
      setIsBusy(false);
    }
  }, [persistSession, session]);

  const getDeleteAccountPreview = useCallback(async () => {
    if (!session?.user) {
      return { success: false, message: "Aktif oturum bulunamadi." };
    }

    setIsBusy(true);
    try {
      return await getAccountDeletionPreview();
    } finally {
      setIsBusy(false);
    }
  }, [session]);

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
    getDeleteAccountPreview,
  }), [isReady, isBusy, session, login, loginWithGoogle, register, logout, requestPasswordReset, deleteAccount, getDeleteAccountPreview]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
};

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  forgotPassword,
  loginUser,
  loginWithGoogleIdToken,
  registerUser,
  deleteAccount as deleteAccountRequest,
  getAccountDeletionPreview,
} from "../util/authService";
import { getGoogleIdToken } from "../util/googleAuth";
import { resetWebClient } from "../webClient";

const AUTH_SESSION_KEY = "@untiltime/auth_session";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(null);
  const [isReady, setIsReady] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const raw = await AsyncStorage.getItem(AUTH_SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.user && parsed?.token) {
            setSession(parsed);
          }
        }
      } catch (error) {
        // Corrupted session should not block app startup.
      } finally {
        setIsReady(true);
      }
    };

    bootstrap();
  }, []);

  const persistSession = useCallback(async (nextSession) => {
    setSession(nextSession);
    if (nextSession) {
      await AsyncStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(nextSession));
    } else {
      await AsyncStorage.removeItem(AUTH_SESSION_KEY);
    }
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
    await persistSession(null);
    resetWebClient();
  }, [persistSession]);

  const deleteAccount = useCallback(async () => {
    if (!session?.user) {
      return { success: false, message: "Aktif oturum bulunamadi." };
    }

    const userId = session.user?.id ?? session.user?.userId ?? session.user?.user_id ?? session.user?.ID ?? null;

    setIsBusy(true);
    try {
      const result = await deleteAccountRequest({
        userId,
        token: session?.token,
      });

      if (result?.success) {
        await persistSession(null);
        resetWebClient();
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

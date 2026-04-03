import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { forgotPassword, loginUser, registerUser } from "../util/authService";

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
  }, [persistSession]);

  const value = useMemo(() => ({
    isReady,
    isBusy,
    user: session?.user || null,
    token: session?.token || null,
    isAuthenticated: !!session?.token,
    login,
    register,
    logout,
    requestPasswordReset,
  }), [isReady, isBusy, session, login, register, logout, requestPasswordReset]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
};

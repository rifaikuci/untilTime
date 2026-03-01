import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { useColorScheme, StatusBar } from 'react-native';

const lightTheme = {
  dark: false,
  colors: {
    // Ana renkler
    primary: '#FF6B6B',
    primaryLight: '#FF8E8E',
    primaryDark: '#E84545',
    secondary: '#1A535C',
    secondaryLight: '#2B7A83',
    accent: '#FFE66D',

    // Arka planlar
    background: '#F7F8FC',
    surface: '#FFFFFF',
    card: '#FFFFFF',
    cardBorder: 'rgba(26, 83, 92, 0.08)',

    // Metin renkleri
    text: '#1A1A2E',
    textSecondary: '#6B7280',
    textTertiary: '#9CA3AF',
    textInverse: '#FFFFFF',

    // UI elementleri
    border: '#E5E7EB',
    divider: '#F3F4F6',
    icon: '#6B7280',
    iconActive: '#FF6B6B',

    // Durum renkleri
    success: '#10B981',
    warning: '#F59E0B',
    error: '#EF4444',
    info: '#3B82F6',

    // Gölge
    shadow: 'rgba(0, 0, 0, 0.08)',
    shadowStrong: 'rgba(0, 0, 0, 0.15)',

    // Özel
    timerText: '#FF6B6B',
    timerActive: '#10B981',
    headerGradientStart: '#FF6B6B',
    headerGradientEnd: '#FF8E8E',
    modalOverlay: 'rgba(0, 0, 0, 0.5)',
    modalBackground: '#FFFFFF',
    drawerBackground: '#F7F8FC',
    drawerActiveItem: 'rgba(255, 107, 107, 0.1)',
    inputBackground: '#F9FAFB',
    inputBorder: '#D1D5DB',
    inputFocusBorder: '#FF6B6B',
    skeleton: '#E5E7EB',
    skeletonHighlight: '#F3F4F6',
    tabActive: '#FF6B6B',
    tabInactive: 'rgba(255, 255, 255, 0.6)',
    badgeBg: '#FEE2E2',
    badgeText: '#EF4444',
    chipBg: '#F3F4F6',
    chipText: '#374151',
    statusBarStyle: 'dark-content',
  },
};

const darkTheme = {
  dark: true,
  colors: {
    // Ana renkler
    primary: '#FF6B6B',
    primaryLight: '#FF8E8E',
    primaryDark: '#E84545',
    secondary: '#4ECDC4',
    secondaryLight: '#7EDDD6',
    accent: '#FFE66D',

    // Arka planlar
    background: '#0F0F23',
    surface: '#1A1A2E',
    card: '#16213E',
    cardBorder: 'rgba(78, 205, 196, 0.15)',

    // Metin renkleri
    text: '#E8E8E8',
    textSecondary: '#9CA3AF',
    textTertiary: '#6B7280',
    textInverse: '#1A1A2E',

    // UI elementleri
    border: '#2D2D44',
    divider: '#1F1F35',
    icon: '#9CA3AF',
    iconActive: '#FF6B6B',

    // Durum renkleri
    success: '#34D399',
    warning: '#FBBF24',
    error: '#F87171',
    info: '#60A5FA',

    // Gölge
    shadow: 'rgba(0, 0, 0, 0.3)',
    shadowStrong: 'rgba(0, 0, 0, 0.5)',

    // Özel
    timerText: '#FF6B6B',
    timerActive: '#34D399',
    headerGradientStart: '#1A1A2E',
    headerGradientEnd: '#16213E',
    modalOverlay: 'rgba(0, 0, 0, 0.7)',
    modalBackground: '#1A1A2E',
    drawerBackground: '#0F0F23',
    drawerActiveItem: 'rgba(255, 107, 107, 0.15)',
    inputBackground: '#16213E',
    inputBorder: '#2D2D44',
    inputFocusBorder: '#FF6B6B',
    skeleton: '#1A1A2E',
    skeletonHighlight: '#2D2D44',
    tabActive: '#FF6B6B',
    tabInactive: 'rgba(255, 255, 255, 0.4)',
    badgeBg: 'rgba(239, 68, 68, 0.2)',
    badgeText: '#F87171',
    chipBg: '#1A1A2E',
    chipText: '#D1D5DB',
    statusBarStyle: 'light-content',
  },
};

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const [isDark, setIsDark] = useState(systemColorScheme === 'dark');

  useEffect(() => {
    setIsDark(systemColorScheme === 'dark');
  }, [systemColorScheme]);

  const toggleTheme = () => {
    setIsDark(prev => !prev);
  };

  const theme = useMemo(() => (isDark ? darkTheme : lightTheme), [isDark]);

  const value = useMemo(() => ({
    theme,
    isDark,
    toggleTheme,
    colors: theme.colors,
  }), [theme, isDark]);

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar
        barStyle={theme.colors.statusBarStyle}
        backgroundColor={theme.colors.background}
      />
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

export { lightTheme, darkTheme };


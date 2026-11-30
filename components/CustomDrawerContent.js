import React from 'react';
import { View, Text, TouchableOpacity, Switch, SafeAreaView } from 'react-native';
import { DrawerContentScrollView } from '@react-navigation/drawer';
import Icon from 'react-native-vector-icons/Feather';
import { useTheme } from '../constants/ThemeContext';
import { useAuth } from '../constants/AuthContext';
import { SIZES, SHADOWS } from '../constants/theme';
import { getAppVersion } from '../util/deviceInfo';

const CustomDrawerContent = (props) => {
  const { colors, isDark, toggleTheme } = useTheme();
  const { user, isAuthenticated, logout } = useAuth();
  const { state, navigation } = props;
  let appVersion = '0.0.0';

  try {
    appVersion = getAppVersion() || appVersion;
  } catch (error) {
    // Native module hiccup olmaması için güvenli fallback.
  }

  const menuItems = [
    {
      name: 'Home',
      label: 'Ana Sayfa',
      icon: 'home',
      description: 'Favori rutinleriniz',
    },
    {
      name: 'FullRoutine',
      label: 'Tüm Rutinler',
      icon: 'list',
      description: 'Kayıtlı tüm rutinler',
    },
    {
      name: 'AddRoutine',
      label: 'Yeni Rutin',
      icon: 'plus-circle',
      description: 'Yeni rutin oluştur',
    },
    {
      name: 'Pomodoro',
      label: 'Pomodoro',
      icon: 'target',
      description: 'Odaklanma seansları',
    },
    {
      name: 'Profile',
      label: 'Profil',
      icon: 'user',
      description: 'Hesap ayarlari',
    },
  ];

  const openAuthFlow = () => {
    const parent = navigation.getParent();
    if (parent) {
      parent.navigate('AuthEntry');
    } else {
      navigation.navigate('AuthEntry');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigation.closeDrawer();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.drawerBackground }}>
      <DrawerContentScrollView
        {...props}
        contentContainerStyle={{ paddingTop: 0 }}
      >
        {/* Profile / Branding Area */}
        <View style={{
          paddingHorizontal: 24,
          paddingTop: 20,
          paddingBottom: 28,
          borderBottomWidth: 1,
          borderBottomColor: colors.divider,
          marginBottom: 8,
        }}>
          <View style={{
            width: 60,
            height: 60,
            borderRadius: 20,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16,
            ...SHADOWS.medium,
          }}>
            <Icon name="clock" size={28} color="#FFFFFF" />
          </View>
          <Text style={{
            fontSize: SIZES.fontXxl,
            fontWeight: '800',
            color: colors.text,
            letterSpacing: -0.5,
          }}>
            UntilTime
          </Text>
          <Text style={{
            fontSize: SIZES.fontSm,
            color: colors.textSecondary,
            marginTop: 4,
          }}>
            Zamanınızı verimli kullanın ⏱️
          </Text>
        </View>

        {/* Menu Items */}
        <View style={{ paddingHorizontal: 12, paddingTop: 8 }}>
          {menuItems.map((item, index) => {
            const isActive = state.routes[state.index]?.name === item.name;
            return (
              <TouchableOpacity
                key={index}
                onPress={() => {
                  if (item.name === 'Profile' && !isAuthenticated) {
                    openAuthFlow();
                    return;
                  }
                  navigation.navigate(item.name);
                }}
                activeOpacity={0.7}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  borderRadius: SIZES.radiusMd,
                  backgroundColor: isActive ? colors.drawerActiveItem : 'transparent',
                  marginBottom: 4,
                }}
              >
                <View style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: isActive ? colors.primary : colors.chipBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 14,
                }}>
                  <Icon
                    name={item.icon}
                    size={20}
                    color={isActive ? '#FFFFFF' : colors.icon}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{
                    fontSize: SIZES.fontMd,
                    fontWeight: isActive ? '700' : '500',
                    color: isActive ? colors.primary : colors.text,
                  }}>
                    {item.label}
                  </Text>
                  <Text style={{
                    fontSize: SIZES.fontXs,
                    color: colors.textTertiary,
                    marginTop: 2,
                  }}>
                    {item.description}
                  </Text>
                </View>
                {isActive && (
                  <View style={{
                    width: 4,
                    height: 24,
                    borderRadius: 2,
                    backgroundColor: colors.primary,
                  }} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </DrawerContentScrollView>

      {/* Bottom Section - Theme Toggle */}
      <View style={{
        borderTopWidth: 1,
        borderTopColor: colors.divider,
        paddingHorizontal: 24,
        paddingVertical: 20,
      }}>
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: SIZES.radiusMd,
            padding: 14,
            marginBottom: 12,
            ...SHADOWS.small,
          }}
        >
          <Text style={{ color: colors.text, fontWeight: '700', marginBottom: 2 }}>
            {isAuthenticated ? `${user?.firstName || ''} ${user?.lastName || ''}`.trim() : 'Misafir Modu'}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: SIZES.fontXs, marginBottom: 10 }}>
            {isAuthenticated ? (user?.email || user?.phone || 'Giriş yapıldı') : 'Hesap olmadan uygulamayı kullanabilirsin.'}
          </Text>

          <TouchableOpacity
            onPress={isAuthenticated ? handleLogout : openAuthFlow}
            activeOpacity={0.7}
            style={{
              backgroundColor: isAuthenticated ? colors.error : colors.primary,
              borderRadius: SIZES.radiusSm,
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 10,
            }}
          >
            <Text style={{ color: colors.textInverse, fontWeight: '700' }}>
              {isAuthenticated ? 'Çıkış Yap' : 'Giriş Yap / Kayıt Ol'}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={toggleTheme}
          activeOpacity={0.7}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: colors.card,
            borderRadius: SIZES.radiusMd,
            padding: 16,
            ...SHADOWS.small,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Icon
              name={isDark ? 'moon' : 'sun'}
              size={20}
              color={isDark ? colors.accent : colors.primary}
            />
            <Text style={{
              fontSize: SIZES.fontMd,
              fontWeight: '600',
              color: colors.text,
              marginLeft: 12,
            }}>
              {isDark ? 'Koyu Tema' : 'Açık Tema'}
            </Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleTheme}
            trackColor={{
              false: colors.border,
              true: colors.primary,
            }}
            thumbColor={colors.textInverse}
          />
        </TouchableOpacity>

        <Text style={{
          fontSize: SIZES.fontXs,
          color: colors.textTertiary,
          textAlign: 'center',
          marginTop: 16,
        }}>
          UntilTime v{appVersion}
        </Text>
      </View>
    </SafeAreaView>
  );
};

export default CustomDrawerContent;


import React from "react";
import { Text, TouchableOpacity, View, Platform } from "react-native";
import Icon from "react-native-vector-icons/Feather";
import IconMaterial from "react-native-vector-icons/MaterialCommunityIcons";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES } from "../../constants/theme";

const Header = ({ title, goBack = false, navigation, rightAction, rightIcon }) => {
  const { colors, isDark, toggleTheme } = useTheme();

  return (
    <View style={{
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: Platform.OS === 'ios' ? 10 : 20,
      paddingBottom: 16,
      paddingHorizontal: 4,
    }}>
      {/* Sol taraf - Geri butonu veya Menü butonu */}
      <View style={{ width: 44, alignItems: 'flex-start' }}>
        {goBack ? (
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.08,
              shadowRadius: 4,
              elevation: 2,
            }}
          >
            <Icon name="arrow-left" size={22} color={colors.text} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => navigation.openDrawer()}
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.08,
              shadowRadius: 4,
              elevation: 2,
            }}
          >
            <Icon name="menu" size={22} color={colors.text} />
          </TouchableOpacity>
        )}
      </View>

      {/* Orta - Başlık */}
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={{
          fontSize: SIZES.fontXl,
          fontWeight: '700',
          color: colors.text,
          letterSpacing: 0.3,
        }}>
          {title}
        </Text>
      </View>

      {/* Sağ taraf - Tema değiştirme */}
      <View style={{ width: 44, alignItems: 'flex-end' }}>
        <TouchableOpacity
          onPress={rightAction || toggleTheme}
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: colors.surface,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.08,
            shadowRadius: 4,
            elevation: 2,
          }}
        >
          {rightIcon ? (
            <Icon name={rightIcon} size={20} color={colors.text} />
          ) : (
            <IconMaterial
              name={isDark ? 'weather-sunny' : 'weather-night'}
              size={22}
              color={isDark ? colors.accent : colors.secondary}
            />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default React.memo(Header);

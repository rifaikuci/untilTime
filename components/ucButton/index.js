import React, { useRef, useCallback } from "react";
import { TouchableOpacity, View, Text, Animated, ActivityIndicator } from "react-native";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES, SHADOWS } from "../../constants/theme";

const UcButton = ({
  title,
  handlePress,
  textStyle,
  contentStyle,
  variant = 'primary', // 'primary', 'secondary', 'danger', 'outline'
  loading = false,
  disabled = false,
  icon,
  accentColor,
}) => {
  const { colors } = useTheme();
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const resolvedAccentColor = accentColor || colors.primary;

  const getButtonStyle = useCallback(() => {
    const base = {
      borderRadius: SIZES.radiusMd,
      paddingVertical: 14,
      paddingHorizontal: 32,
      minWidth: SIZES.width / 2,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      ...SHADOWS.small,
    };

    switch (variant) {
      case 'secondary':
        return {
          ...base,
          backgroundColor: colors.surface,
          borderWidth: 1.5,
          borderColor: colors.border,
        };
      case 'danger':
        return {
          ...base,
          backgroundColor: colors.error,
        };
      case 'outline':
        return {
          ...base,
          backgroundColor: 'transparent',
          borderWidth: 1.5,
          borderColor: resolvedAccentColor,
        };
      default:
        return {
          ...base,
          backgroundColor: resolvedAccentColor,
        };
    }
  }, [variant, colors, resolvedAccentColor]);

  const getTextStyle = useCallback(() => {
    const base = {
      fontSize: SIZES.fontLg,
      fontWeight: '600',
      letterSpacing: 0.3,
    };

    switch (variant) {
      case 'secondary':
        return { ...base, color: colors.text };
      case 'outline':
        return { ...base, color: resolvedAccentColor };
      default:
        return { ...base, color: colors.textInverse };
    }
  }, [variant, colors, resolvedAccentColor]);

  const handlePressIn = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 0.95,
      useNativeDriver: true,
    }).start();
  }, []);

  const handlePressOut = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 3,
      useNativeDriver: true,
    }).start();
  }, []);

  return (
    <View style={{ alignItems: 'center', marginVertical: 8 }}>
      <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
        <TouchableOpacity
          style={[
            getButtonStyle(),
            disabled && { opacity: 0.5 },
            contentStyle,
          ]}
          onPress={handlePress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          disabled={disabled || loading}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator
              size="small"
              color={variant === 'secondary' || variant === 'outline' ? resolvedAccentColor : colors.textInverse}
            />
          ) : (
            <>
              {icon && <View style={{ marginRight: 8 }}>{icon}</View>}
              <Text style={[getTextStyle(), textStyle]}>
                {title}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

export default React.memo(UcButton);

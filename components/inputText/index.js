// InputText.js
import React, { useRef, useState, useCallback } from "react";
import { Text, TextInput, TouchableOpacity, Animated } from "react-native";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES } from "../../constants/theme";

const InputText = ({
  placeHolderText,
  textStyle,
  value,
  label,
  labelStyle,
  onChangeText,
  multiline = false,
  trimOnBlur = false,
  accentColor,
}) => {
  const { colors } = useTheme();
  const inputTextRef = useRef(null);
  const [isFocused, setIsFocused] = useState(false);
  const borderAnim = useRef(new Animated.Value(0)).current;
  const resolvedAccentColor = accentColor || colors.inputFocusBorder || colors.primary;

  const handleFocus = useCallback(() => {
    setIsFocused(true);
    Animated.timing(borderAnim, {
      toValue: 1,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, []);

  const handleBlur = useCallback(() => {
    if (trimOnBlur && typeof value === "string") {
      const trimmedValue = value.trim();
      if (trimmedValue !== value) {
        onChangeText(trimmedValue);
      }
    }

    setIsFocused(false);
    Animated.timing(borderAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [borderAnim, onChangeText, trimOnBlur, value]);

  const borderColor = borderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.inputBorder, resolvedAccentColor],
  });

  return (
    <TouchableOpacity
      activeOpacity={1}
      style={{ marginHorizontal: 16, marginBottom: 8 }}
      onPress={() => inputTextRef.current?.focus()}
    >
      {label ? (
        <Text style={[{
          fontSize: SIZES.fontSm,
          fontWeight: '600',
          color: isFocused ? resolvedAccentColor : colors.textSecondary,
          marginBottom: 8,
          letterSpacing: 0.3,
          textTransform: 'uppercase',
        }, labelStyle]}>
          {label}
        </Text>
      ) : null}

      <Animated.View style={{
        backgroundColor: colors.inputBackground,
        borderWidth: 1.5,
        borderColor: borderColor,
        borderRadius: SIZES.radiusMd,
        padding: 4,
      }}>
        <TextInput
          ref={inputTextRef}
          style={[{
            fontSize: SIZES.fontMd,
            color: colors.text,
            padding: 12,
            minHeight: multiline ? 100 : 44,
          }, textStyle]}
          placeholder={placeHolderText}
          placeholderTextColor={colors.textTertiary}
          value={value}
          onChangeText={onChangeText}
          onFocus={handleFocus}
          onBlur={handleBlur}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
        />
      </Animated.View>
    </TouchableOpacity>
  );
};

export default React.memo(InputText);

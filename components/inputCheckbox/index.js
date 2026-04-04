import React, { useState, useRef, useCallback, useEffect } from "react";
import { Text, TouchableOpacity, Animated } from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES } from "../../constants/theme";

const InputCheckbox = ({ label, onChange, labelStyle, value, accentColor }) => {
  const { colors } = useTheme();
  const [isChecked, setChecked] = useState(value);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const resolvedAccentColor = accentColor || colors.primary;

  useEffect(() => {
    setChecked(value);
  }, [value]);

  const handleToggle = useCallback(() => {
    const newValue = !isChecked;
    setChecked(newValue);

    // Bounce animation
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.8,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 3,
        useNativeDriver: true,
      }),
    ]).start();

    if (onChange) {
      onChange(newValue);
    }
  }, [isChecked, onChange]);

  return (
    <TouchableOpacity
      onPress={handleToggle}
      activeOpacity={0.7}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
      }}
    >
      <Animated.View
        style={{
          width: 24,
          height: 24,
          borderRadius: 8,
          borderWidth: 2,
          borderColor: isChecked ? resolvedAccentColor : colors.inputBorder,
          backgroundColor: isChecked ? resolvedAccentColor : 'transparent',
          marginRight: 12,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: scaleAnim }],
        }}
      >
        {isChecked && (
          <Icon name="check" size={16} color={colors.textInverse} />
        )}
      </Animated.View>
      <Text style={[{
        fontSize: SIZES.fontMd,
        color: colors.text,
        fontWeight: '500',
      }, labelStyle]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

export default React.memo(InputCheckbox);

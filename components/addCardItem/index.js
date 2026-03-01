import React from "react";
import { Text, TouchableOpacity, View, Animated } from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES, SHADOWS } from "../../constants/theme";

const AddCardItem = ({ title, handleAddItem }) => {
  const { colors } = useTheme();
  const scaleAnim = React.useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.97,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 3,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        onPress={handleAddItem}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.8}
        style={{
          backgroundColor: colors.card,
          borderRadius: SIZES.radiusLg,
          borderWidth: 2,
          borderColor: colors.border,
          borderStyle: 'dashed',
          marginVertical: 6,
          paddingVertical: 32,
          alignItems: 'center',
          justifyContent: 'center',
          ...SHADOWS.small,
          shadowColor: colors.shadow,
        }}
      >
        <View style={{
          width: 60,
          height: 60,
          borderRadius: 30,
          backgroundColor: colors.drawerActiveItem,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 12,
        }}>
          <Icon name="plus" size={28} color={colors.primary} />
        </View>
        <Text style={{
          fontSize: SIZES.fontMd,
          fontWeight: '600',
          color: colors.textSecondary,
          letterSpacing: 0.2,
        }}>
          {title}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

export default React.memo(AddCardItem);


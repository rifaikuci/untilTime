import React, { useState } from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import Icon from "react-native-vector-icons/AntDesign";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES, SHADOWS } from "../../constants/theme";
import { useAuth } from "../../constants/AuthContext";

const GoogleAuthButton = ({ onSuccess, onError }) => {
  const { colors } = useTheme();
  const { loginWithGoogle, isBusy } = useAuth();
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handlePress = async () => {
    setIsSigningIn(true);
    try {
      const result = await loginWithGoogle();
      if (result?.cancelled) return;
      if (!result?.success) {
        onError?.(result?.message || "Google ile giriş başarısız.");
        return;
      }
      onSuccess?.(result);
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={isSigningIn || isBusy}
      activeOpacity={0.8}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: SIZES.radiusMd,
        paddingVertical: 13,
        ...SHADOWS.small,
      }}
    >
      {isSigningIn ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Icon name="google" size={18} color="#DB4437" style={{ marginRight: 10 }} />
          <Text style={{ color: colors.text, fontWeight: "700" }}>Google ile devam et</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

export default GoogleAuthButton;

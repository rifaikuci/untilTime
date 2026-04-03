import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { useTheme } from "../../constants/ThemeContext";

const AuthHeader = ({ title, navigation }) => {
  const { colors } = useTheme();

  const handleBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    navigation?.navigate?.("Root");
  };

  return (
    <View style={{ flexDirection: "row", alignItems: "center", minHeight: 40, marginBottom: 16 }}>
      <TouchableOpacity
        onPress={handleBack}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={{ marginRight: 10 }}
      >
        <Icon name="arrow-left" size={22} color={colors.text} />
      </TouchableOpacity>
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700" }}>{title}</Text>
    </View>
  );
};

export default AuthHeader;


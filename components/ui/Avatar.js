import React, { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { T } from "./index";
import { useTheme } from "../../constants/ThemeContext";

// Profil fotoğrafı; yoksa ya da yüklenemezse adın baş harfleri.
export const initials = (user, fallback = "?") => {
  const text = `${(user?.firstName || "").trim().slice(0, 1)}${(user?.lastName || "").trim().slice(0, 1)}`;
  return (text || fallback).toLocaleUpperCase("tr");
};

const Avatar = ({ user, size = 52, fallback }) => {
  const { colors } = useTheme();
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [user?.avatar]);
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (user?.avatar && !broken) {
    return <Image source={{ uri: user.avatar }} onError={() => setBroken(true)} style={[box, { backgroundColor: colors.surface2 }]} accessibilityIgnoresInvertColors />;
  }
  return (
    <View style={[box, { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }]}>
      <T w="displaySemibold" s={size * 0.38} color="#fff">{initials(user, fallback)}</T>
    </View>
  );
};

export default Avatar;

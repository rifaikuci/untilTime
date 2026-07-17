import React, { useMemo, useState } from "react";
import { Alert, Modal, SafeAreaView, ScrollView, Text, TouchableOpacity, View } from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { Header } from "../../components";
import { useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { SHADOWS, SIZES } from "../../constants/theme";

const Profile = ({ navigation }) => {
  const { colors } = useTheme();
  const { user, isAuthenticated, deleteAccount, getDeleteAccountPreview, isBusy } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const [isPreparingDelete, setIsPreparingDelete] = useState(false);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
  const [deletePreview, setDeletePreview] = useState({
    routineCount: 0,
    routineTitles: [],
  });

  const displayName = useMemo(() => {
    const fullName = `${user?.firstName || ""} ${user?.lastName || ""}`.trim();
    if (fullName) return fullName;
    return "Kullanıcı";
  }, [user]);

  const menuItems = [
    { key: "notifications", label: "Bildirim Tercihleri", icon: "bell", description: "Yakında" },
    { key: "security", label: "Güvenlik", icon: "shield", description: "Yakında" },
    { key: "support", label: "Destek", icon: "help-circle", description: "Yakında" },
  ];

  const openAuthFlow = () => {
    const parent = navigation.getParent();
    if (parent) {
      parent.navigate("AuthEntry");
      return;
    }

    navigation.navigate("AuthEntry");
  };

  const handleDeleteAccount = async () => {
    if (!isAuthenticated) {
      Alert.alert("Uyarı", "Hesap silmek için önce giriş yapmalısınız.", [
        { text: "İptal", style: "cancel" },
        { text: "Giriş Yap", onPress: openAuthFlow },
      ]);
      return;
    }

    setIsPreparingDelete(true);
    try {
      const preview = await getDeleteAccountPreview();
      if (!preview?.success) {
        Alert.alert("Hata", preview?.message || "Silinecek rutin bilgileri alınamadı.");
        return;
      }

      setDeletePreview({
        routineCount: preview?.data?.routineCount || 0,
        routineTitles: preview?.data?.routineTitles || [],
      });
      setIsDeleteModalVisible(true);
    } finally {
      setIsPreparingDelete(false);
    }
  };

  const confirmDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      const result = await deleteAccount();
      if (!result?.success) {
        Alert.alert("Hata", result?.message || "Hesap silinemedi.");
        return;
      }

      setIsDeleteModalVisible(false);
      Alert.alert("Başarılı", "Hesabınız silindi.", [
        {
          text: "Tamam",
          onPress: () =>
            navigation.reset({
              index: 0,
              routes: [{ name: "Root" }],
            }),
        },
      ]);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1, paddingHorizontal: SIZES.baseContainerHorizontalMargin }}>
        <Header title="Profil" navigation={navigation} />

        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: SIZES.radiusLg,
            padding: 16,
            marginBottom: 14,
            borderWidth: 1,
            borderColor: colors.border,
            ...SHADOWS.small,
          }}
        >
          <Text style={{ color: colors.text, fontSize: SIZES.fontXl, fontWeight: "700" }}>{displayName}</Text>
          <Text style={{ color: colors.textSecondary, marginTop: 4 }}>
            {isAuthenticated ? user?.email || user?.phone || "Giriş yapıldı" : "Misafir modu"}
          </Text>
        </View>

        <View style={{ marginBottom: 20 }}>
          {menuItems.map((item) => (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.85}
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: colors.card,
                borderRadius: SIZES.radiusMd,
                borderWidth: 1,
                borderColor: colors.border,
                paddingVertical: 14,
                paddingHorizontal: 14,
                marginBottom: 8,
              }}
            >
              <Icon name={item.icon} size={18} color={colors.icon} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={{ color: colors.text, fontWeight: "600" }}>{item.label}</Text>
                <Text style={{ color: colors.textTertiary, fontSize: SIZES.fontXs, marginTop: 2 }}>
                  {item.description}
                </Text>
              </View>
              <Icon name="chevron-right" size={18} color={colors.icon} />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          onPress={handleDeleteAccount}
          disabled={isPreparingDelete || isDeleting || isBusy}
          activeOpacity={0.7}
          style={{
            marginTop: "auto",
            marginBottom: 24,
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: 8,
            opacity: isPreparingDelete || isDeleting || isBusy ? 0.5 : 1,
          }}
        >
          <Text
            style={{
              color: colors.textTertiary,
              fontSize: SIZES.fontSm,
              textDecorationLine: "underline",
            }}
          >
            {isPreparingDelete ? "Silinecek veriler kontrol ediliyor..." : (isDeleting ? "Hesap siliniyor..." : "Hesabımı Sil")}
          </Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={isDeleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsDeleteModalVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: colors.modalOverlay,
            justifyContent: "center",
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: SIZES.radiusLg,
              padding: 16,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: `${colors.error}20`,
                }}
              >
                <Icon name="alert-triangle" size={18} color={colors.error} />
              </View>
              <Text style={{ color: colors.text, fontSize: SIZES.fontLg, fontWeight: "700", marginLeft: 10 }}>
                Hesabı Silme Onayı
              </Text>
            </View>

            <Text style={{ color: colors.textSecondary, lineHeight: 20, marginBottom: 12 }}>
              Bu işlem geri alınamaz. Hesabınız ve aşağıdaki rutinler kalıcı olarak silinecektir.
            </Text>

            <View
              style={{
                backgroundColor: colors.chipBg,
                borderRadius: SIZES.radiusMd,
                paddingVertical: 10,
                paddingHorizontal: 12,
                marginBottom: 10,
              }}
            >
              <Text style={{ color: colors.text, fontWeight: "600" }}>
                Silinecek rutin sayısı: {deletePreview.routineCount}
              </Text>
            </View>

            {deletePreview.routineTitles.length > 0 ? (
              <ScrollView
                style={{ maxHeight: 140, marginBottom: 12 }}
                contentContainerStyle={{ paddingRight: 4 }}
                showsVerticalScrollIndicator={false}
              >
                {deletePreview.routineTitles.map((title, index) => (
                  <Text key={`${title}-${index}`} style={{ color: colors.textSecondary, marginBottom: 6 }}>
                    - {title}
                  </Text>
                ))}
              </ScrollView>
            ) : (
              <Text style={{ color: colors.textTertiary, marginBottom: 12 }}>
                Kayıtlı rutin bulunmuyor.
              </Text>
            )}

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: `${colors.warning}20`,
                borderRadius: SIZES.radiusMd,
                padding: 10,
                marginBottom: 14,
              }}
            >
              <Icon name="info" size={16} color={colors.warning} />
              <Text style={{ color: colors.textSecondary, marginLeft: 8, flex: 1, fontSize: SIZES.fontSm }}>
                Onay verdiğinizde hesap ve bağlı veriler geri getirilemez.
              </Text>
            </View>

            <View style={{ flexDirection: "row" }}>
              <TouchableOpacity
                onPress={() => setIsDeleteModalVisible(false)}
                style={{
                  flex: 1,
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: SIZES.radiusMd,
                  paddingVertical: 12,
                  alignItems: "center",
                  marginRight: 8,
                }}
                disabled={isDeleting}
              >
                <Text style={{ color: colors.text, fontWeight: "600" }}>Vazgeç</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={confirmDeleteAccount}
                style={{
                  flex: 1,
                  backgroundColor: colors.error,
                  borderRadius: SIZES.radiusMd,
                  paddingVertical: 12,
                  alignItems: "center",
                  marginLeft: 8,
                  opacity: isDeleting || isBusy ? 0.7 : 1,
                }}
                disabled={isDeleting || isBusy}
              >
                <Text style={{ color: colors.textInverse, fontWeight: "700" }}>
                  {isDeleting ? "Siliniyor..." : "Evet, Sil"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default Profile;


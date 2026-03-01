import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import Modal from "react-native-modal";
import Icon from "react-native-vector-icons/Feather";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES } from "../../constants/theme";

const ItemSettingsModal = ({
  isModalVisible,
  setModalVisible,
  handleDelete,
  handleMainPage,
  selectedItem,
  handleUpdate,
  navigation,
}) => {
  const { colors } = useTheme();

  const handleDetail = () => {
    navigation.navigate("DetailRoutine", { ...selectedItem });
    setModalVisible(false);
  };

  const menuItems = [
    {
      icon: 'edit-3',
      label: 'Düzenle',
      color: colors.text,
      onPress: () => handleUpdate(selectedItem),
    },
    {
      icon: 'bar-chart-2',
      label: 'Rutininizi İnceleyin',
      color: colors.text,
      onPress: handleDetail,
    },
    {
      icon: 'star',
      label: 'Ana Sayfaya Ekle/Kaldır',
      color: colors.text,
      onPress: () => handleMainPage(selectedItem.id),
    },
    {
      icon: 'trash-2',
      label: 'Rutini Sil',
      color: colors.error,
      onPress: () => handleDelete(selectedItem.id),
      destructive: true,
    },
  ];

  return (
    <Modal
      isVisible={isModalVisible}
      onBackdropPress={() => setModalVisible(false)}
      onSwipeComplete={() => setModalVisible(false)}
      swipeDirection={['down']}
      style={{
        justifyContent: 'flex-end',
        margin: 0,
      }}
      backdropOpacity={0.5}
      animationIn="slideInUp"
      animationOut="slideOutDown"
      useNativeDriverForBackdrop
    >
      <View style={{
        backgroundColor: colors.modalBackground,
        borderTopLeftRadius: SIZES.radiusXl,
        borderTopRightRadius: SIZES.radiusXl,
        paddingBottom: 40,
      }}>
        {/* Handle Bar */}
        <View style={{
          alignItems: 'center',
          paddingTop: 12,
          paddingBottom: 8,
        }}>
          <View style={{
            width: 40,
            height: 4,
            borderRadius: 2,
            backgroundColor: colors.border,
          }} />
        </View>

        {/* Title */}
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 24,
          paddingVertical: 16,
          borderBottomWidth: 1,
          borderBottomColor: colors.divider,
        }}>
          <Text style={{
            fontSize: SIZES.fontLg,
            fontWeight: '700',
            color: colors.text,
            flex: 1,
          }} numberOfLines={1}>
            {selectedItem ? selectedItem.title : ''}
          </Text>
          <TouchableOpacity
            onPress={() => setModalVisible(false)}
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              backgroundColor: colors.chipBg,
              alignItems: 'center',
              justifyContent: 'center',
              marginLeft: 12,
            }}
          >
            <Icon name="x" size={18} color={colors.icon} />
          </TouchableOpacity>
        </View>

        {/* Menu Items */}
        <View style={{ paddingTop: 8 }}>
          {menuItems.map((menuItem, index) => (
            <TouchableOpacity
              key={index}
              onPress={menuItem.onPress}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 24,
                paddingVertical: 16,
              }}
              activeOpacity={0.6}
            >
              <View style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: menuItem.destructive
                  ? colors.badgeBg
                  : colors.chipBg,
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 16,
              }}>
                <Icon
                  name={menuItem.icon}
                  size={20}
                  color={menuItem.color}
                />
              </View>
              <Text style={{
                fontSize: SIZES.fontMd,
                fontWeight: '500',
                color: menuItem.color,
              }}>
                {menuItem.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </Modal>
  );
};

export default React.memo(ItemSettingsModal);

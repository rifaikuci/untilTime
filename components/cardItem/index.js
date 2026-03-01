import React, { useEffect, useRef, useState, useCallback } from "react";
import { Text, TouchableOpacity, View, Animated } from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { showTimer } from "../../util/helper";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES, SHADOWS } from "../../constants/theme";
import { ItemSettingsModal } from "../index";

const CardItem = ({
  item,
  handleDelete,
  handleMainPage,
  isModalVisible,
  setModalVisible,
  selectedItem,
  handleUpdate,
  handlePlay,
  handleSave,
  navigation,
  settingsView = true,
  isDetail = false,
}) => {
  const { colors } = useTheme();
  const [timer, setTimer] = useState(item.totalSeconds || 0);
  const [timerString, setTimerString] = useState(showTimer(item.totalSeconds || 0));
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const intervalRef = useRef(null);

  // Pulse animation for active timers
  useEffect(() => {
    if (item.active) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.05,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [item.active]);

  // Timer logic - fixed to avoid re-render loop
  useEffect(() => {
    if (item.active) {
      intervalRef.current = setInterval(() => {
        setTimer((prev) => {
          const next = prev + 1;
          setTimerString(showTimer(next));
          return next;
        });
      }, 1000);
      return () => clearInterval(intervalRef.current);
    } else if (isDetail) {
      setTimerString(showTimer(timer));
    } else {
      setTimer(0);
      setTimerString(showTimer(0));
    }
  }, [item.active, isDetail]);

  const handlePressIn = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 0.97,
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
    <Animated.View
      style={{
        transform: [{ scale: scaleAnim }],
        backgroundColor: colors.card,
        borderRadius: SIZES.radiusLg,
        marginVertical: 6,
        borderLeftWidth: 4,
        borderLeftColor: item.active ? colors.timerActive : colors.primary,
        ...SHADOWS.medium,
        shadowColor: colors.shadow,
        overflow: 'hidden',
      }}
    >
      {isModalVisible && (
        <ItemSettingsModal
          navigation={navigation}
          handleDelete={handleDelete}
          handleMainPage={handleMainPage}
          handleUpdate={handleUpdate}
          isModalVisible={isModalVisible}
          setModalVisible={setModalVisible}
          selectedItem={selectedItem ? selectedItem.current : null}
        />
      )}

      {/* Header Bar */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 18,
        paddingBottom: 4,
      }}>
        <View style={{ flex: 1, marginRight: 12 }}>
          <Text style={{
            fontSize: SIZES.fontLg,
            fontWeight: '600',
            color: colors.text,
            letterSpacing: 0.2,
          }} numberOfLines={1}>
            {item.title}
          </Text>
          {item.active && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <View style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: colors.timerActive,
                marginRight: 6,
              }} />
              <Text style={{
                fontSize: SIZES.fontXs,
                color: colors.timerActive,
                fontWeight: '500',
              }}>
                Çalışıyor
              </Text>
            </View>
          )}
        </View>

        {settingsView && (
          <TouchableOpacity
            onPress={() => {
              selectedItem.current = item;
              setModalVisible(true);
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              backgroundColor: colors.chipBg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="more-vertical" size={18} color={colors.icon} />
          </TouchableOpacity>
        )}
      </View>

      {/* Timer Display */}
      <View style={{
        alignItems: 'center',
        paddingVertical: 16,
      }}>
        <Animated.Text style={{
          fontSize: isDetail ? SIZES.fontDisplay : 44,
          fontWeight: '300',
          color: item.active ? colors.timerActive : colors.timerText,
          fontVariant: ['tabular-nums'],
          letterSpacing: 2,
          transform: item.active ? [{ scale: pulseAnim }] : [],
        }}>
          {timerString}
        </Animated.Text>
      </View>

      {/* Action Buttons */}
      <View style={{
        flexDirection: 'row',
        justifyContent: 'center',
        paddingBottom: 18,
        gap: 16,
      }}>
        {!item.active ? (
          <TouchableOpacity
            onPress={() => handlePlay(item)}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              backgroundColor: colors.primary,
              alignItems: 'center',
              justifyContent: 'center',
              ...SHADOWS.small,
            }}
          >
            <Icon name="play" size={24} color={colors.textInverse} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => handleSave(item)}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              backgroundColor: colors.timerActive,
              alignItems: 'center',
              justifyContent: 'center',
              ...SHADOWS.small,
            }}
          >
            <Icon name="check" size={24} color={colors.textInverse} />
          </TouchableOpacity>
        )}
      </View>
    </Animated.View>
  );
};

export default React.memo(CardItem);

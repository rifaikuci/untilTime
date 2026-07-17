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
  const isActive = item?.active === true || item?.active === 1 || item?.active === "1";
  const emoji = (typeof item?.emoji === 'string' && item.emoji.trim()) ? item.emoji : '⏱️';
  const accentColor = item?.color ;
  // startedAtLocal biliniyorsa süre her zaman "şimdi - başlangıç" ile hesaplanır;
  // bu sayede ekranlar arası geçişte veya offline'da da doğru kalır (sunucuya bağlı değildir).
  const computeElapsed = useCallback(() => {
    if (isActive && item.startedAtLocal) {
      const diff = Math.floor((Date.now() - item.startedAtLocal) / 1000);
      return Math.max(0, Number(item.totalSeconds || 0) + diff);
    }
    return Number(item.totalSeconds || 0);
  }, [isActive, item.startedAtLocal, item.totalSeconds]);

  const [timer, setTimer] = useState(computeElapsed());
  const [timerString, setTimerString] = useState(showTimer(computeElapsed()));
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const intervalRef = useRef(null);

  // Pulse animation for active timers
  useEffect(() => {
    if (isActive) {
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
  }, [isActive]);

  // Timer logic - fixed to avoid re-render loop
  useEffect(() => {
    if (isActive) {
      const tick = () => {
        const next = computeElapsed();
        setTimer(next);
        setTimerString(showTimer(next));
      };
      tick();
      intervalRef.current = setInterval(tick, 1000);
      return () => clearInterval(intervalRef.current);
    } else if (isDetail) {
      setTimerString(showTimer(item.totalSeconds || 0));
      setTimer(item.totalSeconds || 0);
    } else {
      setTimer(0);
      setTimerString(showTimer(0));
    }
  }, [isActive, isDetail, item.startedAtLocal, item.totalSeconds]);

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
        borderLeftColor:   accentColor ,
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
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ fontSize: 20, marginRight: 8 }}>{emoji}</Text>
            <Text style={{
              flex: 1,
              fontSize: SIZES.fontLg,
              fontWeight: '600',
              color: colors.text,
              letterSpacing: 0.2,
            }} numberOfLines={1}>
              {item.title}
            </Text>
          </View>
          {isActive && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <View style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: accentColor,
                marginRight: 6,
              }} />
              <Text style={{
                fontSize: SIZES.fontXs,
                color: accentColor,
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
          color: accentColor,
          fontVariant: ['tabular-nums'],
          letterSpacing: 2,
          transform: isActive ? [{ scale: pulseAnim }] : [],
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
        {!isActive ? (
          <TouchableOpacity
            onPress={() => handlePlay(item)}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              backgroundColor: accentColor,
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
              backgroundColor: accentColor,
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

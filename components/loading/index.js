import React, { useEffect, useRef } from "react";
import { StatusBar, View, Animated, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../constants/ThemeContext";
import { SIZES } from "../../constants/theme";

const Loading = () => {
  const { colors } = useTheme();
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animate = (dot, delay) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(dot, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ])
      );
    };

    const anim1 = animate(dot1, 0);
    const anim2 = animate(dot2, 200);
    const anim3 = animate(dot3, 400);

    anim1.start();
    anim2.start();
    anim3.start();

    return () => {
      anim1.stop();
      anim2.stop();
      anim3.stop();
    };
  }, []);

  const renderDot = (animValue) => (
    <Animated.View
      style={{
        width: 14,
        height: 14,
        borderRadius: 7,
        backgroundColor: colors.primary,
        marginHorizontal: 6,
        transform: [{
          scale: animValue.interpolate({
            inputRange: [0, 1],
            outputRange: [1, 1.4],
          }),
        }],
        opacity: animValue.interpolate({
          inputRange: [0, 1],
          outputRange: [0.4, 1],
        }),
      }}
    />
  );

  return (
    <SafeAreaView style={{
      flex: 1,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
      paddingTop: StatusBar.currentHeight,
    }}>
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 24,
      }}>
        {renderDot(dot1)}
        {renderDot(dot2)}
        {renderDot(dot3)}
      </View>
      <Text style={{
        fontSize: SIZES.fontMd,
        color: colors.textSecondary,
        fontWeight: '500',
      }}>
        Yükleniyor...
      </Text>
    </SafeAreaView>
  );
};

export default React.memo(Loading);

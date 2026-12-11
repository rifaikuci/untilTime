import React, { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, View } from "react-native";
import { Icon, alpha } from "../../components/ui";
import { useTheme } from "../../constants/ThemeContext";
import { PHASES } from "../../util/pomodoroCore";
import { t } from "../../util/i18n";

// Tur akışı: odaklar ve aralarındaki molalar tek satırda; şu anki aşama vurgulanır, biten kısım dolar.
// Web'deki assets/js/cycle-flow.js ile aynı hesap ve görünüm (tam ekran sayfası doğrudan onu kullanır).
// Faz seçici gibi görünmesin diye düğme/sekme biçimi yoktur; yalnızca gösterir.
export const cycleNodes = (per, state) => {
  per = Math.max(1, Number(per) || 4);
  const pos = state ? (state.cycleIndex - 1) % per : -1;
  const onBreak = !!state && state.phase !== PHASES.WORK;
  const mark = state?.waiting ? "wait" : state?.pausedAt ? "paused" : "now";
  const items = [];
  for (let i = 0; i < per; i++) {
    const work = !state ? (i === 0 ? "next" : "todo") : i < pos || (onBreak && i === pos) ? "done" : i === pos ? mark : "todo";
    items.push({ kind: "work", status: work });
    const brk = !state ? "todo" : i < pos ? "done" : i === pos && onBreak ? mark : "todo";
    items.push({ kind: i === per - 1 ? "long" : "short", status: brk });
  }
  return { per, items, left: per - items.filter((x) => x.kind === "work" && x.status === "done").length };
};

const CURRENT = ["now", "paused", "wait"];
const ICONS = { short: "coffee-outline", long: "pine-tree" };

// Şu anki öğenin çevresinde yavaşça büyüyüp sönen hale (web: cf-pulse).
const Pulse = ({ size, color }) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return;
      loop = Animated.loop(Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1000, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 1000, useNativeDriver: true }),
      ]));
      loop.start();
    }).catch(() => {});
    return () => loop?.stop();
  }, [v]);
  return (
    <Animated.View pointerEvents="none" style={{ position: "absolute", width: size, height: size, borderRadius: size / 2, backgroundColor: color,
      transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }) }], opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0.35] }) }} />
  );
};

const CycleFlow = ({ per, state, color }) => {
  const { colors } = useTheme();
  const { items, left, per: n } = cycleNodes(per, state);
  const dense = n > 5;
  const soft = alpha(color, 0.16);
  const todo = alpha(colors.text3, 0.38);
  const linkTodo = alpha(colors.text3, 0.28);

  const node = (x) => {
    const current = CURRENT.includes(x.status);
    if (x.kind === "work") {
      if (current) {
        return (
          <View style={{ width: 26, height: 26, alignItems: "center", justifyContent: "center" }}>
            {x.status === "now" ? <Pulse size={18} color={soft} /> : null}
            <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: color, borderStyle: x.status === "wait" ? "dashed" : "solid", opacity: x.status === "paused" ? 0.7 : 1 }} />
          </View>
        );
      }
      return <View style={x.status === "next" ? { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: color } : { width: 12, height: 12, borderRadius: 6, backgroundColor: x.status === "done" ? color : todo }} />;
    }
    if (dense && x.kind === "short" && !current) {
      return <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: x.status === "done" ? alpha(color, 0.55) : alpha(colors.text3, 0.3) }} />;
    }
    if (current) {
      const wait = x.status === "wait";
      return (
        <View style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
          {x.status === "now" ? <Pulse size={32} color={soft} /> : null}
          <View style={{ width: wait ? 30 : 32, height: wait ? 30 : 32, borderRadius: 16, alignItems: "center", justifyContent: "center", opacity: x.status === "paused" ? 0.7 : 1,
            backgroundColor: wait ? "transparent" : color, borderWidth: wait ? 2 : 0, borderColor: color, borderStyle: "dashed" }}>
            <Icon name={ICONS[x.kind]} size={16} color={wait ? color : "#fff"} />
          </View>
        </View>
      );
    }
    const done = x.status === "done";
    return (
      <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: done ? soft : colors.surface2, borderWidth: 1, borderColor: done ? "transparent" : alpha(colors.text3, 0.3) }}>
        <Icon name={ICONS[x.kind]} size={13} color={done ? color : colors.text2} />
      </View>
    );
  };

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t("Uzun molaya {n} tur kaldı", { n: left })}
      style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", minHeight: 40, maxWidth: "100%" }}>
      {items.map((x, i) => (
        <React.Fragment key={i}>
          {i ? <View style={{ flexShrink: 1, flexBasis: dense ? 8 : 14, minWidth: 4, height: 2, borderRadius: 1, backgroundColor: x.status === "todo" || x.status === "next" ? linkTodo : alpha(color, 0.55) }} /> : null}
          {node(x)}
        </React.Fragment>
      ))}
    </View>
  );
};

export default CycleFlow;

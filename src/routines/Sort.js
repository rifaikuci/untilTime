import React, { useEffect, useRef, useState } from "react";
import { Animated, PanResponder, ScrollView, View } from "react-native";
import { Btn, Icon, T } from "../../components/ui";
import { useTheme } from "../../constants/ThemeContext";
import { routineStore } from "../../util/routineStore";
import { t } from "../../util/i18n";
import { EmojiBox, colorOf } from "./shared";

// Rutin sıralama: kısa satırlar tutamaçtan sürüklenir, bırakınca sıra kaydedilir (web'deki sürükle-bırak ile aynı sıra).
// Satırlar sabit yüksekliktedir ve yerleri translateY ile verilir; sürüklenen satır diğerlerinin üstünde parmağı izler.
const ROW = 64;
const STEP = ROW + 10;
const EDGE = 80; // listenin üst/alt kenarına bu kadar yaklaşınca kayar
const move = (list, from, to) => { const next = [...list]; next.splice(to, 0, next.splice(from, 1)[0]); return next; };

const Row = ({ r, index, total, y, dragging, handlers, onStep }) => {
  const { colors } = useTheme();
  const label = t("{title}: sırası {n}/{total}", { title: r.title, n: index + 1, total });
  return (
    <Animated.View style={{ position: "absolute", start: 0, end: 0, height: ROW, transform: [{ translateY: y }, { scale: dragging ? 1.02 : 1 }], zIndex: dragging ? 2 : 1, elevation: dragging ? 8 : 0, shadowColor: "#000", shadowOpacity: dragging ? 0.18 : 0, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, borderRadius: 18, backgroundColor: colors.surface }}>
      <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingStart: 14, borderRadius: 18, borderWidth: 1, borderColor: dragging ? colorOf(r) : colors.border }}>
        <EmojiBox routine={r} size={38} />
        <T w="displayMedium" s={16} numberOfLines={1} style={{ flex: 1 }}>{r.title}</T>
        <View {...handlers} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityHint={t("Sürükleyerek sırala")}
          accessibilityActions={[{ name: "decrement", label: t("Yukarı taşı") }, { name: "increment", label: t("Aşağı taşı") }]}
          onAccessibilityAction={(e) => onStep(e.nativeEvent.actionName === "increment" ? 1 : -1)}
          style={{ width: 56, height: ROW, alignItems: "center", justifyContent: "center" }}>
          <Icon name="drag-vertical" size={26} color={colors.text3} />
        </View>
      </View>
    </Animated.View>
  );
};

const RoutineSort = ({ routines, onDone }) => {
  const [order, setOrder] = useState(() => routines.map((r) => r.id));
  const [dragId, setDragId] = useState(null);
  const orderRef = useRef(order);
  const drag = useRef(null); // { id, startY, startScroll, dy, touchY, y }
  const ys = useRef(new Map()).current;
  const pans = useRef(new Map()).current;
  const scroll = useRef(null);
  const view = useRef({ offset: 0, top: 0, height: 0 });
  const box = useRef(null);
  const timer = useRef(null);

  const yOf = (id, index) => { if (!ys.has(id)) ys.set(id, new Animated.Value(index * STEP)); return ys.get(id); };
  const glide = (id, index) => Animated.spring(yOf(id, index), { toValue: index * STEP, useNativeDriver: false, speed: 24, bounciness: 0 }).start();
  const apply = (next, except) => {
    orderRef.current = next;
    setOrder(next);
    next.forEach((id, i) => { if (id !== except) glide(id, i); });
  };

  // Liste sürükleme sırasında değiştiyse (eşitleme, silme) bırakınca uyarlanır.
  const latest = useRef(routines);
  latest.current = routines;
  const adopt = () => {
    const ids = latest.current.map((r) => r.id);
    if (ids.join() !== orderRef.current.join()) apply(ids);
  };
  const key = routines.map((r) => r.id).join();
  useEffect(() => { if (!drag.current) adopt(); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { clearInterval(timer.current); if (drag.current) { drag.current = null; routineStore.setSorting(false); } }, []);

  const follow = () => {
    const d = drag.current;
    const last = (orderRef.current.length - 1) * STEP;
    d.y = Math.max(0, Math.min(last, d.startY + d.dy + view.current.offset - d.startScroll));
    yOf(d.id, 0).setValue(d.y);
    const from = orderRef.current.indexOf(d.id);
    const to = Math.round(d.y / STEP);
    if (from >= 0 && to !== from) apply(move(orderRef.current, from, to), d.id);
  };
  const autoScroll = () => {
    const d = drag.current;
    if (!d || !view.current.height) return;
    const at = d.touchY - view.current.top;
    const speed = at < EDGE ? at - EDGE : Math.max(0, at - (view.current.height - EDGE));
    const max = Math.max(0, orderRef.current.length * STEP + 32 - view.current.height);
    const next = Math.max(0, Math.min(max, view.current.offset + Math.max(-14, Math.min(14, speed / 5))));
    if (!speed || next === view.current.offset) return;
    view.current.offset = next;
    scroll.current?.scrollTo({ y: next, animated: false });
    follow();
  };
  const start = (id, touchY) => {
    if (drag.current) return;
    const startY = orderRef.current.indexOf(id) * STEP;
    yOf(id, 0).stopAnimation();
    drag.current = { id, startY, startScroll: view.current.offset, dy: 0, touchY, y: startY };
    box.current?.measureInWindow((x, y, w, h) => { view.current.top = y; view.current.height = h; });
    routineStore.setSorting(true);
    setDragId(id);
    timer.current = setInterval(autoScroll, 16);
  };
  const end = (id, commit) => {
    if (drag.current?.id !== id) return;
    clearInterval(timer.current);
    drag.current = null;
    setDragId(null);
    glide(id, orderRef.current.indexOf(id));
    if (commit) routineStore.reorder(orderRef.current);
    routineStore.setSorting(false);
    adopt();
  };
  const panOf = (id) => {
    if (!pans.has(id)) {
      pans.set(id, PanResponder.create({
        onStartShouldSetPanResponder: () => !drag.current,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (e) => start(id, e.nativeEvent.pageY),
        onPanResponderMove: (e, g) => {
          if (drag.current?.id !== id) return;
          drag.current.dy = g.dy;
          drag.current.touchY = g.moveY;
          follow();
        },
        onPanResponderRelease: () => end(id, true),
        onPanResponderTerminate: () => end(id, false),
      }));
    }
    return pans.get(id).panHandlers;
  };
  const step = (id, by) => {
    const from = orderRef.current.indexOf(id);
    const to = from + by;
    if (from < 0 || to < 0 || to >= orderRef.current.length) return;
    apply(move(orderRef.current, from, to));
    routineStore.reorder(orderRef.current);
  };

  const byId = new Map(routines.map((r) => [r.id, r]));
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 14 }}>
        <View style={{ flex: 1 }}>
          <T w="displaySemibold" s={24}>{t("Rutinleri sırala")}</T>
          <T c="text2" s={13.5}>{t("Tutamaçtan tutup sürükle.")}</T>
        </View>
        <Btn label={t("Bitti")} onPress={onDone} />
      </View>
      <View ref={box} collapsable={false} style={{ flex: 1 }}>
        <ScrollView ref={scroll} scrollEnabled={dragId === null} scrollEventThrottle={16} onScroll={(e) => { if (!drag.current) view.current.offset = e.nativeEvent.contentOffset.y; }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}>
          <View style={{ height: order.length * STEP }}>
            {/* Çizim sırası sabit kalır (kimliğe göre): sürüklenen satır ağaçta yer değiştirmesin, dokunma kopmasın. */}
            {routines.map((r) => r.id).sort((a, b) => (String(a) < String(b) ? -1 : 1)).map((id) => {
              const index = order.indexOf(id);
              return index < 0 ? null : <Row key={id} r={byId.get(id)} index={index} total={order.length} y={yOf(id, index)} dragging={dragId === id} handlers={panOf(id)} onStep={(by) => step(id, by)} />;
            })}
          </View>
        </ScrollView>
      </View>
    </View>
  );
};

export default RoutineSort;

import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { Chip, Icon, T } from "../../components/ui";
import { mix, useTheme } from "../../constants/ThemeContext";
import { PHASES, minutesForPhase } from "../../util/pomodoroCore";
import { pomodoroStore, remainingSeconds, usePomodoro } from "../../util/pomodoroStore";
import { t } from "../../util/i18n";
import { zenStore } from "../zen/zenStore";
import { TICK_SOUNDS } from "../zen/zenHtml";
import { confirmStop, toggleMain } from "./actions";

const R = 96;
const CIRC = 2 * Math.PI * R;
const two = (n) => String(n).padStart(2, "0");
const TABS = [[PHASES.WORK, "Odak"], [PHASES.SHORT_BREAK, "Kısa Mola"], [PHASES.LONG_BREAK, "Uzun Mola"]];
const NAMES = { WORK: "Odaklanma", SHORT_BREAK: "Kısa Mola", LONG_BREAK: "Uzun Mola" };

export const usePhaseColor = () => {
  const { colors } = useTheme();
  const { state } = usePomodoro();
  return { WORK: colors.primary, SHORT_BREAK: colors.short, LONG_BREAK: colors.long }[state?.phase || "WORK"];
};

const Side = ({ icon, label, onPress, disabled, danger }) => {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: "center", gap: 8, width: 72, opacity: disabled ? 0.35 : 1 }}>
      <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
        style={({ pressed }) => ({ width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? colors.surface2 : colors.surface, borderWidth: 1, borderColor: colors.border })}>
        <Icon name={icon} size={24} color={danger ? colors.danger : colors.text2} />
      </Pressable>
      <T w="medium" s={12} c="text3" numberOfLines={1}>{label}</T>
    </View>
  );
};

const Pill = ({ icon, label, value, on, onPress, color }) => {
  const { colors } = useTheme();
  const c = on ? color : colors.text2;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: on ? color : colors.border, backgroundColor: colors.surface2 }}>
      <Icon name={icon} size={16} color={c} /><T w="medium" s={13} color={c}>{label}</T>{value ? <T w="medium" s={13} color={on ? color : colors.text3}>{value}</T> : null}
    </Pressable>
  );
};

const FocusCard = ({ routines, onSettings }) => {
  const { colors, isDark } = useTheme();
  const { state, settings, busy, selectedRoutineId, prefs } = usePomodoro();
  const phaseColor = usePhaseColor();
  const { width } = useWindowDimensions();
  const [, tick] = useState(0);
  const ticking = !!state && !state.waiting && !state.pausedAt;

  useEffect(() => {
    if (!ticking) return undefined;
    const id = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [ticking]);

  const phase = state?.phase || PHASES.WORK;
  const waiting = !!state?.waiting;
  const paused = !!state?.pausedAt;
  const total = state && !waiting ? Math.max(1, Math.round((state.endsAt - state.startedAt - (state.pausedMs || 0)) / 1000)) : minutesForPhase(phase, settings) * 60;
  const left = state && !waiting ? remainingSeconds(state) : total;
  const label = !state ? t("Hazır mısın?")
    : waiting ? t("Sırada: {phase}", { phase: t(NAMES[phase]) })
    : paused ? t("Duraklatıldı · Tur {n}", { n: state.cycleIndex })
    : t("{phase} · Tur {n}", { phase: t(NAMES[phase]), n: state.cycleIndex });

  const perCycle = Number((state?.settings || settings).sessionsBeforeLongBreak) || 4;
  const pos = state ? (state.cycleIndex - 1) % perCycle : -1;
  const done = !state ? 0 : phase === PHASES.WORK ? pos : pos + 1;

  const rid = state ? state.routineId ?? state.linkedRoutineId : selectedRoutineId;
  const routine = rid ? routines.find((r) => String(r.id) === String(rid)) : null;
  const sub = state && phase !== PHASES.WORK ? `${phase === PHASES.LONG_BREAK ? "🌿" : "☕"}  ${t("Ekrandan uzaklaş, esne")}` : routine ? `${routine.emoji || "⏱️"}  ${routine.title}` : "";
  const ring = Math.min(320, width * 0.78);
  const mainLabel = !state || waiting ? t("Başlat") : paused ? t("Devam et") : t("Duraklat");

  const onMain = toggleMain;
  const onStop = () => confirmStop(routines);

  return (
    <View style={{ borderRadius: 32, overflow: "hidden", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingTop: 22, paddingBottom: 22, alignItems: "center" }}>
      <Svg style={{ position: "absolute", top: 0, left: 0, right: 0, height: 360 }} width="100%" height={360}>
        <Defs><RadialGradient id="glow" cx="50%" cy="0%" rx="75%" ry="80%"><Stop offset="0" stopColor={phaseColor} stopOpacity={isDark ? 0.2 : 0.14} /><Stop offset="1" stopColor={phaseColor} stopOpacity={0} /></RadialGradient></Defs>
        <Rect width="100%" height="360" fill="url(#glow)" />
      </Svg>

      <View style={{ flexDirection: "row", gap: 4, padding: 5, borderRadius: 999, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border }}>
        {TABS.map(([key, name]) => {
          const on = key === phase;
          return (
            <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 999, backgroundColor: on ? phaseColor : "transparent" }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: on ? "#fff" : colors.text3 }} />
              <T w="medium" s={12.5} color={on ? "#fff" : colors.text3}>{t(name)}</T>
            </View>
          );
        })}
      </View>

      <View style={{ width: ring, height: ring, marginTop: 24, marginBottom: 14, alignItems: "center", justifyContent: "center" }}>
        <Svg width={ring} height={ring} viewBox="0 0 220 220" style={{ position: "absolute" }}>
          <Defs><RadialGradient id="center" cx="35%" cy="30%" r="80%"><Stop offset="0" stopColor={colors.surface} /><Stop offset="1" stopColor={colors.surface2} /></RadialGradient></Defs>
          <Circle cx="110" cy="110" r="79" fill="url(#center)" />
          <Circle cx="110" cy="110" r={R} fill="none" stroke={colors.ringTrack} strokeWidth={2} />
          <Circle cx="110" cy="110" r="87" fill="none" stroke={colors.text3} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="1 13.6" />
          <Circle cx="110" cy="110" r={R} fill="none" stroke={phaseColor} strokeWidth={4} strokeLinecap="round" strokeOpacity={paused ? 0.55 : 1}
            strokeDasharray={`${CIRC}`} strokeDashoffset={CIRC * (1 - left / total)} transform="rotate(-90 110 110)" />
        </Svg>
        <T w="medium" s={12} color={phaseColor} style={{ letterSpacing: 0.8, maxWidth: ring * 0.6, textAlign: "center" }} numberOfLines={1} adjustsFontSizeToFit>{label.toLocaleUpperCase(undefined)}</T>
        <T w="displayLight" s={ring * 0.215} accessibilityRole="timer" style={{ fontVariant: ["tabular-nums"], letterSpacing: -1.5, lineHeight: ring * 0.26, writingDirection: "ltr" }}>{`${two(Math.floor(left / 60))}:${two(left % 60)}`}</T>
        <T s={13} c="text2" numberOfLines={1} style={{ maxWidth: ring * 0.54, minHeight: 20 }}>{sub}</T>
      </View>

      <View style={{ flexDirection: "row", gap: 10, alignItems: "center", minHeight: 16, marginBottom: 20 }} accessibilityLabel={t("Uzun molaya {n} tur kaldı", { n: perCycle - done })}>
        {Array.from({ length: perCycle }, (_, i) => {
          const current = state && phase === PHASES.WORK && i === pos;
          return <View key={i} style={current
            ? { width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: phaseColor }
            : { width: 12, height: 12, borderRadius: 6, backgroundColor: i < done ? phaseColor : colors.surface3 }} />;
        })}
      </View>

      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <View style={{ paddingTop: 14 }}>
          {state ? <Side icon="stop" label={t("Bitir")} onPress={onStop} disabled={busy} danger /> : <Side icon="tune-variant" label={t("Ayarlar")} onPress={onSettings} disabled={busy} />}
        </View>
        <View style={{ alignItems: "center", gap: 8, width: 96 }}>
          <Pressable onPress={onMain} disabled={busy} accessibilityRole="button" accessibilityLabel={mainLabel}
            style={({ pressed }) => ({ width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.95 : 1 }], shadowColor: phaseColor, shadowOpacity: 0.45, shadowRadius: 15, shadowOffset: { width: 0, height: 10 }, backgroundColor: phaseColor, elevation: 6 })}>
            <Svg width={84} height={84} style={{ position: "absolute" }}>
              <Defs><LinearGradient id="btn" x1="0.1" y1="0" x2="0.9" y2="1"><Stop offset="0" stopColor={mix(phaseColor, 0.75, "#FFFFFF")} /><Stop offset="1" stopColor={phaseColor} /></LinearGradient></Defs>
              <Circle cx="42" cy="42" r="42" fill="url(#btn)" />
            </Svg>
            {busy ? <ActivityIndicator color="#fff" /> : <Icon name={ticking ? "pause" : "play"} size={42} color="#fff" />}
          </Pressable>
          <T w="medium" s={12} c="text3">{mainLabel}</T>
        </View>
        <View style={{ paddingTop: 14 }}><Side icon="skip-next" label={t("Atla")} onPress={() => pomodoroStore.skip()} disabled={!state || busy} /></View>
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 18, paddingHorizontal: 12 }}>
        <Pill icon={prefs.tick ? "volume-high" : "volume-off"} label={t("Tik-tak")} value={prefs.tick ? t("Açık") : t("Kapalı")} on={prefs.tick} color={phaseColor} onPress={() => pomodoroStore.setPref("tick", !prefs.tick)} />
        <Pill icon="music-note-outline" label={t((TICK_SOUNDS.find(([k]) => k === prefs.tickSound) || TICK_SOUNDS[0])[1])} onPress={onSettings} />
        <Pill icon="arrow-expand-all" label={t("Tam ekran")} onPress={() => zenStore.open()} />
      </View>

      <View style={{ alignSelf: "stretch", marginTop: 24 }}>
        <T w="medium" s={15} style={{ paddingHorizontal: 20, marginBottom: 10 }}>{t("Bir rutine bağla")} <T s={14} c="text2">{t("(isteğe bağlı)")}</T></T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          <Chip active={!rid} color={phaseColor} disabled={!!state} onPress={() => pomodoroStore.selectRoutine(null)}>
            <Icon name="bullseye" size={16} color={!rid ? "#fff" : colors.text2} /><T w="medium" s={13.5} color={!rid ? "#fff" : colors.text2}>{t("Bağımsız")}</T>
          </Chip>
          {routines.map((r) => {
            const on = String(r.id) === String(rid);
            return (
              <Chip key={r.id} active={on} color={phaseColor} disabled={!!state} onPress={() => pomodoroStore.selectRoutine(Number(r.id))}>
                <T s={15}>{r.emoji || "⏱️"}</T><T w="medium" s={13.5} color={on ? "#fff" : colors.text2}>{r.title}</T>
              </Chip>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
};

export default FocusCard;

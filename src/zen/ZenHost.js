import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BackHandler, DeviceEventEmitter, Linking, StatusBar, StyleSheet, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { WebView } from "react-native-webview";
import { useTheme } from "../../constants/ThemeContext";
import { PHASES } from "../../util/pomodoroCore";
import { pomodoroStore, usePomodoro } from "../../util/pomodoroStore";
import { toast } from "../../util/toast";
import { getLang, subscribeLang, t } from "../../util/i18n";
import { confirmStop, toggleMain } from "../pomodoro/actions";
import html from "./zenHtml";
import { useZen, zenStore } from "./zenStore";

const SAVED_KEY = "@untiltime/zen";
// Kullanıcının yüklediği arka planlar bu adresin yerel deposunda (IndexedDB) kalır; sunucuya gitmez.
const ORIGIN = "https://untiltime.app/";
const js = (v) => JSON.stringify(v).replace(/[<\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);

// Tam ekran odak modu + tik-tak. Web'deki sahneler ve sesler tek bir WebView'da çalışır; yalnızca gerektiğinde açılır
// (tam ekran açıkken, tik-tak çalarken ya da ses önizlenirken), kapalıyken görünmez.
const ZenHost = () => {
  const { accent, setForceDark } = useTheme();
  const { state, settings, prefs, busy } = usePomodoro();
  const { open, countdown, preview, routines } = useZen();
  const lang = useSyncExternalStore(subscribeLang, getLang);
  const ref = useRef(null);
  const [saved, setSaved] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => { AsyncStorage.getItem(SAVED_KEY).then((raw) => setSaved(raw ? JSON.parse(raw) : {})).catch(() => setSaved({})); }, []);

  const ticking = !!prefs.tick && !!state && !state.waiting && !state.pausedAt && state.phase === PHASES.WORK;
  const mounted = !!saved && (open || ticking || !!preview);
  const run = useCallback((code) => ref.current?.injectJavaScript(`try{${code}}catch(e){ReactNativeWebView.postMessage(JSON.stringify({type:'error',message:String(e)}))};true;`), []);

  useEffect(() => { setForceDark(open); }, [open, setForceDark]);
  useEffect(() => { if (!mounted) setReady(false); }, [mounted]);
  useEffect(() => { setReady(false); }, [lang]);
  useEffect(() => {
    if (!ready) return;
    const rid = state?.routineId ?? state?.linkedRoutineId;
    const routine = rid ? routines.find((r) => String(r.id) === String(rid)) : null;
    const sub = state && state.phase !== PHASES.WORK ? `${state.phase === PHASES.LONG_BREAK ? "🌿" : "☕"} ${t("Ekrandan uzaklaş, esne")}` : routine ? `${routine.emoji || "⏱️"} ${routine.title}` : "";
    run(`UTApp.update(${js({ state, settings, prefs, busy, sub, accent })})`);
  }, [ready, state, settings, prefs, busy, routines, accent, run]);
  useEffect(() => { if (ready) run(`UTApp.setCountdown(${js(countdown)})`); }, [ready, countdown, run]);
  useEffect(() => { if (ready) run(`UTApp.setOpen(${open})`); }, [ready, open, run]);
  useEffect(() => {
    if (!preview) return undefined;
    if (ready) run(`UTApp.preview(${js(preview.sound)},${Number(preview.volume)})`);
    const id = setTimeout(zenStore.clearPreview, 6000);
    return () => clearTimeout(id);
  }, [ready, preview, run]);
  useEffect(() => {
    if (!open) return undefined;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { zenStore.close(); return true; });
    return () => sub.remove();
  }, [open]);

  const onMessage = ({ nativeEvent }) => {
    let m;
    try { m = JSON.parse(nativeEvent.data); } catch (e) { return; }
    switch (m.type) {
      case "ready": setReady(true); break;
      case "close": zenStore.close(); break;
      case "step": DeviceEventEmitter.emit("countdownStep", m.dir); break;
      case "main": toggleMain(); break;
      case "skip": pomodoroStore.skip(); break;
      case "stop": confirmStop(routines); break;
      case "settings": zenStore.close(); DeviceEventEmitter.emit("openPomodoroSettings"); break;
      case "pref": if (["tick", "tickSound", "tickVolume"].includes(m.key)) pomodoroStore.setPref(m.key, m.value); break;
      case "save": AsyncStorage.setItem(SAVED_KEY, JSON.stringify(m.saved)).catch(() => {}); latestSaved.current = m.saved; break;
      case "toast": toast(m.message, "info"); break;
      case "error": console.warn("zen:", m.message); break;
      case "diag": console.log("zen diag", nativeEvent.data); break;
      default:
    }
  };

  // Kayıtlı seçim sayfa açılırken verilir; açıkken değişmesi sayfayı yeniden yüklememeli.
  const latestSaved = useRef(null);
  const source = useRef({ key: null, value: null });
  if (mounted && source.current.key !== lang) {
    source.current = { key: lang, value: { html: html.replace("__BOOT__", () => `var LANG=${js(lang)},SAVED=${js(latestSaved.current || saved)}`), baseUrl: ORIGIN } };
  }
  if (!mounted && source.current.key) source.current = { key: null, value: null };

  if (!mounted) return null;
  return (
    <View style={open ? styles.full : styles.hidden} pointerEvents={open ? "auto" : "none"} accessibilityElementsHidden={!open} importantForAccessibility={open ? "auto" : "no-hide-descendants"}>
      {open ? <StatusBar hidden barStyle="light-content" /> : null}
      <WebView
        key={lang}
        ref={ref}
        source={source.current.value}
        originWhitelist={["*"]}
        onMessage={onMessage}
        style={styles.web}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        contentInsetAdjustmentBehavior="never"
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        domStorageEnabled
        setSupportMultipleWindows={false}
        onContentProcessDidTerminate={() => { setReady(false); ref.current?.reload(); }}
        onShouldStartLoadWithRequest={(req) => {
          // Sayfa yerinde kalır; kaynak bağlantıları (Unsplash, Mixkit) tarayıcıda açılır.
          if (req.url === ORIGIN || req.url.startsWith("about:") || req.url.startsWith("data:") || req.url.startsWith("blob:") || req.isTopFrame === false) return true;
          Linking.openURL(req.url).catch(() => {});
          return false;
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  full: { ...StyleSheet.absoluteFillObject, zIndex: 100, elevation: 100, backgroundColor: "#050712" },
  hidden: { position: "absolute", width: 1, height: 1, left: 0, bottom: 0, opacity: 0.01 },
  web: { flex: 1, backgroundColor: "#050712" },
});

export default ZenHost;

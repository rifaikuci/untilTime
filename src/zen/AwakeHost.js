import React from "react";
import KeepAwake from "@sayem314/react-native-keep-awake";
import { usePomodoro } from "../../util/pomodoroStore";
import { useZen } from "./zenStore";

// Ekranın kilitlenmesini tek yerden engeller: tam ekran açıkken ya da ayar açık ve sayaç çalışırken.
const AwakeHost = () => {
  const { state, prefs } = usePomodoro();
  const { open } = useZen();
  const ticking = !!state && !state.waiting && !state.pausedAt;
  return open || (prefs.keepAwake && ticking) ? <KeepAwake /> : null;
};

export default AwakeHost;

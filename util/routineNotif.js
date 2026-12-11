import AsyncStorage from "@react-native-async-storage/async-storage";

// Rutin kronometresi kilit ekranında / bildirimde gösterilsin mi? Rutin başına, yalnızca bu cihazda.
// Varsayılan açık: yalnızca kapatılan rutinlerin id'leri saklanır.
const KEY = "@untiltime/routine_notif_off";
let off = new Set();

const save = () => AsyncStorage.setItem(KEY, JSON.stringify([...off])).catch(() => {});

export const routineNotif = {
  load: async () => {
    try {
      const saved = await AsyncStorage.getItem(KEY);
      off = new Set(saved ? JSON.parse(saved).map(String) : []);
    } catch (error) {
      off = new Set();
    }
  },
  shows: (id) => !off.has(String(id)),
  set: (id, on) => {
    const key = String(id);
    if (on === !off.has(key)) return;
    if (on) off.delete(key); else off.add(key);
    save();
  },
  forget: (id) => { if (off.delete(String(id))) save(); },
};

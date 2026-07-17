// Basit, kriptografik olmayan yerel kimlik üretici.
// Sunucuya gitmeyen, sadece cihaz içi offline kuyruk/placeholder id'leri için kullanılır
// (react-native-get-random-values polyfill'i gerektiren `uuid` paketine ihtiyaç duymadan).
export const generateLocalId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

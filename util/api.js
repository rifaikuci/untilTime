import createWebClient from "../webClient";
import { enqueueAction, getPendingQueueCount, isRetryableError, syncPendingData } from "./syncService";
import { t } from "./i18n";

// Doğrudan istek. Hata nesnesi: offline (sunucuya ulaşılamadı), message (kullanıcıya gösterilebilir).
export const post = async (method, payload = {}) => {
  try {
    const client = await createWebClient();
    const { data } = await client.post("", { method, ...payload });
    if (data === null || typeof data !== "object") throw Object.assign(new Error("bad body"), { response: { status: 502 } });
    return data;
  } catch (error) {
    const offline = isRetryableError(error) && error.response?.status !== 401;
    throw Object.assign(new Error(error.response?.data?.message || (offline ? t("İnternet bağlantınızı kontrol edin.") : t("Bir hata oluştu, lütfen tekrar deneyin."))), { offline, retryable: isRetryableError(error) });
  }
};

// Yazma isteği. Sıra korunur: kuyrukta bekleyen varken yeni istek onu geçemez.
// Ulaşılamazsa kuyruğa girer ve { success: true, queued: true } döner.
export const send = async (method, payload = {}) => {
  if (await getPendingQueueCount()) await syncPendingData();
  if (!(await getPendingQueueCount())) {
    try {
      return await post(method, payload);
    } catch (error) {
      if (!error.retryable) throw error;
    }
  }
  await enqueueAction(method, payload);
  return { success: true, queued: true };
};

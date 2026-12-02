import createWebClient from "../webClient";
import { t } from "./i18n";

// Alan kontrolleri ekranda (src/auth) yapılır; burada yalnızca API çağrısı ve hata metni toparlanır.
// API'nin "code" alanı (notRegistered, googleOnly, alreadyRegistered...) korunur: ekran buna göre yönlendirir.
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

const callBackend = async (method, payload) => {
  const webClient = await createWebClient();
  const response = await webClient.post("", { method, ...payload });
  return response?.data || {};
};

const extractBackendErrorMessage = (error, fallback = t("İnternet bağlantınızı kontrol edin.")) => {
  const responseData = error?.response?.data;
  if (typeof responseData === "string" && responseData.trim() && !responseData.trim().startsWith("<")) return responseData;
  if (responseData?.message) return responseData.message;
  if (responseData?.error) return responseData.error;
  return fallback;
};

const request = async (method, payload, failText) => {
  try {
    const data = await callBackend(method, payload);
    if (data?.success) return data;
    return { ...data, success: false, message: data?.message || data?.error || failText };
  } catch (error) {
    console.error(`${method} failed:`, error?.response?.status, error?.response?.data || error?.message);
    const body = error?.response?.data;
    return { ...(body && typeof body === "object" ? body : {}), success: false, message: extractBackendErrorMessage(error) };
  }
};

export const registerUser = async (payload) => {
  await delay();
  return request("authRegister", payload, t("Kayıt başarısız."));
};

export const loginUser = async (payload) => {
  await delay();
  return request("authLogin", payload, t("Giriş başarısız."));
};

// mode: "login" → hesap yoksa açılmaz (code: notRegistered); "register" → yoksa açılır.
export const loginWithGoogleIdToken = async (idToken, mode) => {
  await delay();
  return request("authGoogleLogin", { idToken, mode }, t("Google ile giriş başarısız."));
};

export const forgotPassword = async (payload) => {
  await delay();
  return request("authForgotPassword", payload, t("İşlem başarısız."));
};

// Hesap silme: onay için hesabın e-postası yeniden yazılır (sunucu karşılaştırır).
export const deleteAccount = (confirmEmail) => request("authDeleteAccount", { confirmEmail }, t("Hesap silinemedi."));

// Profil: güncel hesap bilgisi, profil fotoğrafı ve doğrulama e-postası.
export const fetchMe = () => request("authMe", {}, t("Bir hata oluştu, lütfen tekrar deneyin."));
export const setAvatar = (image) => request("authSetAvatar", { image }, t("Fotoğraf kaydedilemedi. Lütfen tekrar dene."));
export const removeAvatar = () => request("authRemoveAvatar", {}, t("Bir hata oluştu, lütfen tekrar deneyin."));
export const resendVerification = () => request("authResendVerification", {}, t("E-posta şu an gönderilemedi. Lütfen biraz sonra tekrar dene."));

export const logoutUser = async () => {
  try { await callBackend("authLogout", {}); } catch (error) { /* bağlantı yoksa yalnızca bu cihazda kapanır */ }
};

import createWebClient from "../webClient";
import {
  isEmailLike,
  isStrongPassword,
  isValidEmail,
  isValidTRPhone,
} from "./validation";

const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

const validateRegistrationPayload = ({
  firstName,
  lastName,
  email,
  phone,
  password,
  confirmPassword,
  acceptedKvkk,
  acceptedPrivacy,
}) => {
  if (!firstName?.trim() || !lastName?.trim()) {
    return "Ad ve soyad zorunludur.";
  }

  if (!isValidEmail(email)) {
    return "Geçerli bir e-posta adresi giriniz.";
  }

  if (!isValidTRPhone(phone)) {
    return "Telefon formatı 0XXXXXXXXXX olmalıdır.";
  }

  if (!isStrongPassword(password)) {
    return "Şifre en az 8 karakter, bir büyük, bir küçük, bir sayı ve bir özel karakter içermelidir.";
  }

  if (confirmPassword !== undefined && password !== confirmPassword) {
    return "Sifre tekrari sifre ile ayni olmalidir.";
  }

  if (!acceptedKvkk) {
    return "KVKK metni kabul edilmelidir.";
  }

  if (!acceptedPrivacy) {
    return "Gizlilik sozlesmesi kabul edilmelidir.";
  }

  return "";
};

const callBackend = async (method, payload) => {
  const webClient = await createWebClient();
  const response = await webClient.post("", { method, ...payload });
  return response?.data || {};
};

const extractBackendErrorMessage = (error, fallback = "Backend baglantisi basarisiz. Sunucu adresini kontrol edin.") => {
  const responseData = error?.response?.data;
  if (typeof responseData === "string" && responseData.trim()) return responseData;
  if (responseData?.message) return responseData.message;
  if (responseData?.error) return responseData.error;
  return fallback;
};

export const registerUser = async (payload) => {
  await delay();

  const message = validateRegistrationPayload(payload);
  if (message) return { success: false, message };

  try {
    const data = await callBackend("authRegister", payload);
    if (data?.success) return data;
    return { success: false, message: data?.message || data?.error || "Kayıt başarısız." };
  } catch (error) {
    console.error("authRegister failed:", error?.response?.status, error?.response?.data || error?.message);
    return { success: false, message: extractBackendErrorMessage(error) };
  }
};

export const loginUser = async (payload) => {
  await delay();

  const identifier = payload.identifier?.trim() || "";
  if (!identifier) return { success: false, message: "E-posta veya telefon zorunlu." };

  if (isEmailLike(identifier) && !isValidEmail(identifier)) {
    return { success: false, message: "E-posta formatı geçersiz." };
  }

  if (!isEmailLike(identifier) && !isValidTRPhone(identifier)) {
    return { success: false, message: "Telefon formatı 0XXXXXXXXXX olmalıdır." };
  }

  if (!payload.password) return { success: false, message: "Şifre zorunlu." };

  try {
    const data = await callBackend("authLogin", payload);
    if (data?.success) return data;
    return { success: false, message: data?.message || data?.error || "Giriş başarısız." };
  } catch (error) {
    console.error("authLogin failed:", error?.response?.status, error?.response?.data || error?.message);
    return { success: false, message: extractBackendErrorMessage(error) };
  }
};

export const forgotPassword = async (payload) => {
  await delay();

  try {
    const data = await callBackend("authForgotPassword", payload);
    if (data?.success) return data;
    return { success: false, message: data?.message || data?.error || "İşlem başarısız." };
  } catch (error) {
    console.error("authForgotPassword failed:", error?.response?.status, error?.response?.data || error?.message);
    return { success: false, message: extractBackendErrorMessage(error) };
  }
};


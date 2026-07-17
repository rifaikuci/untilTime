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
    return "Şifre tekrarı şifre ile aynı olmalıdır.";
  }

  if (!acceptedKvkk) {
    return "KVKK metni kabul edilmelidir.";
  }

  if (!acceptedPrivacy) {
    return "Gizlilik sözleşmesi kabul edilmelidir.";
  }

  return "";
};

const callBackend = async (method, payload) => {
  const webClient = await createWebClient();
  const response = await webClient.post("", { method, ...payload });
  return response?.data || {};
};

const extractBackendErrorMessage = (error, fallback = "Backend bağlantısı başarısız. Sunucu adresini kontrol edin.") => {
  const responseData = error?.response?.data;
  if (typeof responseData === "string" && responseData.trim()) return responseData;
  if (responseData?.message) return responseData.message;
  if (responseData?.error) return responseData.error;
  return fallback;
};

const getRoutineListFromResponse = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

const extractRoutineId = (routine) => (
  routine?.id
  ?? routine?.routineId
  ?? routine?.routine_id
  ?? null
);

const purgeDeviceRoutinesBeforeAccountDelete = async () => {
  const preview = await getAccountDeletionPreview();
  if (!preview?.success) {
    throw new Error(preview?.message || "Routine cleanup preview failed");
  }

  const deviceId = preview.data?.deviceId;
  const routines = preview.data?.routines || [];

  if (!deviceId) {
    // Device unknown ise rutin temizligi sunucu tarafinda authDeleteAccount'a birakilir.
    return;
  }

  for (const routine of routines) {
    const routineId = extractRoutineId(routine);
    if (!routineId) continue;
    await callBackend("deleteRoutine", { routineId, deviceId });
  }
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

export const loginWithGoogleIdToken = async (idToken) => {
  await delay();

  if (!idToken) return { success: false, message: "Google idToken zorunlu." };

  try {
    const data = await callBackend("authGoogleLogin", { idToken });
    if (data?.success) return data;
    return { success: false, message: data?.message || data?.error || "Google ile giriş başarısız." };
  } catch (error) {
    console.error("authGoogleLogin failed:", error?.response?.status, error?.response?.data || error?.message);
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

export const deleteAccount = async (payload = {}) => {
  await delay();

  try {
    await purgeDeviceRoutinesBeforeAccountDelete();
  } catch (error) {
    console.error("Routine cleanup before account delete failed:", error?.response?.status, error?.response?.data || error?.message);
    return { success: false, message: "Hesap silme öncesi rutinler temizlenemedi. Lütfen tekrar deneyin." };
  }

  try {
    const data = await callBackend("authDeleteAccount", payload);
    if (data?.success) return data;
    return { success: false, message: data?.message || data?.error || "Hesap silinemedi." };
  } catch (error) {
    console.error("authDeleteAccount failed:", error?.response?.status, error?.response?.data || error?.message);
    return { success: false, message: extractBackendErrorMessage(error, "Hesap silme isteği gönderilemedi.") };
  }
};

export const getAccountDeletionPreview = async () => {
  await delay();

  try {
    const deviceData = await callBackend("deviceControl", {});
    const deviceId = deviceData?.id || null;

    if (!deviceId) {
      return {
        success: true,
        data: {
          deviceId: null,
          routineCount: 0,
          routineTitles: [],
          routines: [],
        },
      };
    }

    const routinesData = await callBackend("getRoutines", { deviceId });
    const routines = getRoutineListFromResponse(routinesData);
    const routineTitles = routines
      .map((routine) => routine?.title?.trim())
      .filter(Boolean);

    return {
      success: true,
      data: {
        deviceId,
        routineCount: routines.length,
        routineTitles,
        routines,
      },
    };
  } catch (error) {
    console.error("getAccountDeletionPreview failed:", error?.response?.status, error?.response?.data || error?.message);
    return { success: false, message: extractBackendErrorMessage(error, "Silinecek rutin bilgileri alınamadı.") };
  }
};

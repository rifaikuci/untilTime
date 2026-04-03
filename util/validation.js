export const normalizeEmail = (value = "") => value.trim().toLowerCase();

export const normalizePhoneDigits = (value = "") => value.replace(/\D/g, "");

export const formatPhoneInput = (value = "") => {
  const digits = normalizePhoneDigits(value).slice(0, 11);
  if (!digits) return "";

  const p1 = digits.slice(0, 1);
  const p2 = digits.slice(1, 4);
  const p3 = digits.slice(4, 7);
  const p4 = digits.slice(7, 11);

  return [p1, p2, p3, p4].filter(Boolean).join(" ");
};

export const formatPhoneInputLockedZero = (value = "") => {
  const rawDigits = normalizePhoneDigits(value);
  if (!rawDigits) return "0";

  const normalized = rawDigits.startsWith("0") ? rawDigits : `0${rawDigits}`;
  const digits = normalized.slice(0, 11);

  const p1 = digits.slice(0, 1);
  const p2 = digits.slice(1, 4);
  const p3 = digits.slice(4, 7);
  const p4 = digits.slice(7, 11);

  return [p1, p2, p3, p4].filter(Boolean).join(" ");
};

export const isValidEmail = (value = "") => {
  const email = normalizeEmail(value);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
};

export const isValidTRPhone = (value = "") => {
  const digits = normalizePhoneDigits(value);
  return /^0\d{10}$/.test(digits);
};

export const isStrongPassword = (value = "") =>
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/.test(value);

export const isEmailLike = (value = "") => value.includes("@");


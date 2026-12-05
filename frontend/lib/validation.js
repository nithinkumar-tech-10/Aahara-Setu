/**
 * Hand-written form validation helpers for AaharSetu.
 * Zero external validation libraries.
 */

export function isRequired(value) {
  return String(value ?? "").trim().length > 0;
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email ?? "").trim());
}

export function isValidIndianPhone(phone) {
  const digits = String(phone ?? "").replace(/[\s\-+]/g, "");
  const normalized = digits.startsWith("91") && digits.length === 12 ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(normalized);
}

export function isValidPincode(pincode) {
  return /^[1-9]\d{5}$/.test(String(pincode ?? "").trim());
}

export function validatePasswordStrength(password) {
  const pw = String(password ?? "");
  if (pw.length < 8) {
    return { valid: false, message: "Password must be at least 8 characters." };
  }
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) {
    return { valid: false, message: "Include at least one letter and one number." };
  }
  return { valid: true, message: "" };
}

const ALLOWED_DOC_TYPES = ["image/jpeg", "image/png", "application/pdf"];
const MAX_DOC_BYTES = 4 * 1024 * 1024; // 4 MB

export function validateUploadFile(file, { allowPdf = true } = {}) {
  if (!file) {
    return { valid: false, message: "Please upload a file." };
  }
  const allowed = allowPdf
    ? ALLOWED_DOC_TYPES
    : ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    return {
      valid: false,
      message: allowPdf
        ? "Accepted formats: JPG, PNG, or PDF."
        : "Accepted image formats: JPG, PNG, or WebP.",
    };
  }
  if (file.size > MAX_DOC_BYTES) {
    return { valid: false, message: "File size must be 4 MB or less." };
  }
  return { valid: true, message: "" };
}


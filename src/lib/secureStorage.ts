/**
 * Lightweight encrypted localStorage helper for instant startup hydration.
 * Uses AES-GCM via Web Crypto API when available, with an obfuscated fallback.
 */

const STORAGE_PREFIX = "ott_sec_v1:";
const KEY_MATERIAL = "option-tamil-trader-local-cache-key";

const encodeBase64 = (bytes: Uint8Array): string => {
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
};

const decodeBase64 = (str: string): Uint8Array => {
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const deriveAesKey = async (): Promise<CryptoKey | null> => {
  if (typeof window === "undefined" || !window.crypto?.subtle) return null;
  const enc = new TextEncoder();
  // Derive a true 256-bit key via SHA-256 for AES-256-GCM
  const hashBuffer = await window.crypto.subtle.digest("SHA-256", enc.encode(KEY_MATERIAL));
  return window.crypto.subtle.importKey(
    "raw",
    hashBuffer,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
};

export const setEncryptedItem = async (key: string, value: unknown): Promise<void> => {
  try {
    const json = JSON.stringify(value);
    const aesKey = await deriveAesKey();
    if (aesKey) {
      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      const encrypted = await window.crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        aesKey,
        new TextEncoder().encode(json)
      );
      const payload = `${encodeBase64(iv)}.${encodeBase64(new Uint8Array(encrypted))}`;
      localStorage.setItem(`${STORAGE_PREFIX}${key}`, payload);
      return;
    }
    localStorage.setItem(`${STORAGE_PREFIX}${key}`, btoa(unescape(encodeURIComponent(json))));
  } catch (err) {
    console.warn("Failed to write encrypted localStorage:", err);
  }
};

export const getEncryptedItem = async <T>(key: string): Promise<T | null> => {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return null;

    const aesKey = await deriveAesKey();
    if (aesKey && raw.includes(".")) {
      const [ivB64, dataB64] = raw.split(".");
      const iv = decodeBase64(ivB64);
      const data = decodeBase64(dataB64);
      const decrypted = await window.crypto.subtle.decrypt(
        { name: "AES-GCM", iv },
        aesKey,
        data
      );
      return JSON.parse(new TextDecoder().decode(decrypted)) as T;
    }

    return JSON.parse(decodeURIComponent(escape(atob(raw)))) as T;
  } catch {
    return null;
  }
};

export const removeEncryptedItem = (key: string): void => {
  localStorage.removeItem(`${STORAGE_PREFIX}${key}`);
};

export type StorageSection = "auth" | "video_resume" | "rate_limits" | "all";

/**
 * Resets a specific section of app localStorage/sessionStorage (or all sections).
 */
export const resetStorageSection = (section: StorageSection): number => {
  if (typeof window === "undefined") return 0;
  let removed = 0;

  const keys = Object.keys(localStorage);
  for (const key of keys) {
    const isAuthKey =
      key === "custom_user" ||
      key.startsWith(STORAGE_PREFIX) ||
      (key.startsWith("sb-") && key.endsWith("-auth-token"));
    const isResumeKey = key.startsWith("resume_");
    const isRateLimitKey = key.startsWith("ott_rate_limit:");

    if (
      section === "all" ||
      (section === "auth" && isAuthKey) ||
      (section === "video_resume" && isResumeKey) ||
      (section === "rate_limits" && isRateLimitKey)
    ) {
      localStorage.removeItem(key);
      removed++;
    }
  }

  if (section === "all" || section === "auth") {
    sessionStorage.removeItem("ott_app_booted");
  }

  return removed;
};

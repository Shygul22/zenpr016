/**
 * Synchronous lightweight cookie helper for instant 0ms UI hydration
 * before background Supabase database sync completes.
 */

const COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 7; // 7 days

export const setFastCookie = (name: string, value: string): void => {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; path=/; max-age=${COOKIE_MAX_AGE_SEC}; SameSite=Lax${secure}`;
};

export const getFastCookie = (name: string): string | null => {
  if (typeof document === "undefined") return null;
  const target = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    if (part.startsWith(target)) {
      return decodeURIComponent(part.slice(target.length));
    }
  }
  return null;
};

export const removeFastCookie = (name: string): void => {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${encodeURIComponent(name)}=; path=/; max-age=0; SameSite=Lax${secure}`;
};

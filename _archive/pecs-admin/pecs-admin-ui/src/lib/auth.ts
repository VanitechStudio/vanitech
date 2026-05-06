const STORAGE_KEY = "pecs.admin.access_token";
const LEGACY_STORAGE_KEY = "token";
const AUTH_CHANGE_EVENT = "pecs-auth-change";

function notifyAuthChange() {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

function readStorageValue(key: string): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem(key);
}

export function getAuthToken(): string | null {
  const storedToken = readStorageValue(STORAGE_KEY);
  if (storedToken) {
    return storedToken;
  }

  const legacyToken = readStorageValue(LEGACY_STORAGE_KEY);
  if (legacyToken && typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, legacyToken);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  }

  return legacyToken;
}

export function setAuthToken(token: string) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, token);
  window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  notifyAuthChange();
}

export function clearAuthToken() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(STORAGE_KEY);
  window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  notifyAuthChange();
}

export function hasAuthToken(): boolean {
  return Boolean(getAuthToken());
}

export function subscribeToAuth(callback: () => void) {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const handleChange = () => callback();

  window.addEventListener("storage", handleChange);
  window.addEventListener(AUTH_CHANGE_EVENT, handleChange);

  return () => {
    window.removeEventListener("storage", handleChange);
    window.removeEventListener(AUTH_CHANGE_EVENT, handleChange);
  };
}

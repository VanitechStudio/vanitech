const STORAGE_KEY = "pecs.user.access_token";
const LEGACY_STORAGE_KEY = "token";
const REMEMBER_ME_KEY = "vanium.auth.remember_me";
const AUTH_CHANGE_EVENT = "pecs-auth-change";

export interface SessionClaims {
  exp?: number | null;
  role?: string | null;
  userId?: string | null;
}

function notifyAuthChange() {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

function readLocalStorageValue(key: string): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readSessionStorageValue(key: string): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function setLocalStorageValue(key: string, value: string) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage failures and keep runtime stable.
  }
}

function setSessionStorageValue(key: string, value: string): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    window.sessionStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function removeStorageKey(key: string) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage failures and keep runtime stable.
  }

  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage failures and keep runtime stable.
  }
}

export function getRememberMePreference(): boolean {
  const preference = readLocalStorageValue(REMEMBER_ME_KEY);

  if (preference === "true") {
    return true;
  }

  return false;
}

export function setRememberMePreference(rememberMe: boolean) {
  setLocalStorageValue(REMEMBER_ME_KEY, rememberMe ? "true" : "false");
}

export function getAuthToken(): string | null {
  const storedToken = readLocalStorageValue(STORAGE_KEY);
  if (storedToken) {
    return storedToken;
  }

  const sessionToken = readSessionStorageValue(STORAGE_KEY);
  if (sessionToken) {
    return sessionToken;
  }

  const legacyToken = readLocalStorageValue(LEGACY_STORAGE_KEY);
  if (legacyToken && typeof window !== "undefined") {
    setLocalStorageValue(STORAGE_KEY, legacyToken);
    removeStorageKey(LEGACY_STORAGE_KEY);
  }

  return legacyToken;
}

export function setAuthToken(token: string, options?: { rememberMe?: boolean }) {
  if (typeof window === "undefined") {
    return;
  }

  const rememberMe = options?.rememberMe ?? getRememberMePreference();
  setRememberMePreference(rememberMe);
  removeStorageKey(STORAGE_KEY);
  removeStorageKey(LEGACY_STORAGE_KEY);

  if (rememberMe) {
    setLocalStorageValue(STORAGE_KEY, token);
  } else {
    const storedInSession = setSessionStorageValue(STORAGE_KEY, token);
    if (!storedInSession) {
      setLocalStorageValue(STORAGE_KEY, token);
    }
  }

  notifyAuthChange();
}

export function clearAuthToken() {
  if (typeof window === "undefined") {
    return;
  }

  removeStorageKey(STORAGE_KEY);
  removeStorageKey(LEGACY_STORAGE_KEY);
  notifyAuthChange();
}

export function hasAuthToken(): boolean {
  return Boolean(getAuthToken());
}

export function getSessionClaims(): SessionClaims | null {
  const token = getAuthToken();
  if (!token) {
    return null;
  }

  const payload = token.split(".")[1];
  if (!payload) {
    return null;
  }

  try {
    const normalizedPayload = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded =
      typeof window === "undefined"
        ? Buffer.from(normalizedPayload, "base64").toString("utf-8")
        : window.atob(normalizedPayload);
    const parsed = JSON.parse(decoded) as {
      exp?: number;
      role?: string;
      sub?: string;
      user_id?: string;
    };

    return {
      exp: parsed.exp ?? null,
      role: parsed.role ?? null,
      userId: parsed.user_id ?? parsed.sub ?? null,
    };
  } catch {
    return null;
  }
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

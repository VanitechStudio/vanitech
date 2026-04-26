const STORAGE_KEY = "pecs.user.access_token";
const LEGACY_STORAGE_KEY = "token";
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

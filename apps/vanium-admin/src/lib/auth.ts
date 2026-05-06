const STORAGE_KEY = "vanium.admin.access_token";
const LEGACY_STORAGE_KEY = "token";
const AUTH_COOKIE_KEY = "vanium_admin_access_token";
const AUTH_CHANGE_EVENT = "vanium-admin-auth-change";
const ALLOWED_ADMIN_ROLES = new Set(["admin", "master_admin"]);
export const SESSION_EXPIRED_REDIRECT = "/login?error=session-expired";
export const PERMISSION_DENIED_REDIRECT = "/login?error=permission-denied";
// Double-auth boundary:
// - Cloudflare Access protects vpanel.vanium.cloud at the edge.
// - This app still requires a native backend JWT for all admin routes and API calls.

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

  try {
    const localValue = window.localStorage.getItem(key);
    if (localValue) {
      return localValue;
    }
  } catch {
    // Keep runtime stable.
  }

  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function removeStorageKey(key: string) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(key);
  } catch {
    // Keep runtime stable.
  }

  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Keep runtime stable.
  }
}

function setAuthCookie(token: string) {
  if (typeof document === "undefined") {
    return;
  }

  const secureFlag = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${AUTH_COOKIE_KEY}=${encodeURIComponent(token)}; Path=/; SameSite=Lax${secureFlag}`;
}

function clearAuthCookie() {
  if (typeof document === "undefined") {
    return;
  }
  document.cookie = `${AUTH_COOKIE_KEY}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export function getAuthToken(): string | null {
  const storedToken = readStorageValue(STORAGE_KEY);
  if (storedToken) {
    return storedToken;
  }

  const legacyToken = readStorageValue(LEGACY_STORAGE_KEY);
  if (legacyToken && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, legacyToken);
    } catch {
      // Keep runtime stable.
    }
    setAuthCookie(legacyToken);
    removeStorageKey(LEGACY_STORAGE_KEY);
  }

  return legacyToken;
}

export function setAuthToken(token: string) {
  if (typeof window === "undefined") {
    return;
  }

  removeStorageKey(STORAGE_KEY);
  removeStorageKey(LEGACY_STORAGE_KEY);

  try {
    window.localStorage.setItem(STORAGE_KEY, token);
  } catch {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, token);
    } catch {
      // Keep runtime stable.
    }
  }

  setAuthCookie(token);

  notifyAuthChange();
}

export function clearAuthToken() {
  removeStorageKey(STORAGE_KEY);
  removeStorageKey(LEGACY_STORAGE_KEY);
  clearAuthCookie();
  notifyAuthChange();
}

export function hasAuthToken(): boolean {
  return Boolean(getAuthToken());
}

export function getLoginRedirectForAuthStatus(status: number) {
  return status === 403 ? PERMISSION_DENIED_REDIRECT : SESSION_EXPIRED_REDIRECT;
}

export function hasAdminRoleAccess(
  role: string | null | undefined,
  isAdminFlag?: boolean | null,
): boolean {
  const normalizedRole = (role || "").trim().toLowerCase();
  if (ALLOWED_ADMIN_ROLES.has(normalizedRole)) {
    return true;
  }
  return Boolean(isAdminFlag);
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

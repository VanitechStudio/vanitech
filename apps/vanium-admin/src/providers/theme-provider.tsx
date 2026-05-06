"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  DEFAULT_THEME_MODE,
  isThemeMode,
  resolveThemeMode,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemeMode,
} from "@/lib/theme";

interface ThemeContextValue {
  resolvedTheme: ResolvedTheme;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemPrefersDark() {
  if (typeof window === "undefined") {
    return true;
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function readStoredThemeMode() {
  if (typeof window === "undefined") {
    return DEFAULT_THEME_MODE;
  }

  const rawValue = window.localStorage.getItem(THEME_STORAGE_KEY);
  return isThemeMode(rawValue) ? rawValue : DEFAULT_THEME_MODE;
}

function applyTheme(mode: ThemeMode) {
  const prefersDark = getSystemPrefersDark();
  const resolved = resolveThemeMode(mode, prefersDark);
  const root = document.documentElement;

  root.dataset.themeMode = mode;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  root.classList.toggle("dark", resolved === "dark");
  root.classList.toggle("light", resolved === "light");

  return resolved;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(DEFAULT_THEME_MODE);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("dark");

  useEffect(() => {
    const existingMode = document.documentElement.dataset.themeMode;
    const initialMode = isThemeMode(existingMode) ? existingMode : readStoredThemeMode();
    setThemeModeState(initialMode);
    setResolvedTheme(applyTheme(initialMode));
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    function handleSystemPreferenceChange() {
      setResolvedTheme((currentResolved) => {
        if (themeMode !== "system") {
          return currentResolved;
        }

        return applyTheme("system");
      });
    }

    mediaQuery.addEventListener("change", handleSystemPreferenceChange);

    function handleStorageChange(event: StorageEvent) {
      if (event.key !== THEME_STORAGE_KEY) {
        return;
      }

      const nextMode = isThemeMode(event.newValue) ? event.newValue : DEFAULT_THEME_MODE;
      setThemeModeState(nextMode);
      setResolvedTheme(applyTheme(nextMode));
    }

    window.addEventListener("storage", handleStorageChange);

    return () => {
      mediaQuery.removeEventListener("change", handleSystemPreferenceChange);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [themeMode]);

  useEffect(() => {
    setResolvedTheme(applyTheme(themeMode));
  }, [themeMode]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  }, []);

  const value = useMemo(
    () => ({
      resolvedTheme,
      setThemeMode,
      themeMode,
    }),
    [resolvedTheme, setThemeMode, themeMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }

  return context;
}

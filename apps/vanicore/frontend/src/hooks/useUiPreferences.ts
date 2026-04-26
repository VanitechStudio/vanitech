import {
  createElement,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  DEFAULT_UI_PREFERENCES,
  UI_DENSITIES,
  UI_FONT_SIZES,
  UI_SCALES,
  UI_SIDEBAR_MODES,
  UI_THEMES,
  type UiDensity,
  type UiFontSize,
  type UiPreferences,
  type UiScale,
  type UiSidebarMode,
  type UiTheme,
} from "../types/ui";

const UI_PREFERENCES_STORAGE_KEY = "vanicore.ui.preferences";

interface UiPreferencesContextValue {
  preferences: UiPreferences;
  setTheme: (theme: UiTheme) => void;
  setDensity: (density: UiDensity) => void;
  setFontSize: (fontSize: UiFontSize) => void;
  setSidebarMode: (sidebarMode: UiSidebarMode) => void;
  setUiScale: (uiScale: UiScale) => void;
  updatePreferences: (updates: Partial<UiPreferences>) => void;
}

const UiPreferencesContext =
  createContext<UiPreferencesContextValue | undefined>(undefined);

function isUiTheme(value: unknown): value is UiTheme {
  return typeof value === "string" && UI_THEMES.includes(value as UiTheme);
}

function isUiDensity(value: unknown): value is UiDensity {
  return (
    typeof value === "string" && UI_DENSITIES.includes(value as UiDensity)
  );
}

function isUiFontSize(value: unknown): value is UiFontSize {
  return (
    typeof value === "string" && UI_FONT_SIZES.includes(value as UiFontSize)
  );
}

function isUiSidebarMode(value: unknown): value is UiSidebarMode {
  return (
    typeof value === "string" &&
    UI_SIDEBAR_MODES.includes(value as UiSidebarMode)
  );
}

function isUiScale(value: unknown): value is UiScale {
  return typeof value === "string" && UI_SCALES.includes(value as UiScale);
}

function sanitizePreferences(candidate: unknown): UiPreferences {
  if (!candidate || typeof candidate !== "object") {
    return DEFAULT_UI_PREFERENCES;
  }

  const prefs = candidate as Partial<UiPreferences>;

  return {
    theme: isUiTheme(prefs.theme)
      ? prefs.theme
      : DEFAULT_UI_PREFERENCES.theme,
    density: isUiDensity(prefs.density)
      ? prefs.density
      : DEFAULT_UI_PREFERENCES.density,
    fontSize: isUiFontSize(prefs.fontSize)
      ? prefs.fontSize
      : DEFAULT_UI_PREFERENCES.fontSize,
    sidebarMode: isUiSidebarMode(prefs.sidebarMode)
      ? prefs.sidebarMode
      : DEFAULT_UI_PREFERENCES.sidebarMode,
    uiScale: isUiScale(prefs.uiScale)
      ? prefs.uiScale
      : DEFAULT_UI_PREFERENCES.uiScale,
  };
}

function getInitialPreferences(): UiPreferences {
  if (typeof window === "undefined") {
    return DEFAULT_UI_PREFERENCES;
  }

  const storedValue = localStorage.getItem(UI_PREFERENCES_STORAGE_KEY);
  if (!storedValue) {
    return DEFAULT_UI_PREFERENCES;
  }

  try {
    const parsed = JSON.parse(storedValue);
    return sanitizePreferences(parsed);
  } catch {
    return DEFAULT_UI_PREFERENCES;
  }
}

function applyRootDataAttributes(preferences: UiPreferences) {
  const rootElement = document.getElementById("root");
  const targets = [document.documentElement, rootElement].filter(
    Boolean
  ) as HTMLElement[];

  for (const target of targets) {
    target.setAttribute("data-theme", preferences.theme);
    target.setAttribute("data-density", preferences.density);
    target.setAttribute("data-font-size", preferences.fontSize);
    target.setAttribute("data-sidebar", preferences.sidebarMode);
    target.setAttribute("data-ui-scale", preferences.uiScale);
  }
}

export function UiPreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<UiPreferences>(
    getInitialPreferences
  );

  const updatePreferences = (updates: Partial<UiPreferences>) => {
    setPreferences((current) => ({ ...current, ...updates }));
  };

  const setTheme = (theme: UiTheme) => {
    updatePreferences({ theme });
  };

  const setDensity = (density: UiDensity) => {
    updatePreferences({ density });
  };

  const setFontSize = (fontSize: UiFontSize) => {
    updatePreferences({ fontSize });
  };

  const setSidebarMode = (sidebarMode: UiSidebarMode) => {
    updatePreferences({ sidebarMode });
  };

  const setUiScale = (uiScale: UiScale) => {
    updatePreferences({ uiScale });
  };

  useEffect(() => {
    localStorage.setItem(
      UI_PREFERENCES_STORAGE_KEY,
      JSON.stringify(preferences)
    );
    applyRootDataAttributes(preferences);
  }, [preferences]);

  const value = useMemo(
    () => ({
      preferences,
      setTheme,
      setDensity,
      setFontSize,
      setSidebarMode,
      setUiScale,
      updatePreferences,
    }),
    [preferences]
  );

  return createElement(UiPreferencesContext.Provider, { value }, children);
}

export function useUiPreferences() {
  const context = useContext(UiPreferencesContext);

  if (!context) {
    throw new Error(
      "useUiPreferences must be used within a UiPreferencesProvider"
    );
  }

  return context;
}

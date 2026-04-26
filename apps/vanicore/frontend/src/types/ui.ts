export type UiTheme = "dark" | "light";
export type UiDensity = "compact" | "comfortable" | "spacious";
export type UiFontSize = "small" | "medium" | "large";
export type UiSidebarMode = "expanded" | "compact";
export type UiScale = "90" | "100" | "110" | "120";

export interface UiPreferences {
  theme: UiTheme;
  density: UiDensity;
  fontSize: UiFontSize;
  sidebarMode: UiSidebarMode;
  uiScale: UiScale;
}

export const UI_THEMES = ["dark", "light"] as const;
export const UI_DENSITIES = ["compact", "comfortable", "spacious"] as const;
export const UI_FONT_SIZES = ["small", "medium", "large"] as const;
export const UI_SIDEBAR_MODES = ["expanded", "compact"] as const;
export const UI_SCALES = ["90", "100", "110", "120"] as const;

export const DEFAULT_UI_PREFERENCES: UiPreferences = {
  theme: "dark",
  density: "comfortable",
  fontSize: "medium",
  sidebarMode: "expanded",
  uiScale: "100",
};

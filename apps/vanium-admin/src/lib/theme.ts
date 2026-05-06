export const THEME_STORAGE_KEY = "vanium.admin.theme_mode";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const DEFAULT_THEME_MODE: ThemeMode = "system";

export const THEME_OPTIONS: { label: string; value: ThemeMode }[] = [
  { label: "System", value: "system" },
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
];

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark" || value === "system";
}

export function resolveThemeMode(mode: ThemeMode, prefersDark: boolean): ResolvedTheme {
  if (mode === "dark") {
    return "dark";
  }

  if (mode === "light") {
    return "light";
  }

  return prefersDark ? "dark" : "light";
}

export function getThemeInitScript() {
  return `(() => {
  try {
    const STORAGE_KEY = "${THEME_STORAGE_KEY}";
    const DEFAULT_MODE = "${DEFAULT_THEME_MODE}";
    const root = document.documentElement;
    const rawMode = window.localStorage.getItem(STORAGE_KEY);
    const mode = rawMode === "light" || rawMode === "dark" || rawMode === "system" ? rawMode : DEFAULT_MODE;
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const resolved = mode === "system" ? (prefersDark ? "dark" : "light") : mode;
    root.dataset.themeMode = mode;
    root.dataset.theme = resolved;
    root.style.colorScheme = resolved;
    root.classList.toggle("dark", resolved === "dark");
    root.classList.toggle("light", resolved === "light");
  } catch {}
})();`;
}

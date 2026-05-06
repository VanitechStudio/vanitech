"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Monitor, Moon, Settings2, Sun, UserRound } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { getMe } from "@/services/api-client";
import { clearAuthToken } from "@/lib/auth";
import { THEME_OPTIONS, type ThemeMode } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { useTheme } from "@/providers/theme-provider";

const themeIconMap: Record<ThemeMode, typeof Sun> = {
  dark: Moon,
  light: Sun,
  system: Monitor,
};

export function AccountMenu() {
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { setThemeMode, themeMode } = useTheme();

  const [open, setOpen] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [accountLabel, setAccountLabel] = useState("Account");

  useEffect(() => {
    let mounted = true;

    async function loadProfile() {
      try {
        const profile = await getMe();
        if (!mounted) {
          return;
        }

        const label = profile.name?.trim() || profile.email?.trim() || "Account";
        setAccountLabel(label);
        setAccountEmail(profile.email?.trim() || null);
      } catch {
        if (!mounted) {
          return;
        }

        setAccountLabel("Account");
        setAccountEmail(null);
      } finally {
        if (mounted) {
          setLoadingProfile(false);
        }
      }
    }

    void loadProfile();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const themeSummary = useMemo(() => {
    if (themeMode === "system") {
      return "Browser default";
    }

    return themeMode === "dark" ? "Dark" : "Light";
  }, [themeMode]);

  const ThemeModeIcon = themeIconMap[themeMode];
  const visibleLabel = loadingProfile ? "Account" : accountLabel;

  function handleLogout() {
    clearAuthToken();
    setOpen(false);
    router.replace("/login?error=logged-out");
  }

  return (
    <div className="relative" ref={menuRef}>
      <Button
        aria-expanded={open}
        aria-haspopup="menu"
        className={cn(
          "h-10 max-w-[260px] rounded-xl border border-white/12 bg-white/6 px-3 text-foreground shadow-sm shadow-black/15",
          open && "border-orange-400/30 bg-orange-500/14 text-orange-700 dark:text-orange-100",
        )}
        onClick={() => setOpen((current) => !current)}
        type="button"
        variant="outline"
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-black/25">
          <UserRound className="size-3.5" />
        </span>
        <span className="min-w-0 text-left">
          <span className="block truncate text-sm font-semibold">{visibleLabel}</span>
          <span className="block truncate text-[0.68rem] text-[var(--text-soft)]">{themeSummary}</span>
        </span>
        <ThemeModeIcon className="size-4 shrink-0 text-orange-500 dark:text-orange-200" />
      </Button>

      {open ? (
        <div className="absolute top-12 right-0 z-50 w-[280px] rounded-[1.15rem] border border-[var(--select-border)] bg-[var(--select-content-surface)] p-2.5 shadow-[var(--select-shadow)] backdrop-blur-2xl">
          <div className="rounded-xl border border-white/8 bg-black/20 px-3 py-2.5">
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-orange-300/88">Admin account</p>
            <p className="mt-1 truncate text-sm font-semibold text-foreground">{visibleLabel}</p>
            {accountEmail ? <p className="mt-0.5 truncate text-xs text-[var(--text-soft)]">{accountEmail}</p> : null}
          </div>

          <div className="mt-2 space-y-1">
            <Link
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-foreground transition-colors duration-200 hover:bg-white/8"
              href="/dashboard/settings"
              onClick={() => setOpen(false)}
            >
              <Settings2 className="size-4 text-orange-500 dark:text-orange-200" />
              <span>Settings</span>
            </Link>
          </div>

          <div className="mt-2 rounded-xl border border-white/8 bg-black/20 p-2">
            <p className="px-1 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-[var(--text-soft)]">Theme</p>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {THEME_OPTIONS.map((option) => {
                const Icon = themeIconMap[option.value];

                return (
                  <button
                    className={cn(
                      "vanium-pressable rounded-lg border px-2 py-2 text-xs font-medium transition-colors duration-200",
                      themeMode === option.value
                        ? "border-orange-400/36 bg-orange-500/14 text-orange-700 dark:text-orange-100"
                        : "border-white/12 bg-white/5 text-[var(--text-subtle)] hover:bg-white/10 hover:text-[var(--text-strong)]",
                    )}
                    key={option.value}
                    onClick={() => setThemeMode(option.value)}
                    type="button"
                  >
                    <span className="flex items-center justify-center gap-1.5">
                      <Icon className="size-3.5" />
                      {option.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-2 border-t border-white/8 pt-2">
            <button
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-red-700 transition-colors duration-200 hover:bg-red-500/12 dark:text-red-100"
              onClick={handleLogout}
              type="button"
            >
              <LogOut className="size-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

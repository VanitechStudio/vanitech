"use client";

import { Monitor, Moon, SlidersHorizontal, Sun, UserRound } from "lucide-react";
import { useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { THEME_OPTIONS } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { useTheme } from "@/providers/theme-provider";

const iconMap = {
  light: Sun,
  dark: Moon,
  system: Monitor,
} as const;

export default function SettingsPage() {
  const { toast } = useToast();
  const { resolvedTheme, setThemeMode, themeMode } = useTheme();

  const [compactMode, setCompactMode] = useState(false);
  const [showRelativeTime, setShowRelativeTime] = useState(true);

  function savePreference(label: string, enabled: boolean) {
    toast({
      title: `${label} updated`,
      description: enabled ? "Enabled for this device." : "Disabled for this device.",
      tone: "success",
    });
  }

  return (
    <>
      <PageHeader
        badges={[
          { label: "Admin preferences", tone: "success" },
          { label: "Saved on this device", tone: "neutral" },
        ]}
        description="Customize theme mode and panel behavior for your admin workspace."
        meta={[
          { label: "Theme mode", value: themeMode.charAt(0).toUpperCase() + themeMode.slice(1) },
          { label: "Active theme", value: resolvedTheme === "dark" ? "Dark" : "Light" },
          { label: "Compact layout", value: compactMode ? "Enabled" : "Disabled" },
        ]}
        title="Settings"
      />

      <div className="space-y-8">
        <SectionCard
          description="Choose how Vanium Admin appears on this device."
          title="Theme"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            {THEME_OPTIONS.map((option) => {
              const Icon = iconMap[option.value];

              return (
                <button
                  className={cn(
                    "rounded-xl border p-4 text-left transition-colors duration-200",
                    themeMode === option.value
                      ? "border-orange-400/34 bg-orange-500/12"
                      : "border-white/10 bg-black/20 hover:border-white/20 hover:bg-white/8",
                  )}
                  key={option.value}
                  onClick={() => {
                    setThemeMode(option.value);
                    toast({
                      title: "Theme updated",
                      description: `${option.label} mode is now active for this device.`,
                      tone: "success",
                    });
                  }}
                  type="button"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[var(--text-main)]">{option.label}</p>
                    <Icon className="size-4 text-orange-400" />
                  </div>
                  <p className="mt-2 text-sm text-[var(--text-muted)]">
                    {option.value === "system"
                      ? "Follow your browser or OS appearance setting."
                      : option.value === "light"
                        ? "Use a bright, high-contrast workspace."
                        : "Use the dark Vanium glass style."}
                  </p>
                </button>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard description="Personal behavior preferences for this admin panel." title="Panel preferences">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-black/20 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[var(--text-main)]">Show compact layout</p>
                <Badge variant="outline">Display</Badge>
              </div>
              <p className="mt-2 text-sm text-[var(--text-muted)]">Reduce spacing in cards and tables.</p>
              <Button
                className="mt-4 h-9 rounded-lg px-3"
                onClick={() => {
                  const nextValue = !compactMode;
                  setCompactMode(nextValue);
                  savePreference("Compact layout", nextValue);
                }}
                type="button"
                variant={compactMode ? "default" : "outline"}
              >
                {compactMode ? "Enabled" : "Enable"}
              </Button>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/20 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[var(--text-main)]">Show relative timestamps</p>
                <Badge variant="outline">Time</Badge>
              </div>
              <p className="mt-2 text-sm text-[var(--text-muted)]">Show labels like “5 minutes ago” in tables.</p>
              <Button
                className="mt-4 h-9 rounded-lg px-3"
                onClick={() => {
                  const nextValue = !showRelativeTime;
                  setShowRelativeTime(nextValue);
                  savePreference("Relative timestamps", nextValue);
                }}
                type="button"
                variant={showRelativeTime ? "default" : "outline"}
              >
                {showRelativeTime ? "Enabled" : "Enable"}
              </Button>
            </div>
          </div>
        </SectionCard>

        <SectionCard description="Your signed-in admin identity for this panel." title="Account info">
          <div className="rounded-xl border border-white/10 bg-black/20 p-4">
            <div className="flex items-center gap-2">
              <UserRound className="size-4 text-orange-400" />
              <p className="text-sm font-semibold text-[var(--text-main)]">Admin session</p>
            </div>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Use the account menu in the top-right corner to sign out or quickly switch theme mode.
            </p>
            <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/6 px-3 py-2 text-xs text-[var(--text-soft)]">
              <SlidersHorizontal className="size-3.5" />
              Preferences are applied per browser/device
            </div>
          </div>
        </SectionCard>
      </div>
    </>
  );
}

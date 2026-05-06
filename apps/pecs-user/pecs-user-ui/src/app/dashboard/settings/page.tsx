"use client";

import { HardDrive, Layers3, ShieldCheck, UserRound, WandSparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { ErrorState, LoadingPanel } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { getEntities, getHealthStatus, getMe, getRooms, updateMe } from "@/lib/api";
import { getSessionClaims } from "@/lib/auth";
import { formatBytes, formatDateTime, formatPlanLabel } from "@/lib/format";
import { isThemeMode, THEME_OPTIONS } from "@/lib/theme";
import type { AdminUser, EntitySummary, HealthStatus, RoomSummary } from "@/lib/types";
import { useTheme } from "@/providers/theme-provider";

const PREFERENCES_STORAGE_KEY = "pecs.user.preferences";

interface WorkspacePreferences {
  compactCards: boolean;
  relativeTime: boolean;
}

const defaultPreferences: WorkspacePreferences = {
  compactCards: false,
  relativeTime: true,
};

function getStatusBadgeClassName(status: HealthStatus["status"]) {
  if (status === "ready") {
    return "border border-emerald-400/20 bg-emerald-500/14 text-emerald-100";
  }

  if (status === "ok") {
    return "border border-amber-400/20 bg-amber-500/14 text-amber-100";
  }

  return "border border-red-400/20 bg-red-500/14 text-red-100";
}

function getWorkspaceStatusLabel(status: HealthStatus["status"] | null | undefined) {
  if (status === "ready") {
    return "Active";
  }

  if (status === "ok") {
    return "Limited";
  }

  return "Unavailable";
}

function readSavedPreferences() {
  if (typeof window === "undefined") {
    return defaultPreferences;
  }

  const rawValue = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
  if (!rawValue) {
    return defaultPreferences;
  }

  try {
    const parsed = JSON.parse(rawValue) as Partial<WorkspacePreferences>;
    return {
      compactCards: Boolean(parsed.compactCards),
      relativeTime: parsed.relativeTime ?? true,
    };
  } catch {
    return defaultPreferences;
  }
}

export default function SettingsPage() {
  const { toast } = useToast();
  const claims = getSessionClaims();
  const { resolvedTheme, setThemeMode, themeMode } = useTheme();

  const [error, setError] = useState<string | null>(null);
  const [healthStatus, setHealthStatus] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [nameDraft, setNameDraft] = useState("");
  const [preferences, setPreferences] = useState<WorkspacePreferences>(defaultPreferences);
  const [profile, setProfile] = useState<AdminUser | null>(null);
  const [rootEntities, setRootEntities] = useState<EntitySummary[]>([]);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [savingProfile, setSavingProfile] = useState(false);

  const workspaceStatusValue = healthStatus?.status === "down" ? "Unavailable" : "Active";
  const workspaceStatusDescription =
    healthStatus?.status === "down"
      ? "Your workspace is temporarily unavailable."
      : "Your workspace is active and available.";

  async function loadSettings() {
    setLoading(true);
    setError(null);

    try {
      const [profileResponse, healthResponse, entitiesResponse, roomsResponse] = await Promise.all([
        getMe(),
        getHealthStatus(),
        getEntities(),
        getRooms(),
      ]);

      setProfile(profileResponse);
      setNameDraft(profileResponse.name ?? "");
      setHealthStatus(healthResponse);
      setRootEntities(entitiesResponse);
      setRooms(roomsResponse);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load workspace settings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setPreferences(readSavedPreferences());
    void loadSettings();
  }, []);

  useEffect(() => {
    function handleRefreshRequest() {
      void loadSettings();
    }

    window.addEventListener("vanium:page-refresh-request", handleRefreshRequest);
    return () => {
      window.removeEventListener("vanium:page-refresh-request", handleRefreshRequest);
    };
  }, []);

  function updatePreferences(nextPreferences: WorkspacePreferences) {
    setPreferences(nextPreferences);

    if (typeof window !== "undefined") {
      window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(nextPreferences));
    }

    toast({
      description: "Saved to this device.",
      title: "Preferences updated",
      tone: "success",
    });
  }

  function handleThemeModeChange(value: string) {
    if (!isThemeMode(value)) {
      return;
    }

    setThemeMode(value);
    toast({
      title: "Theme updated",
      description: "Your theme preference has been saved on this device.",
      tone: "success",
    });
  }

  async function handleSaveProfile() {
    if (!profile) {
      return;
    }

    const trimmedName = nameDraft.trim();
    const currentName = (profile.name ?? "").trim();

    if (!trimmedName) {
      toast({
        description: "Your display name cannot be empty.",
        title: "Name required",
        tone: "error",
      });
      return;
    }

    if (trimmedName === currentName) {
      return;
    }

    setSavingProfile(true);

    try {
      const response = await updateMe(trimmedName);
      setProfile(response.user);
      setNameDraft(response.user.name ?? "");
      toast({
        description: "Your display name has been updated.",
        title: "Profile saved",
        tone: "success",
      });
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to update your display name.",
        title: "Profile update failed",
        tone: "error",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  const hasNameChanges = useMemo(() => {
    if (!profile) {
      return false;
    }

    return nameDraft.trim() !== (profile.name ?? "").trim();
  }, [nameDraft, profile]);

  return (
    <>
      <PageHeader
        badges={[
          { label: "Account connected", tone: "success" },
          { label: "Preferences saved on this device", tone: "neutral" },
        ]}
        description="Manage your account details and customize how Vanium feels."
        meta={[
          { label: "Plan", value: profile?.plan ? formatPlanLabel(profile.plan) : "Not set" },
          { label: "Storage used", value: formatBytes(profile?.storage_used ?? 0) },
          { label: "Workspace", value: workspaceStatusValue },
        ]}
        title="Profile & Settings"
      />

      <div className="mt-8">
        {loading ? (
          <LoadingPanel
            description="Loading your account and workspace preferences."
            title="Preparing settings"
          />
        ) : error ? (
          <ErrorState
            description={error}
            eyebrow="Profile & Settings"
            onAction={() => void loadSettings()}
            title="Settings could not be loaded"
          />
        ) : (
          <div className="space-y-12">
          <section className="vanium-glass-elevated relative min-w-0 overflow-hidden rounded-[2.1rem] p-6 sm:p-8">
            <div className="absolute top-0 right-0 h-48 w-48 rounded-full bg-orange-500/16 blur-3xl" />
            <div className="absolute bottom-0 left-8 h-36 w-36 rounded-full bg-sky-500/10 blur-3xl" />
            <div className="relative grid gap-8 xl:grid-cols-[1.08fr_0.92fr] xl:items-start [&>*]:min-w-0">
              <div className="min-w-0 space-y-6">
                <div className="space-y-3">
                  <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-orange-300/85">Your account</p>
                  <div>
                    <h2 className="break-words text-[1.9rem] font-semibold tracking-tight text-white">
                      {profile?.name ?? "Your profile"}
                    </h2>
                    <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">
                      Keep your profile details up to date so your workspace stays clear and personal.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Badge className={getStatusBadgeClassName(healthStatus?.status ?? "down")}>
                    {getWorkspaceStatusLabel(healthStatus?.status)}
                  </Badge>
                  <Badge variant="outline">{profile?.plan ? formatPlanLabel(profile.plan) : "Plan"}</Badge>
                  <Badge variant="outline">{profile?.account_type ?? "Account"}</Badge>
                  <Badge variant="outline">
                    {profile?.email_verified_at ? "Email verified" : "Email not verified"}
                  </Badge>
                </div>

                <div className="vanium-glass-soft rounded-[1.5rem] p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-white">Display name</p>
                      <p className="mt-2 text-sm leading-6 text-slate-300">
                        This name appears across your workspace.
                      </p>
                    </div>
                    <div className="rounded-[1.1rem] border border-orange-400/20 bg-orange-500/14 p-3 text-orange-100">
                      <UserRound className="size-4" />
                    </div>
                  </div>
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                    <Input
                      className="h-11 min-w-0 rounded-[1.15rem] bg-black/25"
                      maxLength={120}
                      onChange={(event) => setNameDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          void handleSaveProfile();
                        }
                      }}
                      placeholder="Display name"
                      value={nameDraft}
                    />
                    <Button
                      className="h-11 rounded-[1.15rem] px-5"
                      disabled={savingProfile || !hasNameChanges}
                      onClick={() => void handleSaveProfile()}
                      type="button"
                    >
                      {savingProfile ? "Saving..." : "Save changes"}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="vanium-glass-soft min-w-0 rounded-[1.95rem] p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Summary</p>
                    <h3 className="mt-2 text-xl font-semibold text-white">Account snapshot</h3>
                  </div>
                  <WandSparkles className="size-5 text-orange-100" />
                </div>

                <div className="mt-5 space-y-3">
                  <div className="rounded-[1.35rem] border border-white/8 bg-black/20 px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Email</p>
                    <p className="mt-2 break-all text-sm font-semibold text-white">{profile?.email ?? "Not available"}</p>
                  </div>
                  <div className="rounded-[1.35rem] border border-white/8 bg-black/20 px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Role</p>
                    <p className="mt-2 break-words text-sm font-semibold text-white">{claims?.role ?? profile?.role ?? "User"}</p>
                  </div>
                  <div className="rounded-[1.35rem] border border-white/8 bg-black/20 px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Storage used</p>
                    <p className="mt-2 text-sm font-semibold text-white">{formatBytes(profile?.storage_used ?? 0)}</p>
                  </div>
                  <div className="rounded-[1.35rem] border border-white/8 bg-black/20 px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Joined</p>
                    <p className="mt-2 text-sm font-semibold text-white">{formatDateTime(profile?.created_at)}</p>
                  </div>
                  <div className="rounded-[1.35rem] border border-white/8 bg-black/20 px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Email status</p>
                    <p className="mt-2 text-sm font-semibold text-white">
                      {profile?.email_verified_at ? "Verified" : "Not verified"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-4 [&>*]:min-w-0">
            <div className="min-w-0">
              <StatCard
                description={workspaceStatusDescription}
                icon={ShieldCheck}
                label="Workspace"
                tone={healthStatus?.status === "down" ? "amber" : "emerald"}
                value={workspaceStatusValue}
              />
            </div>
            <div className="min-w-0">
              <StatCard
                description="Team workspaces available to your account."
                icon={Layers3}
                label="Team Workspaces"
                tone="orange"
                value={rooms.length}
              />
            </div>
            <div className="min-w-0">
              <StatCard
                description="Files and folders in My Storage."
                icon={HardDrive}
                label="My Storage"
                tone="sky"
                value={rootEntities.length}
              />
            </div>
            <div className="min-w-0">
              <StatCard
                description="Current workspace plan."
                icon={UserRound}
                label="Plan"
                tone="amber"
                value={profile?.plan ? formatPlanLabel(profile.plan) : "Not set"}
              />
            </div>
          </div>

          <Card className="min-w-0 bg-[var(--glass-surface-soft)]">
            <CardHeader className="gap-3">
              <div>
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Preferences</p>
                <CardTitle className="mt-2 text-[1.35rem] text-white">Workspace preferences</CardTitle>
              </div>
              <CardDescription>
                Customize how Vanium feels on this device.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">
              <div className="min-w-0 rounded-[1.4rem] border border-white/10 bg-black/20 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
                <p className="text-sm font-semibold text-white">Theme</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Choose Light, Dark, or follow your browser/system setting.
                </p>
                <div className="mt-4 space-y-2">
                  <Select onValueChange={handleThemeModeChange} value={themeMode}>
                    <SelectTrigger className="h-10 w-full rounded-[1.05rem] bg-black/25 px-3">
                      <SelectValue placeholder="Select theme mode" />
                    </SelectTrigger>
                    <SelectContent>
                      {THEME_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-slate-400">
                    Active theme: {resolvedTheme === "dark" ? "Dark" : "Light"}
                  </p>
                </div>
              </div>

              <div className="min-w-0 rounded-[1.4rem] border border-white/10 bg-black/20 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
                <p className="text-sm font-semibold text-white">Show compact layout</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Reduce card spacing in dashboard and workspace views.
                </p>
                <div className="mt-4">
                  <Button
                    className="h-10 rounded-[1.05rem] px-4"
                    onClick={() =>
                      updatePreferences({
                        ...preferences,
                        compactCards: !preferences.compactCards,
                      })
                    }
                    type="button"
                    variant={preferences.compactCards ? "default" : "outline"}
                  >
                    {preferences.compactCards ? "Enabled" : "Enable"}
                  </Button>
                </div>
              </div>

              <div className="min-w-0 rounded-[1.4rem] border border-white/10 bg-black/20 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
                <p className="text-sm font-semibold text-white">Show “x minutes ago” timestamps</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Show relative time labels alongside full date and time.
                </p>
                <div className="mt-4">
                  <Button
                    className="h-10 rounded-[1.05rem] px-4"
                    onClick={() =>
                      updatePreferences({
                        ...preferences,
                        relativeTime: !preferences.relativeTime,
                      })
                    }
                    type="button"
                    variant={preferences.relativeTime ? "default" : "outline"}
                  >
                    {preferences.relativeTime ? "Enabled" : "Enable"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
          </div>
        )}
      </div>
    </>
  );
}

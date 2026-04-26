"use client";

import { HardDrive, Layers3, RefreshCw, ShieldCheck, UserRound, WandSparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { ErrorState, LoadingPanel } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { getEntities, getHealthStatus, getMe, getRooms, updateMe } from "@/lib/api";
import { getSessionClaims } from "@/lib/auth";
import { formatBytes, formatDateTime, formatPlanLabel } from "@/lib/format";
import type { AdminUser, EntitySummary, HealthStatus, RoomSummary } from "@/lib/types";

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

  const [error, setError] = useState<string | null>(null);
  const [healthStatus, setHealthStatus] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [nameDraft, setNameDraft] = useState("");
  const [preferences, setPreferences] = useState<WorkspacePreferences>(defaultPreferences);
  const [profile, setProfile] = useState<AdminUser | null>(null);
  const [rootEntities, setRootEntities] = useState<EntitySummary[]>([]);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [savingProfile, setSavingProfile] = useState(false);

  const healthLabel = healthStatus?.status.toUpperCase() ?? "DOWN";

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
        actions={
          <Button className="h-11 rounded-[1.15rem] px-5" onClick={() => void loadSettings()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh
          </Button>
        }
        badges={[
          { label: "Account connected", tone: "success" },
          { label: "Preferences saved on this device", tone: "neutral" },
        ]}
        description="Manage your account details and workspace preferences."
        meta={[
          { label: "Plan", value: profile?.plan ? formatPlanLabel(profile.plan) : "Not set" },
          { label: "Storage used", value: formatBytes(profile?.storage_used ?? 0) },
          { label: "System", value: healthLabel },
        ]}
        title="Profile & Settings"
      />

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
        <>
          <section className="relative overflow-hidden rounded-[2.1rem] border border-white/8 bg-[linear-gradient(145deg,rgba(11,22,39,0.95),rgba(9,17,30,0.9))] p-6 shadow-[0_30px_95px_-60px_rgba(8,15,30,0.95)] sm:p-8">
            <div className="absolute top-0 right-0 h-48 w-48 rounded-full bg-orange-500/16 blur-3xl" />
            <div className="absolute bottom-0 left-8 h-36 w-36 rounded-full bg-sky-500/10 blur-3xl" />
            <div className="relative grid gap-8 xl:grid-cols-[1.08fr_0.92fr] xl:items-start">
              <div className="space-y-6">
                <div className="space-y-3">
                  <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-orange-300/85">Account</p>
                  <div>
                    <h2 className="text-[1.9rem] font-semibold tracking-tight text-white">
                      {profile?.name ?? "Your profile"}
                    </h2>
                    <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">
                      Keep your display name and workspace preferences up to date so PECS stays personal.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Badge className={getStatusBadgeClassName(healthStatus?.status ?? "down")}>
                    {healthStatus?.status ?? "down"}
                  </Badge>
                  <Badge variant="outline">{profile?.plan ? formatPlanLabel(profile.plan) : "Plan"}</Badge>
                  <Badge variant="outline">{profile?.account_type ?? "Account"}</Badge>
                  <Badge variant="outline">
                    {profile?.email_verified_at ? "Email verified" : "Email not verified"}
                  </Badge>
                </div>

                <div className="rounded-[1.5rem] border border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.03))] p-5">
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
                      className="h-11 rounded-[1.15rem] bg-black/25"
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

              <div className="rounded-[1.95rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))] p-6 shadow-[0_24px_70px_-50px_rgba(8,15,30,0.95)]">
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
                    <p className="mt-2 text-sm font-semibold text-white">{profile?.email ?? "Not available"}</p>
                  </div>
                  <div className="rounded-[1.35rem] border border-white/8 bg-black/20 px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Role</p>
                    <p className="mt-2 text-sm font-semibold text-white">{claims?.role ?? profile?.role ?? "User"}</p>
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

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <StatCard
              description="Workspace service status."
              icon={ShieldCheck}
              label="System"
              tone="emerald"
              value={healthLabel}
            />
            <StatCard
              description="Rooms currently available to you."
              icon={Layers3}
              label="Rooms"
              tone="orange"
              value={rooms.length}
            />
            <StatCard
              description="Top-level items in My Storage."
              icon={HardDrive}
              label="Root items"
              tone="sky"
              value={rootEntities.length}
            />
            <StatCard
              description="Current account plan."
              icon={UserRound}
              label="Plan"
              tone="amber"
              value={profile?.plan ? formatPlanLabel(profile.plan) : "Not set"}
            />
          </div>

          <Card className="bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))]">
            <CardHeader className="gap-3">
              <div>
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Preferences</p>
                <CardTitle className="mt-2 text-[1.35rem] text-white">Workspace behavior</CardTitle>
              </div>
              <CardDescription>
                These preferences only affect your experience on this device.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="rounded-[1.4rem] border border-white/8 bg-black/20 p-4">
                <p className="text-sm font-semibold text-white">Compact cards</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Show denser cards on dashboard and workspace pages.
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

              <div className="rounded-[1.4rem] border border-white/8 bg-black/20 p-4">
                <p className="text-sm font-semibold text-white">Relative timestamps</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Keep “x minutes ago” labels visible alongside full dates.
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
        </>
      )}
    </>
  );
}

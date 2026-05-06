"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, FileStack, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/ui/logo-mark";
import { hasAuthToken } from "@/lib/auth";
import { apiBaseUrl, getPublicLandingAssets } from "@/lib/api";

function resolveAssetUrl(rawUrl: string | null | undefined) {
  const normalized = (rawUrl || "").trim();
  if (!normalized) {
    return null;
  }
  if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
    return normalized;
  }
  return `${apiBaseUrl}${normalized.startsWith("/") ? normalized : `/${normalized}`}`;
}

export default function Home() {
  const router = useRouter();
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [previewImageLoaded, setPreviewImageLoaded] = useState(false);

  const hasPreviewImage = useMemo(() => Boolean(previewImageUrl), [previewImageUrl]);

  useEffect(() => {
    if (hasAuthToken()) {
      router.replace("/dashboard");
      return;
    }

    let mounted = true;
    async function loadLandingAssets() {
      try {
        const response = await getPublicLandingAssets();
        if (!mounted) {
          return;
        }
        const previewUrl = resolveAssetUrl(response.assets?.product_preview?.image_url);
        setPreviewImageLoaded(false);
        setPreviewImageUrl(previewUrl);
      } catch {
        if (mounted) {
          setPreviewImageLoaded(false);
          setPreviewImageUrl(null);
        }
      }
    }

    void loadLandingAssets();
    return () => {
      mounted = false;
    };
  }, [router]);

  return (
    <main className="relative min-h-screen overflow-hidden px-4 py-8 sm:py-10">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-[-120px] left-[-80px] h-[360px] w-[360px] rounded-full bg-orange-500/20 blur-[160px]" />
        <div className="absolute right-[-120px] bottom-[-80px] h-[420px] w-[420px] rounded-full bg-sky-500/16 blur-[185px]" />
        <div className="absolute top-[20%] right-[8%] h-64 w-64 rounded-full bg-orange-400/8 blur-[130px]" />
        <div className="absolute bottom-[26%] left-[10%] h-72 w-72 rounded-full bg-blue-400/8 blur-[140px]" />
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)",
            backgroundSize: "42px 42px",
          }}
        />
      </div>

      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-16 sm:gap-20">
        <section className="relative overflow-hidden rounded-[2rem] border border-white/14 bg-[#08111f]/82 px-6 py-8 shadow-[0_42px_130px_-72px_rgba(8,15,30,0.98)] backdrop-blur-xl sm:px-10 sm:py-12">
          <div className="pointer-events-none absolute inset-x-0 top-[-100px] mx-auto h-56 w-[85%] rounded-full bg-orange-500/10 blur-[120px]" />
          <div className="pointer-events-none absolute right-[-80px] bottom-[-90px] h-60 w-60 rounded-full bg-sky-500/10 blur-[120px]" />
          <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
            <div className="flex flex-col gap-8">
              <div className="flex items-center gap-4">
                <LogoMark className="origin-left scale-[1.08]" compact tone="light" />
                <div className="space-y-1">
                  <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-orange-300/88">Vanitech</p>
                  <p className="text-xl font-semibold text-white sm:text-2xl">Vanium</p>
                </div>
              </div>

              <div className="max-w-3xl space-y-5">
                <div className="flex flex-wrap items-center gap-2.5">
                  {["Closed Beta", "Invite-only access"].map((badge) => (
                    <span
                      className="inline-flex rounded-full border border-orange-300/24 bg-orange-500/12 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-orange-200"
                      key={badge}
                    >
                      {badge}
                    </span>
                  ))}
                </div>
                <h1 className="text-4xl leading-[1.05] font-semibold tracking-[-0.02em] text-white sm:text-[3rem]">
                  Control your files, not just store them.
                </h1>
                <p className="text-sm leading-8 text-white/78 sm:text-base">
                  Vanium gives teams structured control over files, access, and activity - inside one secure
                  workspace.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button asChild className="h-11 rounded-xl px-5 text-sm transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_20px_48px_-24px_rgba(249,115,22,0.72)]">
                    <Link href="/register">
                      Join Closed Beta
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                  <Button asChild className="h-11 rounded-xl px-5 text-sm" variant="outline">
                    <Link href="/login">Sign In</Link>
                  </Button>
                </div>
              </div>
            </div>

            <div className="vanium-glass-soft rounded-[1.5rem] border border-white/16 p-5 shadow-[0_18px_54px_-34px_rgba(3,9,20,0.85)] transition-all duration-300 hover:-translate-y-0.5 hover:border-orange-300/28 hover:shadow-[0_24px_66px_-34px_rgba(249,115,22,0.35)]">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-orange-300">Platform focus</p>
              <div className="mt-4 space-y-3 text-sm text-white/82">
                <p className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-orange-300" />
                  Structured file and workspace hierarchy
                </p>
                <p className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-orange-300" />
                  Permission-aware sharing and access controls
                </p>
                <p className="flex items-center gap-2">
                  <Sparkles className="size-4 text-orange-300" />
                  Activity visibility built for team governance
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden rounded-[1.75rem] border border-white/12 bg-[#09162a]/76 p-6 shadow-[0_34px_102px_-70px_rgba(8,15,30,0.95)] backdrop-blur-xl sm:p-8">
          <div className="pointer-events-none absolute top-[-70px] left-[20%] h-44 w-44 rounded-full bg-orange-400/10 blur-[110px]" />
          <div className="pointer-events-none absolute right-[-60px] bottom-[-80px] h-48 w-48 rounded-full bg-sky-400/8 blur-[110px]" />
          <div className="max-w-2xl space-y-3">
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300">Product Preview</p>
            <h2 className="text-2xl font-semibold text-white sm:text-[2rem]">See how Vanium works</h2>
            <p className="text-sm leading-7 text-white/75 sm:text-base">
              From storage structure to activity visibility, Vanium is designed to make file work easier to control.
            </p>
            <p className="text-xs leading-6 text-white/62">Early preview - interface still evolving.</p>
          </div>
          <div className="mt-6 rounded-[1.4rem] border border-white/14 bg-[linear-gradient(180deg,rgba(5,13,24,0.92),rgba(4,10,20,0.84))] p-4 shadow-[0_28px_84px_-48px_rgba(2,7,18,0.98)] ring-1 ring-white/6 backdrop-blur-xl sm:p-5">
            <div className="overflow-hidden rounded-[1.1rem] border border-white/12 bg-black/35 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05),inset_0_30px_70px_-45px_rgba(249,115,22,0.25)]">
              <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-red-400/75" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-300/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-300/80" />
                <p className="ml-auto text-[0.68rem] uppercase tracking-[0.22em] text-white/45">Vanium workspace</p>
              </div>
              {hasPreviewImage ? (
                <img
                  alt="Vanium product preview"
                  className={`h-auto w-full object-cover transition-opacity duration-300 ${previewImageLoaded ? "opacity-100" : "opacity-0"}`}
                  onLoad={() => setPreviewImageLoaded(true)}
                  src={previewImageUrl ?? undefined}
                />
              ) : (
                <div className="grid min-h-[240px] gap-4 p-5 sm:min-h-[320px] sm:grid-cols-[0.33fr_0.67fr]">
                  <div className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-4">
                    <div className="h-6 w-3/4 rounded-md bg-white/12" />
                    <div className="h-6 w-2/3 rounded-md bg-white/10" />
                    <div className="h-6 w-4/5 rounded-md bg-white/10" />
                    <div className="h-20 rounded-lg border border-dashed border-white/15 bg-black/20" />
                  </div>
                  <div className="space-y-3 rounded-xl border border-white/10 bg-white/6 p-4">
                    <div className="h-8 w-2/3 rounded-md bg-white/15" />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="h-20 rounded-lg bg-white/10" />
                      <div className="h-20 rounded-lg bg-white/10" />
                    </div>
                    <div className="h-28 rounded-lg border border-white/10 bg-black/20" />
                    <p className="text-xs text-white/55">Upload a landing preview from vPanel to replace this mockup.</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="grid gap-5 md:grid-cols-3">
          {[
            {
              title: "Structured Storage",
              description: "Organize files in a clear, hierarchical system instead of chaotic folders.",
              icon: FileStack,
            },
            {
              title: "Built for Collaboration",
              description: "Share, manage access, and work together without losing control.",
              icon: UsersRound,
            },
            {
              title: "Audit & Control",
              description: "Track activity and maintain visibility over every change.",
              icon: ShieldCheck,
            },
          ].map((item) => (
            <article
              className="group rounded-[1.4rem] border border-white/12 bg-[linear-gradient(160deg,rgba(255,255,255,0.1),rgba(255,255,255,0.03))] p-6 shadow-[0_18px_52px_-30px_rgba(4,10,22,0.9)] transition-all duration-300 hover:-translate-y-1 hover:border-orange-300/42 hover:shadow-[0_24px_64px_-28px_rgba(249,115,22,0.58)]"
              key={item.title}
            >
              <div className="inline-flex rounded-xl border border-orange-300/20 bg-orange-500/12 p-2.5 text-orange-200 transition-colors duration-300 group-hover:bg-orange-500/20">
                <item.icon className="size-4" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-white">{item.title}</h2>
              <p className="mt-2 text-sm leading-7 text-white/75">{item.description}</p>
            </article>
          ))}
        </section>

        <section className="rounded-[1.7rem] border border-white/12 bg-[#0a1526]/76 p-6 shadow-[0_26px_80px_-56px_rgba(3,9,20,0.95)] backdrop-blur-xl sm:p-8">
          <h3 className="text-xl font-semibold text-white">Simple flow</h3>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              "Create workspace",
              "Upload & organize files",
              "Share & collaborate",
            ].map((step, index) => (
              <div className="relative" key={step}>
                <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-300">Step {index + 1}</p>
                  <p className="mt-2 flex items-center gap-2 text-sm font-medium text-white/90">
                    <CheckCircle2 className="size-4 text-orange-300" />
                    {step}
                  </p>
                </div>
                {index < 2 ? (
                  <div className="pointer-events-none absolute top-1/2 right-[-14px] hidden h-px w-7 -translate-y-1/2 bg-gradient-to-r from-orange-300/70 to-transparent md:block" />
                ) : null}
              </div>
            ))}
          </div>
        </section>

        <section className="relative overflow-hidden rounded-[1.7rem] border border-orange-300/24 bg-[linear-gradient(135deg,rgba(8,16,29,0.86),rgba(249,115,22,0.16))] px-6 py-8 text-center shadow-[0_34px_94px_-62px_rgba(249,115,22,0.52)] backdrop-blur-xl sm:px-10">
          <div className="pointer-events-none absolute top-[-90px] right-[-60px] h-52 w-52 rounded-full bg-orange-400/14 blur-[120px]" />
          <h4 className="text-2xl font-semibold text-white">Join Vanium closed beta.</h4>
          <p className="mt-2 text-sm text-white/78">Request access to explore our invite-only structured workspace system.</p>
          <div className="mt-5">
            <Button asChild className="h-11 rounded-xl px-6 text-sm transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_22px_52px_-28px_rgba(249,115,22,0.75)]">
              <Link href="/register">
                Request Access
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </section>

        <footer className="flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-sm text-white/55 sm:flex-row">
          <p>Vanium by Vanitech</p>
          <div className="flex items-center gap-4">
            <Link className="transition-colors hover:text-white" href="/login">
              Login
            </Link>
            <Link className="transition-colors hover:text-white" href="/register">
              Register
            </Link>
          </div>
        </footer>
      </div>
    </main>
  );
}

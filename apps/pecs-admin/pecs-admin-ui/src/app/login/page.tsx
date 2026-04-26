"use client";

import { ArrowRight, ShieldCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoMark } from "@/components/ui/logo-mark";
import { apiBaseUrl, login } from "@/lib/api";
import { hasAuthToken, setAuthToken } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hasAuthToken()) {
      router.replace("/dashboard");
    }
  }, [router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await login(email, password);
      setAuthToken(response.access_token);
      router.replace("/dashboard");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="absolute top-0 left-0 h-72 w-72 rounded-full bg-orange-300/25 blur-3xl" />
      <div className="absolute right-0 bottom-0 h-80 w-80 rounded-full bg-zinc-900/10 blur-3xl" />

      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-[2.2rem] border border-white/70 bg-white/84 shadow-[0_36px_120px_-80px_rgba(20,16,12,0.65)] backdrop-blur-xl lg:grid-cols-[1.05fr_0.95fr]">
        <section className="flex flex-col justify-between gap-12 bg-zinc-950 px-8 py-10 text-white sm:px-10 lg:px-12">
          <div className="space-y-8">
            <div className="flex items-center gap-4">
              <LogoMark className="origin-left scale-[1.08]" compact tone="light" />
              <div className="space-y-1">
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-orange-300/88">
                  Vanitech
                </p>
                <div>
                  <p className="text-xl font-semibold text-white sm:text-2xl">PECS Admin</p>
                  <p className="text-sm text-white/58">Storage Entity Cloud Service</p>
                </div>
              </div>
            </div>
            <div className="max-w-md space-y-5">
              <span className="inline-flex rounded-full border border-orange-300/20 bg-orange-400/12 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300">
                Control Center
              </span>
              <h1 className="text-4xl font-semibold tracking-tight sm:text-[2.7rem]">
                Premium admin access for the PECS storage platform.
              </h1>
              <p className="text-sm leading-7 text-white/68 sm:text-base">
                Sign in to manage account plans, audit activity, and the next wave of PECS admin tools
                against the live backend contract.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/90">
                Live API
              </p>
              <p className="mt-3 text-sm font-medium text-white">{apiBaseUrl}</p>
              <p className="mt-2 text-sm leading-6 text-white/60">Connected to the existing PECS backend contract.</p>
            </div>
            <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/90">
                Security
              </p>
              <div className="mt-3 flex items-center gap-2 text-sm font-medium text-white">
                <ShieldCheck className="size-4 text-orange-300" />
                Bearer token session
              </div>
              <p className="mt-2 text-sm leading-6 text-white/60">
                Invalid or expired sessions return to this gate automatically.
              </p>
            </div>
          </div>
        </section>

        <section className="flex items-center px-6 py-8 sm:px-10 lg:px-12">
          <form className="w-full space-y-6" onSubmit={handleSubmit}>
            <div className="space-y-3">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.3em] text-orange-700">
                Vanitech Access
              </p>
              <div className="space-y-2">
                <h2 className="text-3xl font-semibold tracking-tight text-foreground">Sign in to PECS Admin</h2>
                <p className="text-sm leading-6 text-muted-foreground">
                  Use the admin or master admin credentials provisioned for the live PECS backend.
                </p>
              </div>
            </div>

            {error ? (
              <div className="rounded-[1.35rem] border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
                {error}
              </div>
            ) : null}

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground" htmlFor="email">
                  Admin email
                </label>
                <Input
                  autoComplete="email"
                  id="email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="admin@vanitech.io"
                  required
                  type="email"
                  value={email}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground" htmlFor="password">
                  Password
                </label>
                <Input
                  autoComplete="current-password"
                  id="password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  required
                  type="password"
                  value={password}
                />
              </div>
            </div>

            <Button className="h-11 w-full rounded-[1.2rem] text-sm" disabled={loading} type="submit">
              {loading ? "Signing in..." : "Enter control center"}
              <ArrowRight className="size-4" />
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}

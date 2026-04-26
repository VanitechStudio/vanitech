"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { LoadingPanel } from "@/components/state/feedback-state";
import { LogoMark } from "@/components/ui/logo-mark";
import { hasAuthToken } from "@/lib/auth";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    router.replace(hasAuthToken() ? "/dashboard" : "/login");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-lg rounded-[2rem] border border-white/70 bg-white/80 p-8 shadow-[0_28px_90px_-60px_rgba(20,16,12,0.55)] backdrop-blur-xl">
        <LogoMark className="justify-center" full />
        <div className="mt-4 space-y-2 text-center">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-orange-700">Vanitech</p>
          <p className="text-lg font-semibold text-foreground">PECS Admin</p>
        </div>
        <LoadingPanel
          className="mt-8 border-none bg-transparent px-0 py-0 shadow-none"
          description="Restoring your PECS admin workspace and routing you to the right surface."
          title="Opening control center"
        />
      </div>
    </div>
  );
}

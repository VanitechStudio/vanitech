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
      <div className="w-full max-w-lg rounded-[2rem] border border-white/10 bg-[#0b1627]/86 p-8 shadow-[0_28px_90px_-60px_rgba(8,15,30,0.95)] backdrop-blur-xl">
        <LogoMark className="justify-center" compact tone="light" />
        <div className="mt-4 space-y-2 text-center">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-orange-300">Vanitech</p>
          <p className="text-lg font-semibold text-white">PECS Workspace</p>
        </div>
        <LoadingPanel
          className="mt-8 border-none bg-transparent px-0 py-0 shadow-none"
          description="Restoring your PECS user workspace and routing you to the right landing page."
          title="Opening workspace"
        />
      </div>
    </div>
  );
}

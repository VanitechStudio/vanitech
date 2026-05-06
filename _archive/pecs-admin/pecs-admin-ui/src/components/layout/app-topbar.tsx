"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronRight, Copy, LogOut, Search } from "lucide-react";

import { ActionMenu } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { clearAuthToken } from "@/lib/auth";
import { apiBaseUrl } from "@/lib/api";
import { getBreadcrumbs, getRouteMeta } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

function getEnvironmentLabel() {
  return process.env.NODE_ENV === "production" ? "Production" : "Development";
}

export function AppTopbar() {
  const pathname = usePathname();
  const breadcrumbs = getBreadcrumbs(pathname);
  const routeMeta = getRouteMeta(pathname);
  const router = useRouter();
  const { toast } = useToast();

  return (
    <header className="sticky top-0 z-30 border-b border-black/6 bg-[#fbf8f5]/78 backdrop-blur-2xl">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {breadcrumbs.map((crumb, index) => (
                <div className="flex items-center gap-2" key={crumb.href}>
                  {index === breadcrumbs.length - 1 ? (
                    <span className="font-medium text-foreground">{crumb.label}</span>
                  ) : (
                    <Link className="hover:text-foreground" href={crumb.href}>
                      {crumb.label}
                    </Link>
                  )}
                  {index === breadcrumbs.length - 1 ? null : <ChevronRight className="size-4" />}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-orange-100 px-2.5 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-orange-700">
                Vanitech
              </span>
              <span className="text-sm text-muted-foreground">
                {routeMeta.description}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="hidden min-w-[320px] items-center gap-2 rounded-[1.2rem] border border-black/6 bg-white/72 px-3.5 py-2.5 shadow-sm shadow-black/5 md:flex">
              <Search className="size-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                Quick search across PECS admin modules
              </span>
              <span className="ml-auto rounded-full bg-orange-50 px-2 py-1 text-[0.68rem] font-medium text-orange-700">
                Soon
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "rounded-full border border-black/6 bg-white/72 px-3 py-1.5 text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase",
                  pathname === "/dashboard/settings" && "border-orange-200 bg-orange-50 text-orange-800",
                )}
              >
                {getEnvironmentLabel()}
              </span>

              <ActionMenu
                label="Workspace"
                items={[
                  {
                    icon: Copy,
                    label: "Copy API URL",
                    onSelect: async () => {
                      await navigator.clipboard.writeText(apiBaseUrl);
                      toast({
                        description: "The current backend base URL was copied to your clipboard.",
                        title: "API URL copied",
                        tone: "success",
                      });
                    },
                  },
                  {
                    icon: LogOut,
                    label: "Logout",
                    onSelect: () => {
                      clearAuthToken();
                      router.replace("/login");
                    },
                  },
                ]}
              />
              <Button
                className="rounded-[1.2rem] px-4"
                onClick={() => {
                  clearAuthToken();
                  router.replace("/login");
                }}
                type="button"
                variant="outline"
              >
                <LogOut className="size-4" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

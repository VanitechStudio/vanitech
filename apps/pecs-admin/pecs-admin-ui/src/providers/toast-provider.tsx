"use client";

import { CheckCircle2, CircleAlert, Info } from "lucide-react";
import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

type ToastTone = "default" | "error" | "success";

interface ToastInput {
  description?: string;
  title: string;
  tone?: ToastTone;
}

interface ToastRecord extends ToastInput {
  id: number;
}

interface ToastContextValue {
  toast: (input: ToastInput) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);

  const contextValue: ToastContextValue = {
    toast: (input) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);

      setToasts((current) => [...current, { id, ...input }]);

      window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
      }, 4000);
    },
  };

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <div className="pointer-events-none fixed top-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-3 px-4">
        {toasts.map((toast) => {
          const Icon =
            toast.tone === "success"
              ? CheckCircle2
              : toast.tone === "error"
                ? CircleAlert
                : Info;

          return (
            <div
              key={toast.id}
              className={cn(
                "pointer-events-auto rounded-[1.4rem] border border-white/70 bg-white/95 p-4 shadow-[0_24px_70px_-38px_rgba(20,16,12,0.45)] backdrop-blur-xl",
                toast.tone === "error" && "border-red-100 bg-red-50/95",
                toast.tone === "success" && "border-emerald-100 bg-emerald-50/95",
              )}
            >
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    "mt-0.5 rounded-full bg-orange-100 p-2 text-orange-700",
                    toast.tone === "error" && "bg-red-100 text-red-700",
                    toast.tone === "success" && "bg-emerald-100 text-emerald-700",
                  )}
                >
                  <Icon className="size-4" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">{toast.title}</p>
                  {toast.description ? (
                    <p className="text-sm leading-6 text-muted-foreground">{toast.description}</p>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToastContext() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToastContext must be used within ToastProvider");
  }

  return context;
}

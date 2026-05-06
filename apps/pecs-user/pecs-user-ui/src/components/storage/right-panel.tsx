"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, Eye, Info } from "lucide-react";

import { ActivityPanel } from "@/components/storage/activity-panel";
import { DetailsPanel } from "@/components/storage/details-panel";
import { PreviewPanel } from "@/components/storage/preview-panel";
import { Button } from "@/components/ui/button";
import type { EntitySummary } from "@/lib/types";
import { cn } from "@/lib/utils";

type RightPanelTab = "preview" | "details" | "activity";

interface RightPanelProps {
  className?: string;
  selectedEntity: EntitySummary | null;
  workspaceId?: string | null;
}

const tabs: Array<{ icon: typeof Eye; id: RightPanelTab; label: string }> = [
  { icon: Eye, id: "preview", label: "Preview" },
  { icon: Info, id: "details", label: "Details" },
  { icon: Activity, id: "activity", label: "Activity" },
];

export function RightPanel({ className, selectedEntity, workspaceId }: RightPanelProps) {
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<RightPanelTab>("preview");
  const [showBottomFade, setShowBottomFade] = useState(false);

  const tabContent = useMemo(() => {
    if (activeTab === "preview") {
      return <PreviewPanel selectedEntity={selectedEntity} />;
    }

    if (activeTab === "details") {
      return <DetailsPanel selectedEntity={selectedEntity} />;
    }

    return <ActivityPanel selectedEntity={selectedEntity} workspaceId={workspaceId} />;
  }, [activeTab, selectedEntity, workspaceId]);

  const contentKey = `${activeTab}-${selectedEntity?.id ?? "none"}`;

  useEffect(() => {
    function updateFadeState() {
      const node = contentRef.current;
      if (!node) {
        setShowBottomFade(false);
        return;
      }

      const hasOverflow = node.scrollHeight - node.clientHeight > 8;
      const isNearBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 8;
      setShowBottomFade(hasOverflow && !isNearBottom);
    }

    const handle = window.requestAnimationFrame(updateFadeState);
    return () => {
      window.cancelAnimationFrame(handle);
    };
  }, [activeTab, selectedEntity?.id]);

  return (
    <aside
      className={cn(
        "vanium-glass flex max-h-[calc(100vh-23rem)] min-h-[420px] flex-col space-y-5 overflow-hidden rounded-[1.2rem] p-5 transition-colors duration-200",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-300/85">Preview panel</p>
        <p className="text-xs text-slate-400">Workspace</p>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/12 bg-black/20 p-1">
        {tabs.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <Button
              className={cn(
                "h-8 rounded-md px-2 text-xs transition-[transform,box-shadow,background-color,color] duration-200",
                active && "bg-orange-500 text-white hover:bg-orange-500",
              )}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              type="button"
              variant={active ? "default" : "ghost"}
            >
              <tab.icon className="size-3.5" />
              {tab.label}
            </Button>
          );
        })}
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden rounded-[0.95rem] border border-white/10 bg-black/20 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
        <div
          className="vanium-scrollbar h-full overflow-y-auto pr-1"
          key={contentKey}
          onScroll={() => {
            const node = contentRef.current;
            if (!node) {
              return;
            }
            const hasOverflow = node.scrollHeight - node.clientHeight > 8;
            const isNearBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 8;
            setShowBottomFade(hasOverflow && !isNearBottom);
          }}
          ref={contentRef}
        >
          <div className="animate-in fade-in-0 slide-in-from-right-1 duration-200">{tabContent}</div>
        </div>
        {showBottomFade ? (
          <div className="vanium-fade-bottom pointer-events-none absolute inset-x-0 bottom-0 h-14" />
        ) : null}
      </div>
    </aside>
  );
}

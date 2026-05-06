"use client";

import { useEffect, useMemo, useState } from "react";

import { getActivityFeed } from "@/lib/api";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { ActivityFeedItem, EntitySummary } from "@/lib/types";

interface ActivityPanelProps {
  selectedEntity: EntitySummary | null;
  workspaceId?: string | null;
}

export function ActivityPanel({ selectedEntity, workspaceId }: ActivityPanelProps) {
  const [items, setItems] = useState<ActivityFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadActivity() {
      setLoading(true);
      setError(null);

      try {
        const response = await getActivityFeed({
          limit: 20,
          workspaceId: workspaceId ?? undefined,
        });

        if (cancelled) {
          return;
        }

        setItems(response.items ?? []);
      } catch (cause) {
        if (!cancelled) {
          setItems([]);
          setError(cause instanceof Error ? cause.message : "Activity is unavailable right now.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadActivity();

    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  const filteredItems = useMemo(() => {
    if (!selectedEntity) {
      return items.slice(0, 8);
    }

    const byTarget = items.filter((item) => item.target.id === selectedEntity.id);
    if (byTarget.length > 0) {
      return byTarget.slice(0, 8);
    }

    return items.slice(0, 8);
  }, [items, selectedEntity]);

  if (loading) {
    return <p className="text-sm text-slate-300">Loading activity...</p>;
  }

  if (error) {
    return <p className="text-sm text-red-200">{error}</p>;
  }

  if (filteredItems.length === 0) {
    return <p className="text-sm text-slate-300">No activity found for this selection yet.</p>;
  }

  return (
    <div className="space-y-2">
      {filteredItems.map((item) => (
        <div className="rounded-xl border border-white/10 bg-black/20 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition-colors duration-200 hover:bg-white/6" key={item.id}>
          <p className="text-sm font-medium text-white">{item.label}</p>
          <p className="mt-1 text-xs text-slate-300">{item.description}</p>
          <p className="mt-2 text-xs text-slate-400">
            {formatRelativeTime(item.created_at)} • {formatDateTime(item.created_at)}
          </p>
        </div>
      ))}
    </div>
  );
}

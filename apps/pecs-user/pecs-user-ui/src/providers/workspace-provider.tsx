"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { ApiError, getMyWorkspaces, getStorageUsage, getWorkspaceSummary } from "@/lib/api";
import type { Plan, WorkspaceItem, WorkspaceSummaryResponse } from "@/lib/types";
import { getSelectedWorkspace, rememberSelectedWorkspace } from "@/lib/workspace";


interface WorkspaceContextValue {
  isWriteBlocked: boolean;
  isQuotaExceeded: boolean;
  isReadOnly: boolean;
  isSuspended: boolean;
  loading: boolean;
  loadingSummary: boolean;
  plan: Plan | null;
  quota: { storageBytes: number };
  selectedWorkspace: WorkspaceItem | null;
  selectedWorkspaceId: string | null;
  setSelectedWorkspaceId: (workspaceId: string) => void;
  status: string | null;
  summary: WorkspaceSummaryResponse | null;
  summaryError: string | null;
  usage: { usedBytes: number; quotaBytes: number; percent: number };
  writeBlockReason: string | null;
  workspaces: WorkspaceItem[];
  workspacesError: string | null;
  refreshSummary: () => Promise<void>;
  refreshWorkspaces: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function pickWorkspaceId(workspaces: WorkspaceItem[], preferredWorkspaceId: string | null) {
  if (preferredWorkspaceId && workspaces.some((workspace) => workspace.id === preferredWorkspaceId)) {
    return preferredWorkspaceId;
  }

  const defaultWorkspace = workspaces.find((workspace) => workspace.is_default);
  if (defaultWorkspace) {
    return defaultWorkspace.id;
  }

  return workspaces[0]?.id ?? null;
}

function extractErrorMessage(cause: unknown, fallbackMessage: string) {
  if (cause instanceof ApiError) {
    return cause.message;
  }

  if (cause instanceof Error) {
    return cause.message;
  }

  return fallbackMessage;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [workspacesError, setWorkspacesError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedWorkspaceId, setSelectedWorkspaceIdState] = useState<string | null>(null);
  const [summary, setSummary] = useState<WorkspaceSummaryResponse | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  const selectedWorkspace = useMemo(
    () => workspaces.find((workspace) => workspace.id === selectedWorkspaceId) ?? null,
    [selectedWorkspaceId, workspaces],
  );
  const status = summary?.workspace?.status ?? selectedWorkspace?.status ?? null;
  const normalizedWorkspaceStatus = (status ?? "").toLowerCase();
  const isSuspended = ["disabled", "suspended", "expired", "archived", "inactive"].includes(normalizedWorkspaceStatus);
  const usedBytes = Number(summary?.storage_used_bytes ?? selectedWorkspace?.storage_used_bytes ?? 0);
  const quotaBytes = Number(summary?.storage_quota_bytes ?? selectedWorkspace?.storage_quota_bytes ?? 0);
  const percent = quotaBytes > 0 ? Math.min(100, Math.round((usedBytes / quotaBytes) * 100)) : 0;
  const plan = (summary?.plan ?? selectedWorkspace?.plan ?? null) as Plan | null;
  const quota = { storageBytes: Math.max(0, quotaBytes) };
  const usage = {
    usedBytes: Math.max(0, usedBytes),
    quotaBytes: Math.max(0, quotaBytes),
    percent,
  };
  const isQuotaExceeded = usage.quotaBytes > 0 && usage.usedBytes >= usage.quotaBytes;
  const isReadOnly = isSuspended;
  const isWriteBlocked = isReadOnly || isQuotaExceeded;
  const writeBlockReason = isReadOnly
    ? "This workspace is read-only because workspace access is suspended."
    : isQuotaExceeded
      ? "Storage quota exceeded."
      : null;

  const setSelectedWorkspaceId = useCallback(
    (workspaceId: string) => {
      const normalizedWorkspaceId = workspaceId.trim();
      if (!normalizedWorkspaceId) {
        return;
      }

      const workspace = workspaces.find((candidate) => candidate.id === normalizedWorkspaceId);
      if (!workspace) {
        return;
      }

      rememberSelectedWorkspace({
        id: workspace.id,
        name: workspace.name,
        type: workspace.type,
      });
      setSelectedWorkspaceIdState(workspace.id);
    },
    [workspaces],
  );

  const refreshWorkspaces = useCallback(async () => {
    setLoading(true);
    setWorkspacesError(null);

    try {
      const response = await getMyWorkspaces();
      const nextWorkspaces = response.workspaces ?? [];
      setWorkspaces(nextWorkspaces);

      const preferredWorkspaceId = getSelectedWorkspace()?.id ?? null;
      const resolvedWorkspaceId = pickWorkspaceId(nextWorkspaces, preferredWorkspaceId);
      setSelectedWorkspaceIdState(resolvedWorkspaceId);

      if (resolvedWorkspaceId) {
        const workspace = nextWorkspaces.find((item) => item.id === resolvedWorkspaceId);
        if (workspace) {
          rememberSelectedWorkspace({
            id: workspace.id,
            name: workspace.name,
            type: workspace.type,
          });
        }
      }
    } catch (cause) {
      setWorkspacesError(extractErrorMessage(cause, "Workspace directory is unavailable right now."));
      setWorkspaces([]);
      setSelectedWorkspaceIdState(null);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshSummary = useCallback(async () => {
    if (!selectedWorkspaceId) {
      setSummary(null);
      setSummaryError(null);
      return;
    }

    setLoadingSummary(true);
    setSummaryError(null);

    try {
      const [nextSummary, usageSummary] = await Promise.all([
        getWorkspaceSummary(selectedWorkspaceId),
        getStorageUsage({ workspaceId: selectedWorkspaceId }),
      ]);
      setSummary({
        ...nextSummary,
        computed_at: usageSummary.computed_at ?? nextSummary.computed_at,
        files_count: usageSummary.file_count,
        folders_count: usageSummary.folder_count,
        storage_quota_bytes: usageSummary.storage_quota_bytes,
        storage_used_bytes: usageSummary.storage_used_bytes,
      });
    } catch (cause) {
      setSummary(null);
      setSummaryError(extractErrorMessage(cause, "Workspace summary is unavailable right now."));
    } finally {
      setLoadingSummary(false);
    }
  }, [selectedWorkspaceId]);

  useEffect(() => {
    void refreshWorkspaces();
  }, [refreshWorkspaces]);

  useEffect(() => {
    void refreshSummary();
  }, [refreshSummary]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      isWriteBlocked,
      isQuotaExceeded,
      isReadOnly,
      isSuspended,
      loading,
      loadingSummary,
      plan,
      quota,
      selectedWorkspace,
      selectedWorkspaceId,
      setSelectedWorkspaceId,
      status,
      summary,
      summaryError,
      usage,
      writeBlockReason,
      workspaces,
      workspacesError,
      refreshSummary,
      refreshWorkspaces,
    }),
    [
      isWriteBlocked,
      isQuotaExceeded,
      isReadOnly,
      isSuspended,
      loading,
      loadingSummary,
      plan,
      quota,
      refreshSummary,
      refreshWorkspaces,
      selectedWorkspace,
      selectedWorkspaceId,
      setSelectedWorkspaceId,
      status,
      summary,
      summaryError,
      usage,
      writeBlockReason,
      workspaces,
      workspacesError,
    ],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspaceContext() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspaceContext must be used within WorkspaceProvider");
  }

  return context;
}

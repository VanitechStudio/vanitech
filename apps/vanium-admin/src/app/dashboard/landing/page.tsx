"use client";

import { CalendarClock, ImagePlus, Pencil, RefreshCw, ShieldAlert, Trash2, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { AdminDataTable, AdminTableCell, AdminTableHead, AdminTableRow } from "@/components/tables/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { clearAuthToken, getLoginRedirectForAuthStatus } from "@/lib/auth";
import { formatBytes, formatDateTime } from "@/lib/format";
import type { LandingAssetItem } from "@/lib/types";
import {
  API_BASE_URL,
  ApiError,
  deleteLandingAsset,
  getFriendlyAuthError,
  isAuthApiError,
  listLandingAssets,
  updateLandingAsset,
  uploadLandingAsset,
} from "@/services/api-client";

interface UploadFormState {
  key: string;
  title: string;
  description: string;
  isActive: boolean;
  sortOrder: string;
  file: File | null;
}

interface EditFormState {
  title: string;
  description: string;
  isActive: boolean;
  sortOrder: string;
}

const INITIAL_UPLOAD_FORM: UploadFormState = {
  key: "product_preview",
  title: "",
  description: "",
  isActive: true,
  sortOrder: "0",
  file: null,
};

const LANDING_SLOT_OPTIONS = [
  {
    key: "product_preview",
    label: "Product Preview",
    description: "See how Vanium works",
  },
  {
    key: "hero_background",
    label: "Hero Background",
    description: "Landing hero background visual",
  },
  {
    key: "feature_card_1",
    label: "Feature Card 1",
    description: "First value proposition card visual",
  },
  {
    key: "feature_card_2",
    label: "Feature Card 2",
    description: "Second value proposition card visual",
  },
  {
    key: "feature_card_3",
    label: "Feature Card 3",
    description: "Third value proposition card visual",
  },
] as const;

function resolveAssetUrl(rawUrl: string | null | undefined) {
  const normalized = (rawUrl || "").trim();
  if (!normalized) {
    return null;
  }
  if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
    return normalized;
  }
  return `${API_BASE_URL}${normalized.startsWith("/") ? normalized : `/${normalized}`}`;
}

function normalizeSortOrder(rawValue: string) {
  const parsed = Number.parseInt(rawValue, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function LandingAssetsPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [assets, setAssets] = useState<LandingAssetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const [uploadForm, setUploadForm] = useState<UploadFormState>(INITIAL_UPLOAD_FORM);
  const [uploadSubmitting, setUploadSubmitting] = useState(false);

  const [editTarget, setEditTarget] = useState<LandingAssetItem | null>(null);
  const [editForm, setEditForm] = useState<EditFormState | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<LandingAssetItem | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  const handleUnauthorized = useCallback(
    (cause: unknown) => {
      if (isAuthApiError(cause)) {
        clearAuthToken();
        router.replace(getLoginRedirectForAuthStatus(cause.status));
        return true;
      }
      return false;
    },
    [router],
  );

  const loadAssets = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setPermissionDenied(false);

    try {
      const response = await listLandingAssets();
      setAssets(response);
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }

      if (cause instanceof ApiError && cause.status === 403) {
        setPermissionDenied(true);
        setLoadError("Only super admin can manage landing assets.");
      } else {
        const description = getFriendlyAuthError(cause);
        setLoadError(description);
      }
      setAssets([]);
    } finally {
      setLoading(false);
    }
  }, [handleUnauthorized]);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  const previewUrl = useMemo(() => {
    if (!uploadForm.file) {
      return null;
    }
    return URL.createObjectURL(uploadForm.file);
  }, [uploadForm.file]);

  const selectedSlot = useMemo(() => {
    return (
      LANDING_SLOT_OPTIONS.find((slot) => slot.key === uploadForm.key) ??
      LANDING_SLOT_OPTIONS[0]
    );
  }, [uploadForm.key]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function updateUploadForm<Key extends keyof UploadFormState>(key: Key, value: UploadFormState[Key]) {
    setUploadForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function handleUpload() {
    if (!uploadForm.key.trim()) {
      toast({
        title: "Landing key is required",
        description: "Set a slot key such as product_preview before uploading.",
        tone: "default",
      });
      return;
    }

    if (!uploadForm.file) {
      toast({
        title: "Select an image",
        description: "Choose a PNG, JPG, or WEBP image before uploading.",
        tone: "default",
      });
      return;
    }

    setUploadSubmitting(true);
    try {
      await uploadLandingAsset({
        key: uploadForm.key,
        title: uploadForm.title || undefined,
        description: uploadForm.description || undefined,
        is_active: uploadForm.isActive,
        sort_order: normalizeSortOrder(uploadForm.sortOrder),
        image: uploadForm.file,
      });

      toast({
        title: "Landing asset updated",
        description: "Your landing preview is now available to the public site.",
        tone: "success",
      });
      setUploadForm(INITIAL_UPLOAD_FORM);
      await loadAssets();
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }
      const description = cause instanceof ApiError ? cause.message : "Unable to upload landing asset.";
      toast({
        title: "Upload failed",
        description,
        tone: "error",
      });
    } finally {
      setUploadSubmitting(false);
    }
  }

  function openEditModal(asset: LandingAssetItem) {
    setEditTarget(asset);
    setEditForm({
      title: asset.title || "",
      description: asset.description || "",
      isActive: Boolean(asset.is_active),
      sortOrder: String(asset.sort_order ?? 0),
    });
  }

  async function handleUpdateMetadata() {
    if (!editTarget || !editForm) {
      return;
    }

    setEditSubmitting(true);
    try {
      await updateLandingAsset(editTarget.id, {
        title: editForm.title || null,
        description: editForm.description || null,
        is_active: editForm.isActive,
        sort_order: normalizeSortOrder(editForm.sortOrder),
      });
      toast({
        title: "Landing asset updated",
        description: "Metadata changes are now saved.",
        tone: "success",
      });
      setEditTarget(null);
      setEditForm(null);
      await loadAssets();
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }
      const description = cause instanceof ApiError ? cause.message : "Unable to update landing asset.";
      toast({
        title: "Update failed",
        description,
        tone: "error",
      });
    } finally {
      setEditSubmitting(false);
    }
  }

  async function handleDeleteAsset() {
    if (!deleteTarget) {
      return;
    }

    setDeleteSubmitting(true);
    try {
      await deleteLandingAsset(deleteTarget.id);
      toast({
        title: "Landing asset deleted",
        description: "The selected asset has been removed.",
        tone: "success",
      });
      setDeleteTarget(null);
      await loadAssets();
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }
      const description = cause instanceof ApiError ? cause.message : "Unable to delete landing asset.";
      toast({
        title: "Delete failed",
        description,
        tone: "error",
      });
    } finally {
      setDeleteSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader
        actions={(
          <Button className="h-9 rounded-xl px-3" onClick={() => void loadAssets()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh
          </Button>
        )}
        badges={[
          { label: "Public site", tone: "default" },
          { label: `${assets.length} assets`, tone: "neutral" },
        ]}
        description="Manage the images used on the public Vanium landing page."
        meta={[
          { label: "Active", value: String(assets.filter((asset) => asset.is_active).length) },
          { label: "Inactive", value: String(assets.filter((asset) => !asset.is_active).length) },
        ]}
        title="Landing Assets"
      />

      <SectionCard
        description="Upload or replace landing visuals. The product_preview slot is used in the main landing showcase."
        title="Upload asset"
      >
        <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--text-muted)]">Landing slot</span>
                <Select onValueChange={(value) => updateUploadForm("key", value)} value={uploadForm.key}>
                  <SelectTrigger className="h-10 w-full rounded-lg bg-black/25">
                    <SelectValue placeholder="Select landing slot" />
                  </SelectTrigger>
                  <SelectContent>
                    {LANDING_SLOT_OPTIONS.map((slot) => (
                      <SelectItem key={slot.key} value={slot.key}>
                        {slot.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-[var(--text-soft)]">{selectedSlot.description}</p>
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--text-muted)]">Sort order</span>
                <Input
                  className="h-10 rounded-lg bg-black/25"
                  onChange={(event) => updateUploadForm("sortOrder", event.target.value)}
                  placeholder="0"
                  type="number"
                  value={uploadForm.sortOrder}
                />
              </label>
            </div>

            <label className="space-y-1.5 text-sm">
              <span className="text-[var(--text-muted)]">Title</span>
              <Input
                className="h-10 rounded-lg bg-black/25"
                onChange={(event) => updateUploadForm("title", event.target.value)}
                placeholder="Product preview"
                value={uploadForm.title}
              />
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="text-[var(--text-muted)]">Description</span>
              <textarea
                className="w-full rounded-lg border border-white/12 bg-black/25 px-3 py-2.5 text-sm text-[var(--text-main)] outline-none transition focus:border-orange-300/45 focus:ring-2 focus:ring-orange-400/20"
                onChange={(event) => updateUploadForm("description", event.target.value)}
                placeholder="Short context for the landing visual."
                rows={3}
                value={uploadForm.description}
              />
            </label>

            <label className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
              <input
                checked={uploadForm.isActive}
                className="h-4 w-4 accent-orange-500"
                onChange={(event) => updateUploadForm("isActive", event.target.checked)}
                type="checkbox"
              />
              Publish this asset on the public landing page
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="text-[var(--text-muted)]">Image file</span>
              <Input
                accept="image/png,image/jpeg,image/webp"
                className="h-10 rounded-lg bg-black/25 file:mr-3 file:rounded-md file:border-0 file:bg-orange-500/18 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-orange-100"
                onChange={(event) => updateUploadForm("file", event.target.files?.[0] ?? null)}
                type="file"
              />
            </label>

            <div className="flex flex-wrap gap-2">
              <Button className="h-9 rounded-lg px-3" disabled={uploadSubmitting || permissionDenied} onClick={() => void handleUpload()} type="button">
                <Upload className="size-4" />
                {uploadSubmitting ? "Uploading..." : "Upload / Replace"}
              </Button>
            </div>
          </div>

          <div className="rounded-[1.2rem] border border-white/12 bg-black/24 p-4">
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-orange-300">Preview</p>
            <div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-black/35">
              {previewUrl ? (
                <img alt="Landing asset preview" className="h-auto w-full object-cover" src={previewUrl} />
              ) : (
                <div className="flex min-h-[220px] items-center justify-center p-4 text-center text-sm text-[var(--text-soft)]">
                  <div>
                    <ImagePlus className="mx-auto mb-2 size-5 text-orange-300/80" />
                    Select an image to preview before upload.
                  </div>
                </div>
              )}
            </div>
            <p className="mt-3 text-xs text-[var(--text-soft)]">
              Allowed types: PNG, JPG, WEBP. Max file size is enforced by backend policy.
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        description="Review current assets and adjust metadata, status, or remove old visuals."
        title="Asset library"
      >
        {permissionDenied ? (
          <ErrorState
            description="Only super admin can manage landing assets."
            title="Permission required"
          />
        ) : loadError ? (
          <ErrorState
            actionLabel="Try again"
            description={loadError}
            onAction={() => {
              void loadAssets();
            }}
            title="Unable to load landing assets"
          />
        ) : loading ? (
          <TableSkeleton rows={6} />
        ) : assets.length === 0 ? (
          <EmptyState
            description="Upload your first landing image to power the public product preview section."
            title="No landing assets yet"
          />
        ) : (
          <AdminDataTable caption={`Showing ${assets.length} landing assets`}>
            <thead>
              <tr>
                <AdminTableHead>Preview</AdminTableHead>
                <AdminTableHead>Key</AdminTableHead>
                <AdminTableHead>Details</AdminTableHead>
                <AdminTableHead>Status</AdminTableHead>
                <AdminTableHead>Updated</AdminTableHead>
                <AdminTableHead>Actions</AdminTableHead>
              </tr>
            </thead>
            <tbody>
              {assets.map((asset) => {
                const resolvedImageUrl = resolveAssetUrl(asset.image_url);
                return (
                  <AdminTableRow key={asset.id}>
                    <AdminTableCell>
                      <div className="h-16 w-28 overflow-hidden rounded-lg border border-white/12 bg-black/30">
                        {resolvedImageUrl ? (
                          <img alt={asset.title || asset.key} className="h-full w-full object-cover" src={resolvedImageUrl} />
                        ) : null}
                      </div>
                    </AdminTableCell>
                    <AdminTableCell className="font-medium">{asset.key}</AdminTableCell>
                    <AdminTableCell>
                      <div className="space-y-1">
                        <p className="font-medium text-[var(--text-main)]">{asset.title || "Untitled asset"}</p>
                        <p className="text-xs text-[var(--text-soft)]">{asset.description || "No description"}</p>
                        <p className="text-xs text-[var(--text-soft)]">
                          {asset.content_type} • {formatBytes(asset.size_bytes)}
                        </p>
                      </div>
                    </AdminTableCell>
                    <AdminTableCell>
                      <Badge tone={asset.is_active ? "success" : "warning"}>{asset.is_active ? "active" : "inactive"}</Badge>
                    </AdminTableCell>
                    <AdminTableCell>
                      <div className="space-y-1">
                        <p>{formatDateTime(asset.updated_at)}</p>
                        <p className="text-xs text-[var(--text-soft)]">Sort: {asset.sort_order}</p>
                      </div>
                    </AdminTableCell>
                    <AdminTableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button className="h-8 rounded-lg px-2.5" onClick={() => openEditModal(asset)} size="sm" type="button" variant="outline">
                          <Pencil className="size-3.5" />
                          Edit
                        </Button>
                        <Button
                          className="h-8 rounded-lg px-2.5"
                          onClick={() => setDeleteTarget(asset)}
                          size="sm"
                          type="button"
                          variant="destructive"
                        >
                          <Trash2 className="size-3.5" />
                          Delete
                        </Button>
                      </div>
                    </AdminTableCell>
                  </AdminTableRow>
                );
              })}
            </tbody>
          </AdminDataTable>
        )}
      </SectionCard>

      {editTarget && editForm ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="vanium-glass w-full max-w-xl rounded-[1.5rem] p-6 shadow-[var(--glass-shadow-lg)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-[var(--text-strong)]">Edit landing asset</h2>
                <p className="mt-1 text-sm text-[var(--text-subtle)]">Update metadata and publish status.</p>
              </div>
              <button
                className="rounded-lg border border-white/12 p-2 text-[var(--text-soft)] transition hover:border-white/24 hover:text-[var(--text-main)]"
                onClick={() => {
                  setEditTarget(null);
                  setEditForm(null);
                }}
                type="button"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--text-muted)]">Title</span>
                <Input
                  className="h-10 rounded-lg bg-black/25"
                  onChange={(event) => setEditForm((current) => (current ? { ...current, title: event.target.value } : current))}
                  value={editForm.title}
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--text-muted)]">Description</span>
                <textarea
                  className="w-full rounded-lg border border-white/12 bg-black/25 px-3 py-2.5 text-sm text-[var(--text-main)] outline-none transition focus:border-orange-300/45 focus:ring-2 focus:ring-orange-400/20"
                  onChange={(event) => setEditForm((current) => (current ? { ...current, description: event.target.value } : current))}
                  rows={3}
                  value={editForm.description}
                />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-sm">
                  <span className="text-[var(--text-muted)]">Sort order</span>
                  <Input
                    className="h-10 rounded-lg bg-black/25"
                    onChange={(event) => setEditForm((current) => (current ? { ...current, sortOrder: event.target.value } : current))}
                    type="number"
                    value={editForm.sortOrder}
                  />
                </label>
                <label className="flex items-center gap-2 pt-7 text-sm text-[var(--text-muted)]">
                  <input
                    checked={editForm.isActive}
                    className="h-4 w-4 accent-orange-500"
                    onChange={(event) => setEditForm((current) => (current ? { ...current, isActive: event.target.checked } : current))}
                    type="checkbox"
                  />
                  Publish on landing page
                </label>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button
                className="h-9 rounded-lg px-3"
                onClick={() => {
                  setEditTarget(null);
                  setEditForm(null);
                }}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button className="h-9 rounded-lg px-3" disabled={editSubmitting} onClick={() => void handleUpdateMetadata()} type="button">
                {editSubmitting ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-[1.5rem] border border-red-400/28 bg-[#150e12]/95 p-6 shadow-[0_30px_90px_-56px_rgba(248,113,113,0.56)]">
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-red-500/18 p-2.5 text-red-100">
                <ShieldAlert className="size-4" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">Delete landing asset?</h2>
                <p className="mt-1 text-sm text-red-100/85">
                  This will remove <span className="font-semibold">{deleteTarget.key}</span> from the public landing page.
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-red-300/22 bg-red-500/12 px-3 py-2.5 text-xs text-red-100/90">
              <p className="flex items-center gap-1.5">
                <CalendarClock className="size-3.5" />
                Last updated {formatDateTime(deleteTarget.updated_at)}
              </p>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button className="h-9 rounded-lg px-3" disabled={deleteSubmitting} onClick={() => setDeleteTarget(null)} type="button" variant="outline">
                Cancel
              </Button>
              <Button className="h-9 rounded-lg px-3" disabled={deleteSubmitting} onClick={() => void handleDeleteAsset()} type="button" variant="destructive">
                {deleteSubmitting ? "Deleting..." : "Delete asset"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

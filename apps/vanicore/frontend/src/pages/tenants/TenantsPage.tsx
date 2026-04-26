import type { ColumnDef } from "@tanstack/react-table";
import axios from "axios";
import { Plus, Trash2, X } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import Container from "../../components/ui/Container";
import DataTable from "../../components/ui/DataTable";
import EmptyState from "../../components/ui/EmptyState";
import LoadingState from "../../components/ui/LoadingState";
import SectionHeader from "../../components/ui/SectionHeader";
import { getProducts, type ProductRecord } from "../../services/productService";
import {
  createTenant,
  deleteTenant,
  getTenants,
  type TenantRecord,
} from "../../services/tenantService";

const tenantPlanOptions = [
  "trial",
  "starter",
  "business",
  "enterprise",
] as const;

type TenantPlan = (typeof tenantPlanOptions)[number];

function statusBadgeClass(status: string) {
  const normalized = status.toLowerCase();
  const baseClass =
    "inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.08em]";

  if (normalized === "active") {
    return `${baseClass} border-emerald-500/35 bg-emerald-500/15 text-emerald-300`;
  }

  if (normalized === "pending") {
    return `${baseClass} border-amber-500/35 bg-amber-500/15 text-amber-300`;
  }

  if (normalized === "provisioning") {
    return `${baseClass} border-[color:var(--accent)]/45 bg-[color:var(--color-accent-soft)] text-[color:var(--accent)]`;
  }

  if (normalized === "failed") {
    return `${baseClass} border-rose-500/35 bg-rose-500/15 text-rose-300`;
  }

  if (normalized === "suspended") {
    return `${baseClass} border-zinc-500/35 bg-zinc-500/15 text-zinc-300`;
  }

  return `${baseClass} border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] text-[color:var(--color-text-secondary)]`;
}

function inputClass() {
  return "h-11 w-full rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] px-3 text-sm text-[color:var(--color-text-primary)] outline-none transition-colors placeholder:text-[color:var(--color-text-secondary)] focus:border-[color:var(--accent)]";
}

function normalizeSlugCandidate(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[_\s]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function logErrorInDevelopment(context: string, error: unknown) {
  if (!import.meta.env.DEV) {
    return;
  }

  if (axios.isAxiosError(error)) {
    console.error(`[TenantsPage] ${context}`, {
      status: error.response?.status,
      data: error.response?.data,
      headers: error.response?.headers,
      url: error.config?.url,
      method: error.config?.method,
      error,
    });
    return;
  }

  console.error(`[TenantsPage] ${context}`, error);
}

function resolveFriendlyError(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const responseData = error.response?.data;

    if (responseData && typeof responseData === "object") {
      const detail = (responseData as Record<string, unknown>).detail;
      if (typeof detail === "string" && detail.trim()) {
        return detail;
      }

      if (Array.isArray(detail) && detail.length > 0) {
        const validationMessage = detail
          .map((item) => {
            if (typeof item === "string") {
              return item;
            }

            if (!item || typeof item !== "object") {
              return "";
            }

            const itemRecord = item as Record<string, unknown>;
            const msg =
              typeof itemRecord.msg === "string" && itemRecord.msg.trim()
                ? itemRecord.msg
                : "Validation error";

            const locValue = itemRecord.loc;
            const loc = Array.isArray(locValue)
              ? locValue
                  .filter(
                    (segment): segment is string | number =>
                      typeof segment === "string" || typeof segment === "number"
                  )
                  .join(".")
              : typeof locValue === "string"
                ? locValue
                : "";

            return loc ? `${loc}: ${msg}` : msg;
          })
          .filter((message) => Boolean(message))
          .join("; ");

        if (validationMessage) {
          return validationMessage;
        }
      }

      const message = (responseData as Record<string, unknown>).message;
      if (typeof message === "string" && message.trim()) {
        return message;
      }
    }
  }

  return fallback;
}

export default function TenantsPage() {
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [isCreatingTenant, setIsCreatingTenant] = useState(false);
  const [deletingTenantId, setDeletingTenantId] = useState<string | null>(null);
  const [tenantName, setTenantName] = useState("");
  const [tenantSlug, setTenantSlug] = useState("");
  const [tenantSubdomain, setTenantSubdomain] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [tenantPlan, setTenantPlan] = useState<TenantPlan>("trial");
  const [hasEditedSlug, setHasEditedSlug] = useState(false);
  const [hasEditedSubdomain, setHasEditedSubdomain] = useState(false);
  const [tenantToDelete, setTenantToDelete] = useState<TenantRecord | null>(null);

  const loadTenants = useCallback(async (showLoader = true) => {
    if (showLoader) {
      setIsLoading(true);
    }

    try {
      const response = await getTenants();
      setTenants(response);
    } catch (error) {
      logErrorInDevelopment("failed to load tenants", error);
      toast.error(resolveFriendlyError(error, "Could not load tenants. Please try again."));
      setTenants([]);
    } finally {
      if (showLoader) {
        setIsLoading(false);
      }
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setIsLoadingProducts(true);

    try {
      const response = await getProducts();
      setProducts(response);
      setSelectedProductId((currentProductId) => {
        if (currentProductId && response.some((product) => product.id === currentProductId)) {
          return currentProductId;
        }

        return response[0]?.id ?? "";
      });
    } catch (error) {
      logErrorInDevelopment("failed to load products", error);
      setProducts([]);
      setSelectedProductId("");
      toast.error(resolveFriendlyError(error, "Could not load products. Please try again."));
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    void loadTenants();
  }, [loadTenants]);

  useEffect(() => {
    if (!isCreateModalOpen) {
      return;
    }

    void loadProducts();
  }, [isCreateModalOpen, loadProducts]);

  useEffect(() => {
    if (!isCreateModalOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isCreatingTenant) {
        setIsCreateModalOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isCreateModalOpen, isCreatingTenant]);

  useEffect(() => {
    if (!tenantToDelete) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !deletingTenantId) {
        setTenantToDelete(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [tenantToDelete, deletingTenantId]);

  const openCreateModal = () => {
    setTenantName("");
    setTenantSlug("");
    setTenantSubdomain("");
    setTenantPlan("trial");
    setSelectedProductId("");
    setHasEditedSlug(false);
    setHasEditedSubdomain(false);
    setIsCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    if (isCreatingTenant) {
      return;
    }

    setIsCreateModalOpen(false);
  };

  const closeDeleteModal = () => {
    if (deletingTenantId) {
      return;
    }

    setTenantToDelete(null);
  };

  const handleTenantNameChange = (value: string) => {
    setTenantName(value);
    const suggestion = normalizeSlugCandidate(value);

    if (!hasEditedSlug) {
      setTenantSlug(suggestion);
    }

    if (!hasEditedSubdomain) {
      setTenantSubdomain(suggestion);
    }
  };

  const handleCreateTenant = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const normalizedName = tenantName.trim();
    const normalizedSlug = normalizeSlugCandidate(tenantSlug);
    const normalizedSubdomain = normalizeSlugCandidate(tenantSubdomain);

    if (!normalizedName) {
      toast.error("Tenant name is required.");
      return;
    }

    if (!normalizedSlug) {
      toast.error("Tenant slug is required.");
      return;
    }

    if (!selectedProductId) {
      toast.error("Please select a product.");
      return;
    }

    setIsCreatingTenant(true);

    try {
      const createdTenant = await createTenant({
        name: normalizedName,
        product_id: selectedProductId,
        slug: normalizedSlug,
        subdomain: normalizedSubdomain ? normalizedSubdomain : null,
        plan: tenantPlan,
      });

      const provisionStatus = createdTenant.provision_status.toLowerCase();
      if (provisionStatus === "active") {
        toast.success("Tenant created and provisioned automatically.");
      } else if (provisionStatus === "failed") {
        toast.error(
          "Tenant created, but auto-provisioning failed. Retry from Orchestration."
        );
      } else if (provisionStatus === "provisioning") {
        toast.success("Tenant created. Auto-provisioning is running.");
      } else {
        toast.success("Tenant created. Auto-provisioning is pending.");
      }

      setIsCreateModalOpen(false);
      setTenantName("");
      setTenantSlug("");
      setTenantSubdomain("");
      setTenantPlan("trial");
      setHasEditedSlug(false);
      setHasEditedSubdomain(false);
      await loadTenants(false);
    } catch (error) {
      logErrorInDevelopment("failed to create tenant", error);
      toast.error(resolveFriendlyError(error, "Could not create tenant."));
    } finally {
      setIsCreatingTenant(false);
    }
  };

  const handleDeleteTenant = async () => {
    if (!tenantToDelete) {
      return;
    }

    setDeletingTenantId(tenantToDelete.id);

    try {
      await deleteTenant(tenantToDelete.id);
      toast.success("Tenant deleted");
      setTenantToDelete(null);
      await loadTenants(false);
    } catch (error) {
      logErrorInDevelopment("failed to delete tenant", error);
      toast.error(resolveFriendlyError(error, "Could not delete tenant."));
    } finally {
      setDeletingTenantId(null);
    }
  };

  const columns = useMemo<ColumnDef<TenantRecord>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Tenant",
        cell: ({ row }) => (
          <span className="font-semibold text-[color:var(--color-text-primary)]">
            {row.original.name}
          </span>
        ),
      },
      {
        accessorKey: "product_id",
        header: "Product",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[color:var(--color-text-secondary)]">
            {row.original.product_id}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <span className={statusBadgeClass(row.original.status)}>
            {row.original.status}
          </span>
        ),
      },
      {
        accessorKey: "plan",
        header: "Plan",
      },
      {
        accessorKey: "provision_status",
        header: "Provision",
        cell: ({ row }) => (
          <span className={statusBadgeClass(row.original.provision_status)}>
            {row.original.provision_status}
          </span>
        ),
      },
      {
        accessorKey: "subdomain",
        header: "Subdomain",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[color:var(--color-text-secondary)]">
            {row.original.subdomain ?? "-"}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
          const tenant = row.original;
          const isDeleting = deletingTenantId === tenant.id;

          return (
            <button
              type="button"
              onClick={() => setTenantToDelete(tenant)}
              disabled={Boolean(deletingTenantId)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {isDeleting ? "Deleting..." : "Delete"}
            </button>
          );
        },
      },
    ],
    [deletingTenantId]
  );

  return (
    <>
      <Container size="large">
        <div className="space-y-[var(--section-gap)]">
          <SectionHeader
            title="Tenants"
            description="Track onboarding, provisioning, and runtime posture across tenants."
            action={
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 rounded-lg bg-[color:var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                Create Tenant
              </button>
            }
          />

          <DataTable
            columns={columns}
            data={tenants}
            isLoading={isLoading}
            searchPlaceholder="Search tenants, products, plans, or domains"
            emptyTitle="No tenants available"
            emptyDescription="No tenants have been provisioned yet."
            initialPageSize={5}
          />
        </div>
      </Container>

      {isCreateModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeCreateModal();
            }
          }}
        >
          <div className="w-full max-w-xl rounded-[var(--card-radius)] border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] shadow-[var(--card-shadow)]">
            <div className="flex items-start justify-between gap-3 border-b border-[color:var(--color-border)] px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
                  Create Tenant
                </h2>
                <p className="mt-1 text-sm text-[color:var(--color-text-secondary)]">
                  Create a tenant and link it to an existing product.
                </p>
              </div>

              <button
                type="button"
                onClick={closeCreateModal}
                disabled={isCreatingTenant}
                className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] p-2 text-[color:var(--color-text-secondary)] transition-colors hover:bg-[color:var(--color-bg-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                aria-label="Close create tenant modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-6 py-5">
              {isLoadingProducts ? (
                <LoadingState rows={3} />
              ) : products.length === 0 ? (
                <EmptyState
                  title="No products available"
                  description="Create a product first, then create a tenant."
                />
              ) : (
                <form className="space-y-4" onSubmit={handleCreateTenant}>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="tenant-name"
                      className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                    >
                      Name
                    </label>
                    <input
                      id="tenant-name"
                      type="text"
                      value={tenantName}
                      onChange={(event) => handleTenantNameChange(event.target.value)}
                      placeholder="e.g. Acme Clean Test"
                      className={inputClass()}
                      required
                      disabled={isCreatingTenant}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="tenant-slug"
                      className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                    >
                      Slug
                    </label>
                    <input
                      id="tenant-slug"
                      type="text"
                      value={tenantSlug}
                      onChange={(event) => {
                        setHasEditedSlug(true);
                        setTenantSlug(normalizeSlugCandidate(event.target.value));
                      }}
                      placeholder="acme-clean-test"
                      className={inputClass()}
                      required
                      disabled={isCreatingTenant}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="tenant-subdomain"
                      className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                    >
                      Subdomain (Optional)
                    </label>
                    <input
                      id="tenant-subdomain"
                      type="text"
                      value={tenantSubdomain}
                      onChange={(event) => {
                        setHasEditedSubdomain(true);
                        setTenantSubdomain(normalizeSlugCandidate(event.target.value));
                      }}
                      placeholder="acme-clean-test"
                      className={inputClass()}
                      disabled={isCreatingTenant}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="tenant-product"
                      className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                    >
                      Product
                    </label>
                    <select
                      id="tenant-product"
                      value={selectedProductId}
                      onChange={(event) => setSelectedProductId(event.target.value)}
                      className={inputClass()}
                      disabled={isCreatingTenant}
                      required
                    >
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name} ({product.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="tenant-plan"
                      className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                    >
                      Plan
                    </label>
                    <select
                      id="tenant-plan"
                      value={tenantPlan}
                      onChange={(event) => setTenantPlan(event.target.value as TenantPlan)}
                      className={inputClass()}
                      disabled={isCreatingTenant}
                    >
                      {tenantPlanOptions.map((plan) => (
                        <option key={plan} value={plan}>
                          {plan}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={closeCreateModal}
                      disabled={isCreatingTenant}
                      className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] px-4 py-2.5 text-sm font-semibold text-[color:var(--color-text-primary)] transition-colors hover:bg-[color:var(--color-bg-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isCreatingTenant}
                      className="inline-flex items-center gap-2 rounded-lg bg-[color:var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isCreatingTenant ? "Creating..." : "Create Tenant"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {tenantToDelete ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeDeleteModal();
            }
          }}
        >
          <div className="w-full max-w-lg rounded-[var(--card-radius)] border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] shadow-[var(--card-shadow)]">
            <div className="border-b border-[color:var(--color-border)] px-6 py-4">
              <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
                Delete Tenant
              </h2>
              <p className="mt-1 text-sm text-[color:var(--color-text-secondary)]">
                This will permanently delete tenant{" "}
                <span className="font-semibold text-[color:var(--color-text-primary)]">
                  {tenantToDelete.name}
                </span>
                . This action cannot be undone.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-5">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={Boolean(deletingTenantId)}
                className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] px-4 py-2.5 text-sm font-semibold text-[color:var(--color-text-primary)] transition-colors hover:bg-[color:var(--color-bg-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteTenant()}
                disabled={Boolean(deletingTenantId)}
                className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-sm font-semibold text-rose-300 transition-colors hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Trash2 className="h-4 w-4" />
                {deletingTenantId ? "Deleting..." : "Delete Tenant"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

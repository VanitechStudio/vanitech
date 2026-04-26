import axios from "axios";
import { AlertTriangle, RefreshCw, Rocket } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";

import Card from "../../components/ui/Card";
import Container from "../../components/ui/Container";
import EmptyState from "../../components/ui/EmptyState";
import LoadingState from "../../components/ui/LoadingState";
import SectionHeader from "../../components/ui/SectionHeader";
import { failTenant, provisionTenant } from "../../services/orchestrationService";
import { getProducts, type ProductRecord } from "../../services/productService";
import { getTenants, type TenantRecord } from "../../services/tenantService";

type WorkflowAction = "provision" | "fail";

interface FetchContextOptions {
  silent?: boolean;
}

function inputClass() {
  return "h-11 w-full rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] px-3 text-sm text-[color:var(--color-text-primary)] outline-none transition-colors placeholder:text-[color:var(--color-text-secondary)] focus:border-[color:var(--accent)]";
}

function resolveFriendlyError(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const responseData = error.response?.data;

    if (typeof responseData === "string" && responseData.trim()) {
      return responseData;
    }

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

    if (typeof error.message === "string" && error.message.trim()) {
      return error.message;
    }
  }

  return fallback;
}

function normalizeLabel(value: string) {
  return value
    .replace(/_/g, " ")
    .trim()
    .replace(/\b\w/g, (char: string) => char.toUpperCase());
}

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

  if (normalized === "failed") {
    return `${baseClass} border-rose-500/35 bg-rose-500/15 text-rose-300`;
  }

  return `${baseClass} border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] text-[color:var(--color-text-secondary)]`;
}

interface InfoRowProps {
  label: string;
  value: ReactNode;
  mono?: boolean;
}

function InfoRow({ label, value, mono = false }: InfoRowProps) {
  return (
    <div className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] px-3 py-2.5">
      <p className="text-xs uppercase tracking-[0.08em] text-[color:var(--color-text-secondary)]">
        {label}
      </p>
      <div
        className={[
          "mt-1 text-sm font-semibold text-[color:var(--color-text-primary)]",
          mono ? "font-mono text-xs" : "",
        ].join(" ")}
      >
        {value}
      </div>
    </div>
  );
}

export default function OrchestrationPage() {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [selectedTenantId, setSelectedTenantId] = useState("");
  const [isLoadingContext, setIsLoadingContext] = useState(true);
  const [runningAction, setRunningAction] = useState<WorkflowAction | null>(null);

  const selectedProduct = useMemo(
    () => products.find((product) => product.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  const filteredTenants = useMemo(
    () => tenants.filter((tenant) => tenant.product_id === selectedProductId),
    [tenants, selectedProductId]
  );

  const selectedTenant = useMemo(
    () => filteredTenants.find((tenant) => tenant.id === selectedTenantId) ?? null,
    [filteredTenants, selectedTenantId]
  );

  const fetchContext = useCallback(async (options?: FetchContextOptions) => {
    const showLoader = !options?.silent;

    if (showLoader) {
      setIsLoadingContext(true);
    }

    try {
      const [productsResponse, tenantsResponse] = await Promise.all([
        getProducts(),
        getTenants(),
      ]);

      setProducts(productsResponse);
      setTenants(tenantsResponse);

      setSelectedProductId((currentProductId) => {
        if (
          currentProductId &&
          productsResponse.some((product) => product.id === currentProductId)
        ) {
          return currentProductId;
        }

        return productsResponse[0]?.id ?? "";
      });
    } catch (error) {
      toast.error(
        resolveFriendlyError(error, "Could not load orchestration context data.")
      );

      if (showLoader) {
        setProducts([]);
        setTenants([]);
        setSelectedProductId("");
        setSelectedTenantId("");
      }
    } finally {
      if (showLoader) {
        setIsLoadingContext(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchContext();
  }, [fetchContext]);

  useEffect(() => {
    if (!selectedProductId) {
      setSelectedTenantId("");
      return;
    }

    setSelectedTenantId((currentTenantId) => {
      if (
        currentTenantId &&
        filteredTenants.some((tenant) => tenant.id === currentTenantId)
      ) {
        return currentTenantId;
      }

      return filteredTenants[0]?.id ?? "";
    });
  }, [filteredTenants, selectedProductId]);

  const handleTenantAction = async (action: WorkflowAction) => {
    if (!selectedTenantId) {
      toast.error("Please select a tenant.");
      return;
    }

    setRunningAction(action);

    try {
      if (action === "provision") {
        await provisionTenant(selectedTenantId);
        toast.success("Tenant provisioning triggered.");
      } else {
        await failTenant(selectedTenantId);
        toast.success("Tenant marked as failed.");
      }

      await fetchContext({ silent: true });
    } catch (error) {
      const fallback =
        action === "provision"
          ? "Could not provision tenant."
          : "Could not mark tenant as failed.";

      toast.error(resolveFriendlyError(error, fallback));
    } finally {
      setRunningAction(null);
    }
  };

  const hasProducts = products.length > 0;
  const hasTenantsForSelectedProduct = filteredTenants.length > 0;
  const isActionRunning = runningAction !== null;
  const isProvisioning = runningAction === "provision";
  const isFailing = runningAction === "fail";

  return (
    <Container size="large">
      <div className="space-y-[var(--section-gap)]">
        <SectionHeader
          title="Orchestration"
          description="Control tenant provisioning workflow using live backend orchestration endpoints."
          action={
            <button
              type="button"
              onClick={() => void fetchContext()}
              disabled={isLoadingContext || isActionRunning}
              className="inline-flex items-center gap-2 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] px-3 py-2 text-sm font-medium text-[color:var(--color-text-primary)] transition-colors hover:bg-[color:var(--color-bg-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh Context
            </button>
          }
        />

        {isLoadingContext ? (
          <Card className="p-[var(--card-padding)]">
            <LoadingState rows={5} />
          </Card>
        ) : !hasProducts ? (
          <EmptyState
            title="No products available"
            description="Create at least one product before orchestrating tenant workflows."
          />
        ) : (
          <div className="grid gap-[var(--card-gap)] xl:grid-cols-[1.05fr_1fr]">
            <Card className="p-[var(--card-padding)]">
              <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
                Tenant Workflow Controls
              </h2>
              <p className="mt-2 text-sm text-[color:var(--color-text-secondary)]">
                Choose a product and tenant, then trigger provisioning or failure
                workflow updates.
              </p>

              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="orchestration-product"
                    className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                  >
                    Product
                  </label>
                  <select
                    id="orchestration-product"
                    value={selectedProductId}
                    onChange={(event) => setSelectedProductId(event.target.value)}
                    className={inputClass()}
                    disabled={isActionRunning}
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
                    htmlFor="orchestration-tenant"
                    className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                  >
                    Tenant
                  </label>
                  <select
                    id="orchestration-tenant"
                    value={selectedTenantId}
                    onChange={(event) => setSelectedTenantId(event.target.value)}
                    className={inputClass()}
                    disabled={!hasTenantsForSelectedProduct || isActionRunning}
                  >
                    {hasTenantsForSelectedProduct ? (
                      filteredTenants.map((tenant) => (
                        <option key={tenant.id} value={tenant.id}>
                          {tenant.name}
                        </option>
                      ))
                    ) : (
                      <option value="">No tenants available</option>
                    )}
                  </select>
                </div>
              </div>

              {!hasTenantsForSelectedProduct ? (
                <div className="mt-6">
                  <EmptyState
                    title="No tenants for this product"
                    description="Create a tenant under the selected product to run orchestration actions."
                  />
                </div>
              ) : (
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => void handleTenantAction("provision")}
                    disabled={isActionRunning || !selectedTenantId}
                    className="inline-flex items-center gap-2 rounded-lg bg-[color:var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Rocket className="h-4 w-4" />
                    {isProvisioning ? "Provisioning..." : "Provision Tenant"}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleTenantAction("fail")}
                    disabled={isActionRunning || !selectedTenantId}
                    className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-sm font-semibold text-rose-300 transition-colors hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <AlertTriangle className="h-4 w-4" />
                    {isFailing ? "Marking Failed..." : "Mark as Failed"}
                  </button>
                </div>
              )}
            </Card>

            <Card className="p-[var(--card-padding)]">
              <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
                Tenant Info
              </h2>
              <p className="mt-2 text-sm text-[color:var(--color-text-secondary)]">
                Inspect the selected tenant before triggering orchestration actions.
              </p>

              <div className="mt-6">
                {selectedTenant ? (
                  <div className="grid gap-3">
                    <InfoRow label="Name" value={selectedTenant.name} />
                    <InfoRow label="Product" value={selectedProduct?.name ?? "-"} />
                    <InfoRow
                      label="Status"
                      value={
                        <span className={statusBadgeClass(selectedTenant.status)}>
                          {normalizeLabel(selectedTenant.status)}
                        </span>
                      }
                    />
                    <InfoRow
                      label="Provision Status"
                      value={
                        <span className={statusBadgeClass(selectedTenant.provision_status)}>
                          {normalizeLabel(selectedTenant.provision_status)}
                        </span>
                      }
                    />
                  </div>
                ) : (
                  <EmptyState
                    title="No tenant selected"
                    description="Select a product with available tenants to view tenant status and orchestration context."
                  />
                )}
              </div>
            </Card>
          </div>
        )}
      </div>
    </Container>
  );
}

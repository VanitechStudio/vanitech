import axios from "axios";
import { Activity, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import Card from "../../components/ui/Card";
import Container from "../../components/ui/Container";
import EmptyState from "../../components/ui/EmptyState";
import LoadingState from "../../components/ui/LoadingState";
import SectionHeader from "../../components/ui/SectionHeader";
import {
  runTenantConnectorHealthCheck,
  type ConnectorHealthCheckResponse,
} from "../../services/connectorService";
import { getProducts, type ProductRecord } from "../../services/productService";
import { getTenants, type TenantRecord } from "../../services/tenantService";

function inputClass() {
  return "h-11 w-full rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] px-3 text-sm text-[color:var(--color-text-primary)] outline-none transition-colors placeholder:text-[color:var(--color-text-secondary)] focus:border-[color:var(--accent)]";
}

function resolveFriendlyError(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const responseData = error.response?.data;

    if (responseData && typeof responseData === "object") {
      const detail = (responseData as Record<string, unknown>).detail;
      if (typeof detail === "string" && detail.trim()) {
        return detail;
      }

      const message = (responseData as Record<string, unknown>).message;
      if (typeof message === "string" && message.trim()) {
        return message;
      }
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

type HealthStatus = "ok" | "failed" | "unknown";

function resolveHealthStatus(response: ConnectorHealthCheckResponse | null): HealthStatus {
  if (!response || !response.result || typeof response.result !== "object") {
    return "unknown";
  }

  const status = (response.result as Record<string, unknown>).status;
  if (typeof status !== "string") {
    return "unknown";
  }

  const normalized = status.trim().toLowerCase();
  if (normalized === "ok" || normalized === "healthy" || normalized === "success") {
    return "ok";
  }

  if (
    normalized === "failed" ||
    normalized === "error" ||
    normalized === "unhealthy"
  ) {
    return "failed";
  }

  return "unknown";
}

function statusBadgeClass(status: HealthStatus) {
  const baseClass =
    "inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.08em]";

  if (status === "ok") {
    return `${baseClass} border-emerald-500/35 bg-emerald-500/15 text-emerald-300`;
  }

  if (status === "failed") {
    return `${baseClass} border-rose-500/35 bg-rose-500/15 text-rose-300`;
  }

  return `${baseClass} border-amber-500/35 bg-amber-500/15 text-amber-300`;
}

interface InfoRowProps {
  label: string;
  value: string;
  mono?: boolean;
}

function InfoRow({ label, value, mono = false }: InfoRowProps) {
  return (
    <div className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] px-3 py-2.5">
      <p className="text-xs uppercase tracking-[0.08em] text-[color:var(--color-text-secondary)]">
        {label}
      </p>
      <p
        className={[
          "mt-1 text-sm font-semibold text-[color:var(--color-text-primary)]",
          mono ? "font-mono text-xs" : "",
        ].join(" ")}
      >
        {value}
      </p>
    </div>
  );
}

export default function ConnectorsPage() {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [selectedTenantId, setSelectedTenantId] = useState("");
  const [isLoadingContext, setIsLoadingContext] = useState(true);
  const [isRunningHealthCheck, setIsRunningHealthCheck] = useState(false);
  const [healthResult, setHealthResult] = useState<ConnectorHealthCheckResponse | null>(null);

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

  const fetchContext = useCallback(async () => {
    setIsLoadingContext(true);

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
      setProducts([]);
      setTenants([]);
      setSelectedProductId("");
      setSelectedTenantId("");
      toast.error(
        resolveFriendlyError(error, "Could not load connector context data.")
      );
    } finally {
      setIsLoadingContext(false);
    }
  }, []);

  useEffect(() => {
    void fetchContext();
  }, [fetchContext]);

  useEffect(() => {
    if (!selectedProductId) {
      setSelectedTenantId("");
      setHealthResult(null);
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

    setHealthResult(null);
  }, [filteredTenants, selectedProductId]);

  const handleRunHealthCheck = async () => {
    if (!selectedTenantId) {
      toast.error("Please select a tenant.");
      return;
    }

    setIsRunningHealthCheck(true);

    try {
      const response = await runTenantConnectorHealthCheck(selectedTenantId);
      setHealthResult(response);
      toast.success("Connector health check completed.");
    } catch (error) {
      setHealthResult(null);
      toast.error(
        resolveFriendlyError(error, "Connector health check failed to run.")
      );
    } finally {
      setIsRunningHealthCheck(false);
    }
  };

  const healthStatus = resolveHealthStatus(healthResult);
  const hasProducts = products.length > 0;
  const hasTenantsForSelectedProduct = filteredTenants.length > 0;

  return (
    <Container size="large">
      <div className="space-y-[var(--section-gap)]">
        <SectionHeader
          title="Connectors"
          description="Run connector health checks for real product-tenant pairs."
          action={
            <button
              type="button"
              onClick={() => void fetchContext()}
              className="inline-flex items-center gap-2 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] px-3 py-2 text-sm font-medium text-[color:var(--color-text-primary)] transition-colors hover:bg-[color:var(--color-bg-hover)]"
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
            description="Create at least one product before running connector health checks."
          />
        ) : (
          <div className="grid gap-[var(--card-gap)] xl:grid-cols-[1.05fr_1fr]">
            <Card className="p-[var(--card-padding)]">
              <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
                Connector Health Workflow
              </h2>
              <p className="mt-2 text-sm text-[color:var(--color-text-secondary)]">
                Select a product and tenant, then run a backend connector health check.
              </p>

              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="connector-product"
                    className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                  >
                    Product
                  </label>
                  <select
                    id="connector-product"
                    value={selectedProductId}
                    onChange={(event) => setSelectedProductId(event.target.value)}
                    className={inputClass()}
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
                    htmlFor="connector-tenant"
                    className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                  >
                    Tenant
                  </label>
                  <select
                    id="connector-tenant"
                    value={selectedTenantId}
                    onChange={(event) => setSelectedTenantId(event.target.value)}
                    className={inputClass()}
                    disabled={!hasTenantsForSelectedProduct}
                  >
                    {filteredTenants.map((tenant) => (
                      <option key={tenant.id} value={tenant.id}>
                        {tenant.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!hasTenantsForSelectedProduct ? (
                <div className="mt-6">
                  <EmptyState
                    title="No tenants for this product"
                    description="Create a tenant for the selected product to run connector health checks."
                  />
                </div>
              ) : (
                <>
                  <div className="mt-6 grid gap-3 md:grid-cols-2">
                    <InfoRow label="Product Name" value={selectedProduct?.name ?? "-"} />
                    <InfoRow label="Product Code" value={selectedProduct?.code ?? "-"} mono />
                    <InfoRow
                      label="Connector Type"
                      value={selectedProduct?.connector_type ?? "-"}
                      mono
                    />
                    <InfoRow label="Tenant Name" value={selectedTenant?.name ?? "-"} />
                    <InfoRow
                      label="Tenant Status"
                      value={normalizeLabel(selectedTenant?.status ?? "-")}
                    />
                    <InfoRow
                      label="Provision Status"
                      value={normalizeLabel(selectedTenant?.provision_status ?? "-")}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleRunHealthCheck()}
                    disabled={isRunningHealthCheck || !selectedTenantId}
                    className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[color:var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Activity className="h-4 w-4" />
                    {isRunningHealthCheck ? "Running..." : "Run Health Check"}
                  </button>
                </>
              )}
            </Card>

            <Card className="p-[var(--card-padding)]">
              <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
                Health Check Result
              </h2>
              <p className="mt-2 text-sm text-[color:var(--color-text-secondary)]">
                Latest health-check response payload from backend.
              </p>

              <div className="mt-6">
                {isRunningHealthCheck ? (
                  <LoadingState rows={4} />
                ) : healthResult ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] px-3 py-2.5">
                      <p className="text-xs uppercase tracking-[0.08em] text-[color:var(--color-text-secondary)]">
                        Status
                      </p>
                      <span className={statusBadgeClass(healthStatus)}>{healthStatus}</span>
                    </div>

                    <pre className="max-h-[26rem] overflow-auto rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] p-4 text-xs leading-relaxed text-[color:var(--color-text-primary)]">
                      {JSON.stringify(healthResult, null, 2)}
                    </pre>
                  </div>
                ) : (
                  <EmptyState
                    title="No health-check result yet"
                    description="Run a connector health check to view the live response payload."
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

import axios from "axios";
import type { ColumnDef } from "@tanstack/react-table";
import { Copy, KeyRound, RefreshCw } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import Card from "../../components/ui/Card";
import Container from "../../components/ui/Container";
import DataTable from "../../components/ui/DataTable";
import EmptyState from "../../components/ui/EmptyState";
import LoadingState from "../../components/ui/LoadingState";
import SectionHeader from "../../components/ui/SectionHeader";
import {
  createApiKey,
  listApiKeys,
  revokeApiKey,
  type ProductApiKeyRecord,
} from "../../services/apiKeyService";
import { getProducts, type ProductRecord } from "../../services/productService";

function inputClass() {
  return "h-11 w-full rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] px-3 text-sm text-[color:var(--color-text-primary)] outline-none transition-colors placeholder:text-[color:var(--color-text-secondary)] focus:border-[color:var(--accent)]";
}

function formatDateTime(value: string | null) {
  if (!value) {
    return "-";
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleString();
}

function resolveApiKeyStatus(apiKey: ProductApiKeyRecord) {
  if (apiKey.revoked_at) {
    return "revoked";
  }

  return apiKey.is_active ? "active" : "inactive";
}

function statusBadgeClass(status: string) {
  const normalized = status.toLowerCase();
  const baseClass =
    "inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.08em]";

  if (normalized === "active") {
    return `${baseClass} border-emerald-500/35 bg-emerald-500/15 text-emerald-300`;
  }

  if (normalized === "revoked") {
    return `${baseClass} border-rose-500/35 bg-rose-500/15 text-rose-300`;
  }

  return `${baseClass} border-zinc-500/35 bg-zinc-500/15 text-zinc-300`;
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

export default function ApiKeysPage() {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [apiKeys, setApiKeys] = useState<ProductApiKeyRecord[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [isLoadingKeys, setIsLoadingKeys] = useState(false);
  const [isCreatingKey, setIsCreatingKey] = useState(false);
  const [revokingKeyId, setRevokingKeyId] = useState<string | null>(null);
  const [keyName, setKeyName] = useState("");
  const [rawKeyPreview, setRawKeyPreview] = useState<string | null>(null);

  const selectedProduct = useMemo(
    () => products.find((product) => product.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  const loadApiKeys = useCallback(
    async (productId: string, showErrorToast = true) => {
      setIsLoadingKeys(true);

      try {
        const response = await listApiKeys(productId);
        setApiKeys(response);
      } catch (error) {
        setApiKeys([]);
        if (showErrorToast) {
          toast.error(
            resolveFriendlyError(
              error,
              "Could not load API keys for this product."
            )
          );
        }
      } finally {
        setIsLoadingKeys(false);
      }
    },
    []
  );

  useEffect(() => {
    let isMounted = true;

    const fetchProducts = async () => {
      setIsLoadingProducts(true);

      try {
        const response = await getProducts();
        if (!isMounted) {
          return;
        }

        setProducts(response);
        setSelectedProductId((currentProductId) => {
          if (currentProductId && response.some((item) => item.id === currentProductId)) {
            return currentProductId;
          }

          return response[0]?.id ?? "";
        });
      } catch (error) {
        if (isMounted) {
          setProducts([]);
          setSelectedProductId("");
          toast.error(
            resolveFriendlyError(error, "Could not load products for API key management.")
          );
        }
      } finally {
        if (isMounted) {
          setIsLoadingProducts(false);
        }
      }
    };

    fetchProducts();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedProductId) {
      setApiKeys([]);
      setIsLoadingKeys(false);
      return;
    }

    setRawKeyPreview(null);
    void loadApiKeys(selectedProductId);
  }, [loadApiKeys, selectedProductId]);

  const handleCreateApiKey = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const normalizedName = keyName.trim();
    if (!selectedProductId) {
      toast.error("Please select a product first.");
      return;
    }

    if (!normalizedName) {
      toast.error("API key name is required.");
      return;
    }

    setIsCreatingKey(true);

    try {
      const response = await createApiKey(selectedProductId, { name: normalizedName });
      setKeyName("");
      setRawKeyPreview(response.raw_key);
      toast.success("API key created successfully.");
      await loadApiKeys(selectedProductId, false);
    } catch (error) {
      toast.error(
        resolveFriendlyError(error, "Could not create API key. Please try again.")
      );
    } finally {
      setIsCreatingKey(false);
    }
  };

  const handleCopyRawKey = async () => {
    if (!rawKeyPreview) {
      return;
    }

    if (!navigator.clipboard?.writeText) {
      toast.error("Clipboard access is unavailable in this browser.");
      return;
    }

    try {
      await navigator.clipboard.writeText(rawKeyPreview);
      toast.success("Raw key copied to clipboard.");
    } catch {
      toast.error("Could not copy key. Please copy it manually.");
    }
  };

  const handleRevoke = async (apiKey: ProductApiKeyRecord) => {
    const alreadyRevoked = Boolean(apiKey.revoked_at) || !apiKey.is_active;
    if (alreadyRevoked) {
      return;
    }

    const confirmed = window.confirm(
      `Revoke API key "${apiKey.name}" for ${selectedProduct?.name ?? "this product"}?`
    );
    if (!confirmed) {
      return;
    }

    setRevokingKeyId(apiKey.id);

    try {
      await revokeApiKey(apiKey.id);
      toast.success("API key revoked.");
      if (selectedProductId) {
        await loadApiKeys(selectedProductId, false);
      }
    } catch (error) {
      toast.error(
        resolveFriendlyError(error, "Could not revoke API key. Please try again.")
      );
    } finally {
      setRevokingKeyId(null);
    }
  };

  const columns = useMemo<ColumnDef<ProductApiKeyRecord>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => (
          <span className="font-semibold text-[color:var(--color-text-primary)]">
            {row.original.name}
          </span>
        ),
      },
      {
        accessorKey: "key_prefix",
        header: "Prefix",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[color:var(--color-text-secondary)]">
            {row.original.key_prefix}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => {
          const status = resolveApiKeyStatus(row.original);
          return <span className={statusBadgeClass(status)}>{status}</span>;
        },
      },
      {
        accessorKey: "created_at",
        header: "Created At",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[color:var(--color-text-secondary)]">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
      },
      {
        accessorKey: "last_used_at",
        header: "Last Used",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[color:var(--color-text-secondary)]">
            {formatDateTime(row.original.last_used_at)}
          </span>
        ),
      },
      {
        accessorKey: "revoked_at",
        header: "Revoked At",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[color:var(--color-text-secondary)]">
            {formatDateTime(row.original.revoked_at)}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
          const apiKey = row.original;
          const isRevoked = Boolean(apiKey.revoked_at) || !apiKey.is_active;
          const isRevoking = revokingKeyId === apiKey.id;

          return (
            <button
              type="button"
              onClick={() => void handleRevoke(apiKey)}
              disabled={isRevoked || isRevoking}
              className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] px-3 py-1.5 text-xs font-semibold text-[color:var(--color-text-primary)] transition-colors hover:bg-[color:var(--color-bg-hover)] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {isRevoking ? "Revoking..." : isRevoked ? "Revoked" : "Revoke"}
            </button>
          );
        },
      },
    ],
    [revokingKeyId, selectedProduct?.name, selectedProductId]
  );

  return (
    <Container size="large">
      <div className="space-y-[var(--section-gap)]">
        <SectionHeader
          title="API Keys"
          description="Create and revoke product API keys with one-time secret reveal."
        />

        <Card className="p-[var(--card-padding)]">
          <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
            Create API Key
          </h2>
          <p className="mt-2 text-sm text-[color:var(--color-text-secondary)]">
            Select a product, assign a key name, and generate a new key for integration usage.
          </p>

          {isLoadingProducts ? (
            <div className="mt-5">
              <LoadingState rows={2} />
            </div>
          ) : products.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                title="No products available"
                description="Create a product first to start managing product API keys."
              />
            </div>
          ) : (
            <form className="mt-6 space-y-4" onSubmit={handleCreateApiKey}>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="api-key-product"
                    className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                  >
                    Product
                  </label>
                  <select
                    id="api-key-product"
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
                    htmlFor="api-key-name"
                    className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                  >
                    Key Name
                  </label>
                  <input
                    id="api-key-name"
                    type="text"
                    value={keyName}
                    onChange={(event) => setKeyName(event.target.value)}
                    placeholder="e.g. Production Connector"
                    className={inputClass()}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isCreatingKey || !selectedProductId}
                className="inline-flex items-center gap-2 rounded-lg bg-[color:var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {isCreatingKey ? "Creating..." : "Create API Key"}
              </button>
            </form>
          )}

          {rawKeyPreview ? (
            <div className="mt-6 rounded-xl border border-[color:var(--accent)]/35 bg-[color:var(--color-accent-soft)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[color:var(--color-text-primary)]">
                  New Raw Key
                </p>

                <button
                  type="button"
                  onClick={() => void handleCopyRawKey()}
                  className="inline-flex items-center gap-2 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] px-3 py-1.5 text-xs font-semibold text-[color:var(--color-text-primary)] transition-colors hover:bg-[color:var(--color-bg-hover)]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </button>
              </div>

              <code className="mt-3 block overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] px-3 py-2 font-mono text-xs text-[color:var(--color-text-primary)]">
                {rawKeyPreview}
              </code>

              <p className="mt-3 text-sm text-[color:var(--color-text-secondary)]">
                This key is shown only once. Store it securely.
              </p>
            </div>
          ) : null}
        </Card>

        <DataTable
          columns={columns}
          data={apiKeys}
          isLoading={isLoadingKeys}
          searchPlaceholder="Search key name, prefix, or status"
          emptyTitle={
            selectedProduct
              ? `No API keys for ${selectedProduct.name}`
              : "Select a product to view API keys"
          }
          emptyDescription={
            selectedProduct
              ? "No API keys have been created for this product yet."
              : "Choose a product to list and manage product API keys."
          }
          initialPageSize={10}
          toolbarAction={
            <button
              type="button"
              onClick={() => selectedProductId && void loadApiKeys(selectedProductId)}
              disabled={
                !selectedProductId ||
                isLoadingKeys ||
                isLoadingProducts ||
                isCreatingKey ||
                Boolean(revokingKeyId)
              }
              className="inline-flex items-center gap-2 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] px-3 py-2 text-sm font-medium text-[color:var(--color-text-primary)] transition-colors hover:bg-[color:var(--color-bg-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
          }
        />
      </div>
    </Container>
  );
}

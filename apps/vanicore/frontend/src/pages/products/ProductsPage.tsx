import axios from "axios";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus, Trash2, X } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import Container from "../../components/ui/Container";
import DataTable from "../../components/ui/DataTable";
import SectionHeader from "../../components/ui/SectionHeader";
import {
  createProduct,
  deleteProduct,
  getProducts,
  type ProductRecord,
} from "../../services/productService";

function statusBadgeClass(isActive: boolean) {
  const baseClass =
    "inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.08em]";

  if (isActive) {
    return `${baseClass} border-emerald-500/35 bg-emerald-500/15 text-emerald-300`;
  }

  return `${baseClass} border-zinc-500/35 bg-zinc-500/15 text-zinc-300`;
}

function inputClass() {
  return "h-11 w-full rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] px-3 text-sm text-[color:var(--color-text-primary)] outline-none transition-colors placeholder:text-[color:var(--color-text-secondary)] focus:border-[color:var(--accent)]";
}

function logErrorInDevelopment(context: string, error: unknown) {
  if (!import.meta.env.DEV) {
    return;
  }

  if (axios.isAxiosError(error)) {
    console.error(`[ProductsPage] ${context}`, {
      status: error.response?.status,
      data: error.response?.data,
      headers: error.response?.headers,
      url: error.config?.url,
      method: error.config?.method,
      error,
    });
    return;
  }

  console.error(`[ProductsPage] ${context}`, error);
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

      if (detail && typeof detail === "object") {
        const detailRecord = detail as Record<string, unknown>;
        const nestedMessage = detailRecord.message;
        if (typeof nestedMessage === "string" && nestedMessage.trim()) {
          return nestedMessage;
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

export default function ProductsPage() {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [productName, setProductName] = useState("");
  const [productCode, setProductCode] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [publicUrl, setPublicUrl] = useState("");
  const [connectorType, setConnectorType] = useState("internal");
  const [productToDelete, setProductToDelete] = useState<ProductRecord | null>(null);

  const loadProducts = useCallback(async (showLoader = true) => {
    if (showLoader) {
      setIsLoading(true);
    }

    try {
      const response = await getProducts();
      setProducts(response);
    } catch (error) {
      logErrorInDevelopment("failed to load products", error);
      toast.error("Could not load products. Please try again.");
      setProducts([]);
    } finally {
      if (showLoader) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    if (!isCreateModalOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isCreatingProduct) {
        setIsCreateModalOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isCreateModalOpen, isCreatingProduct]);

  useEffect(() => {
    if (!productToDelete) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !deletingProductId) {
        setProductToDelete(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [productToDelete, deletingProductId]);

  const resetForm = () => {
    setProductName("");
    setProductCode("");
    setBaseUrl("");
    setPublicUrl("");
    setConnectorType("internal");
  };

  const openCreateModal = () => {
    resetForm();
    setIsCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    if (isCreatingProduct) {
      return;
    }

    setIsCreateModalOpen(false);
  };

  const closeDeleteModal = () => {
    if (deletingProductId) {
      return;
    }

    setProductToDelete(null);
  };

  const handleCreateProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const normalizedName = productName.trim();
    const normalizedCode = productCode.trim().toUpperCase();
    const normalizedBaseUrl = baseUrl.trim();
    const normalizedPublicUrl = publicUrl.trim();
    const normalizedConnectorType = connectorType.trim() || "internal";

    if (!normalizedName) {
      toast.error("Product name is required.");
      return;
    }

    if (!normalizedCode) {
      toast.error("Product code is required.");
      return;
    }

    if (!normalizedBaseUrl) {
      toast.error("Base URL is required.");
      return;
    }

    if (!normalizedConnectorType) {
      toast.error("Connector type is required.");
      return;
    }

    setIsCreatingProduct(true);

    try {
      await createProduct({
        name: normalizedName,
        code: normalizedCode,
        base_url: normalizedBaseUrl,
        public_url: normalizedPublicUrl ? normalizedPublicUrl : null,
        connector_type: normalizedConnectorType,
      });

      toast.success("Product created");
      setIsCreateModalOpen(false);
      resetForm();
      await loadProducts(false);
    } catch (error) {
      logErrorInDevelopment("failed to create product", error);
      toast.error(resolveFriendlyError(error, "Could not create product."));
    } finally {
      setIsCreatingProduct(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!productToDelete) {
      return;
    }

    setDeletingProductId(productToDelete.id);

    try {
      await deleteProduct(productToDelete.id);
      toast.success("Product deleted");
      setProductToDelete(null);
      await loadProducts(false);
    } catch (error) {
      logErrorInDevelopment("failed to delete product", error);
      toast.error(resolveFriendlyError(error, "Could not delete product."));
    } finally {
      setDeletingProductId(null);
    }
  };

  const columns = useMemo<ColumnDef<ProductRecord>[]>(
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
        accessorKey: "code",
        header: "Code",
      },
      {
        accessorKey: "connector_type",
        header: "Connector",
      },
      {
        accessorKey: "base_url",
        header: "Base URL",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[color:var(--color-text-secondary)]">
            {row.original.base_url}
          </span>
        ),
      },
      {
        accessorKey: "public_url",
        header: "Public URL",
        cell: ({ row }) => {
          if (!row.original.public_url) {
            return (
              <span className="text-xs text-[color:var(--color-text-secondary)]">
                -
              </span>
            );
          }

          return (
            <a
              href={row.original.public_url}
              className="text-[color:var(--accent)] underline-offset-4 hover:underline"
            >
              {row.original.public_url}
            </a>
          );
        },
      },
      {
        accessorKey: "is_active",
        header: "Status",
        cell: ({ row }) => (
          <span className={statusBadgeClass(row.original.is_active)}>
            {row.original.is_active ? "active" : "inactive"}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
          const product = row.original;
          const isDeleting = deletingProductId === product.id;

          return (
            <button
              type="button"
              onClick={() => setProductToDelete(product)}
              disabled={Boolean(deletingProductId)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {isDeleting ? "Deleting..." : "Delete"}
            </button>
          );
        },
      },
    ],
    [deletingProductId]
  );

  return (
    <>
      <Container size="large">
        <div className="space-y-[var(--section-gap)]">
          <SectionHeader
            title="Products"
            description="Manage product catalog, connectors, and external endpoints."
            action={
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 rounded-lg bg-[color:var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                Add Product
              </button>
            }
          />

          <DataTable
            columns={columns}
            data={products}
            isLoading={isLoading}
            searchPlaceholder="Search products, connectors, or URLs"
            emptyTitle="No products found"
            emptyDescription="No products are available yet."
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
                  Create Product
                </h2>
                <p className="mt-1 text-sm text-[color:var(--color-text-secondary)]">
                  Create a product and configure connector routing defaults.
                </p>
              </div>

              <button
                type="button"
                onClick={closeCreateModal}
                disabled={isCreatingProduct}
                className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] p-2 text-[color:var(--color-text-secondary)] transition-colors hover:bg-[color:var(--color-bg-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                aria-label="Close create product modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form className="space-y-4 px-6 py-5" onSubmit={handleCreateProduct}>
              <div className="space-y-1.5">
                <label
                  htmlFor="product-name"
                  className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                >
                  Name
                </label>
                <input
                  id="product-name"
                  type="text"
                  value={productName}
                  onChange={(event) => setProductName(event.target.value)}
                  placeholder="e.g. Checkout Platform"
                  className={inputClass()}
                  required
                  disabled={isCreatingProduct}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="product-code"
                  className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                >
                  Code
                </label>
                <input
                  id="product-code"
                  type="text"
                  value={productCode}
                  onChange={(event) =>
                    setProductCode(event.target.value.toUpperCase())
                  }
                  placeholder="e.g. CHECKOUT"
                  className={inputClass()}
                  required
                  disabled={isCreatingProduct}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="product-base-url"
                  className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                >
                  Base URL
                </label>
                <input
                  id="product-base-url"
                  type="url"
                  value={baseUrl}
                  onChange={(event) => setBaseUrl(event.target.value)}
                  placeholder="https://api.example.com"
                  className={inputClass()}
                  required
                  disabled={isCreatingProduct}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="product-public-url"
                  className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                >
                  Public URL (Optional)
                </label>
                <input
                  id="product-public-url"
                  type="url"
                  value={publicUrl}
                  onChange={(event) => setPublicUrl(event.target.value)}
                  placeholder="https://app.example.com"
                  className={inputClass()}
                  disabled={isCreatingProduct}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="product-connector-type"
                  className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                >
                  Connector Type
                </label>
                <select
                  id="product-connector-type"
                  value={connectorType}
                  onChange={(event) => setConnectorType(event.target.value)}
                  className={inputClass()}
                  required
                  disabled={isCreatingProduct}
                >
                  <option value="internal">internal</option>
                  <option value="external">external</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeCreateModal}
                  disabled={isCreatingProduct}
                  className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] px-4 py-2.5 text-sm font-semibold text-[color:var(--color-text-primary)] transition-colors hover:bg-[color:var(--color-bg-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingProduct}
                  className="inline-flex items-center gap-2 rounded-lg bg-[color:var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isCreatingProduct ? "Creating..." : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {productToDelete ? (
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
                Delete Product
              </h2>
              <p className="mt-1 text-sm text-[color:var(--color-text-secondary)]">
                This will permanently delete product{" "}
                <span className="font-semibold text-[color:var(--color-text-primary)]">
                  {productToDelete.name}
                </span>
                . This action cannot be undone.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-5">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={Boolean(deletingProductId)}
                className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] px-4 py-2.5 text-sm font-semibold text-[color:var(--color-text-primary)] transition-colors hover:bg-[color:var(--color-bg-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteProduct()}
                disabled={Boolean(deletingProductId)}
                className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-sm font-semibold text-rose-300 transition-colors hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Trash2 className="h-4 w-4" />
                {deletingProductId ? "Deleting..." : "Delete Product"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

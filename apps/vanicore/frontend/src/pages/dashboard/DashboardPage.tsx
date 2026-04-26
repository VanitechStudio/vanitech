import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import Card from "../../components/ui/Card";
import Container from "../../components/ui/Container";
import EmptyState from "../../components/ui/EmptyState";
import LoadingState from "../../components/ui/LoadingState";
import SectionHeader from "../../components/ui/SectionHeader";
import StatCard from "../../components/ui/StatCard";
import { getAuditLogs, type AuditLogRecord } from "../../services/auditService";
import { getProducts, type ProductRecord } from "../../services/productService";
import { getTenants, type TenantRecord } from "../../services/tenantService";

const chartBars = [48, 72, 64, 88, 60, 78, 70];

function formatDateTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleString();
}

function formatAuditResource(audit: AuditLogRecord) {
  const resourceType = audit.resource_type ?? "resource";
  if (!audit.resource_id) {
    return resourceType;
  }

  return `${resourceType}:${audit.resource_id}`;
}

function isWithinLast24Hours(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }

  const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;
  return parsed.getTime() >= twentyFourHoursAgo;
}

export default function DashboardPage() {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const fetchDashboardData = async () => {
      setIsLoading(true);

      const [productsResult, tenantsResult, auditResult] =
        await Promise.allSettled([getProducts(), getTenants(), getAuditLogs()]);

      if (!isMounted) {
        return;
      }

      const failed =
        productsResult.status === "rejected" ||
        tenantsResult.status === "rejected" ||
        auditResult.status === "rejected";

      if (failed) {
        toast.error("Could not load some dashboard data. Please refresh.");
      }

      setProducts(
        productsResult.status === "fulfilled" ? productsResult.value : []
      );
      setTenants(tenantsResult.status === "fulfilled" ? tenantsResult.value : []);
      setAuditLogs(auditResult.status === "fulfilled" ? auditResult.value : []);
      setIsLoading(false);
    };

    fetchDashboardData();

    return () => {
      isMounted = false;
    };
  }, []);

  const activeProductsCount = useMemo(
    () => products.filter((product) => product.is_active).length,
    [products]
  );

  const recentAuditCount = useMemo(
    () => auditLogs.filter((auditLog) => isWithinLast24Hours(auditLog.created_at)).length,
    [auditLogs]
  );

  const stats = useMemo(
    () => [
      {
        title: "Total Products",
        value: String(products.length),
        detail: `${activeProductsCount} active`,
        icon: "PR",
      },
      {
        title: "Total Tenants",
        value: String(tenants.length),
        detail: "Across all onboarded products",
        icon: "TN",
      },
      {
        title: "Active Products",
        value: String(activeProductsCount),
        detail: `${products.length - activeProductsCount} inactive`,
        icon: "AP",
      },
      {
        title: "Recent Audit Count",
        value: String(recentAuditCount),
        detail: `${auditLogs.length} total audit events`,
        icon: "AU",
      },
    ],
    [products.length, tenants.length, activeProductsCount, recentAuditCount, auditLogs.length]
  );

  const recentAudits = useMemo(() => auditLogs.slice(0, 6), [auditLogs]);

  return (
    <Container size="ultra">
      <div className="space-y-[var(--section-gap)]">
        <SectionHeader
          title="Dashboard Overview"
          description="Monitor products, tenants, and recent operational activity in one place."
        />

        <section className="grid gap-[var(--card-gap)] sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <StatCard
              key={stat.title}
              title={stat.title}
              value={stat.value}
              detail={stat.detail}
              icon={stat.icon}
            />
          ))}
        </section>

        <section className="grid gap-[var(--card-gap)] xl:grid-cols-[1.65fr_1fr]">
          <Card className="p-[var(--card-padding)]">
            <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
              Usage Trend
            </h2>
            <p className="mt-1 text-sm text-[color:var(--color-text-secondary)]">
              Placeholder chart for request volume and workflow activity.
            </p>
            <p className="mt-2 text-xs font-medium uppercase tracking-[0.08em] text-[color:var(--color-text-secondary)]">
              System Status: Placeholder
            </p>

            <div className="mt-5 rounded-xl border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] p-5">
              <div className="flex h-[var(--chart-height)] items-end gap-3">
                {chartBars.map((height, index) => (
                  <div
                    key={`${height}-${index}`}
                    className="flex-1 rounded-t-md bg-[color:var(--accent)]"
                    style={{ height: `${height}%`, opacity: 0.88 }}
                  />
                ))}
              </div>
            </div>
          </Card>

          <Card className="p-[var(--card-padding)]">
            <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
              Activity and Audit Preview
            </h2>
            <p className="mt-1 text-sm text-[color:var(--color-text-secondary)]">
              Recent operational events from the audit stream.
            </p>

            <div className="mt-5">
              {isLoading ? (
                <LoadingState rows={5} />
              ) : recentAudits.length === 0 ? (
                <EmptyState
                  title="No recent activity"
                  description="Audit events will appear here once actions are recorded."
                />
              ) : (
                <ul className="space-y-3">
                  {recentAudits.map((audit) => (
                    <li
                      key={audit.id}
                      className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] px-4 py-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-[color:var(--color-text-primary)]">
                          {audit.action}
                        </p>
                        <span className="text-xs text-[color:var(--color-text-secondary)]">
                          {formatDateTime(audit.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[color:var(--color-text-secondary)]">
                        {formatAuditResource(audit)}
                        {audit.actor_user_id ? ` • actor ${audit.actor_user_id}` : " • system"}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </section>
      </div>
    </Container>
  );
}

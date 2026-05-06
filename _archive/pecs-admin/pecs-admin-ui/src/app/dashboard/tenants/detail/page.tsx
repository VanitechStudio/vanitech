"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/state/feedback-state";
import { Button } from "@/components/ui/button";

export default function TenantDetailLandingPage() {
  const router = useRouter();

  return (
    <>
      <PageHeader
        actions={
          <Button asChild type="button" variant="outline">
            <Link href="/dashboard/tenants">Open tenants</Link>
          </Button>
        }
        badges={[
          { label: "Tenant drill-down", tone: "default" },
          { label: "Select from directory", tone: "neutral" },
        ]}
        description="Tenant detail pages are generated from live tenant IDs. Start in the Tenants directory and open any tenant row."
        meta={[
          { label: "Route", value: "/dashboard/tenants/:tenantId" },
          { label: "Source", value: "/api/v1/admin/tenants/{id}" },
        ]}
        title="Tenant Detail"
      />

      <EmptyState
        actionLabel="Go to Tenants"
        description="Select a tenant from the Tenants directory to load tenant-specific usage, users, workspace, and audit activity."
        eyebrow="Tenant detail"
        onAction={() => {
          router.push("/dashboard/tenants");
        }}
        title="Choose a tenant first"
      />
    </>
  );
}

import type { ColumnDef } from "@tanstack/react-table";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import Container from "../../components/ui/Container";
import DataTable from "../../components/ui/DataTable";
import SectionHeader from "../../components/ui/SectionHeader";
import { getAuditLogs, type AuditLogRecord } from "../../services/auditService";

function formatDateTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleString();
}

function resolveResourceLabel(log: AuditLogRecord) {
  const resourceType = log.resource_type ?? "resource";
  if (!log.resource_id) {
    return resourceType;
  }

  return `${resourceType}:${log.resource_id}`;
}

export default function AuditLogsPage() {
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const fetchAuditLogs = async () => {
      setIsLoading(true);

      try {
        const response = await getAuditLogs();
        if (isMounted) {
          setAuditLogs(response);
        }
      } catch {
        if (isMounted) {
          toast.error("Could not load audit logs. Please try again.");
          setAuditLogs([]);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchAuditLogs();

    return () => {
      isMounted = false;
    };
  }, []);

  const columns = useMemo<ColumnDef<AuditLogRecord>[]>(
    () => [
      {
        accessorKey: "action",
        header: "Action",
        cell: ({ row }) => (
          <span className="font-semibold text-[color:var(--color-text-primary)]">
            {row.original.action}
          </span>
        ),
      },
      {
        id: "resource",
        header: "Resource",
        cell: ({ row }) => (
          <span>{resolveResourceLabel(row.original)}</span>
        ),
      },
      {
        accessorKey: "actor_user_id",
        header: "Actor",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[color:var(--color-text-secondary)]">
            {row.original.actor_user_id ?? "system"}
          </span>
        ),
      },
      {
        accessorKey: "created_at",
        header: "Time",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[color:var(--color-text-secondary)]">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
      },
    ],
    []
  );

  return (
    <Container size="large">
      <div className="space-y-[var(--section-gap)]">
        <SectionHeader
          title="Audit Logs"
          description="Review operational events, actor actions, and historical governance trail."
        />

        <DataTable
          columns={columns}
          data={auditLogs}
          isLoading={isLoading}
          searchPlaceholder="Search action, resource, actor, or time"
          emptyTitle="No audit events available"
          emptyDescription="No audit records have been captured yet."
          initialPageSize={5}
        />
      </div>
    </Container>
  );
}

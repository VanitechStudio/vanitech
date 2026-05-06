import { RotateCcw, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { EntitySummary } from "@/lib/types";

interface TrashTableProps {
  items: EntitySummary[];
  onDeleteForever: (entity: EntitySummary) => void;
  onRestore: (entity: EntitySummary) => void;
  workingEntityId?: string | null;
}

export function TrashTable({ items, onDeleteForever, onRestore, workingEntityId }: TrashTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Deleted</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => {
          const working = workingEntityId === item.id;

          return (
            <TableRow key={item.id}>
              <TableCell className="font-medium text-white">{item.name}</TableCell>
              <TableCell className="capitalize">{item.type}</TableCell>
              <TableCell>
                <div>
                  <p>{formatRelativeTime(item.deleted_at)}</p>
                  <p className="text-xs text-slate-400">{formatDateTime(item.deleted_at)}</p>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex justify-end gap-2">
                  <Button
                    className="h-8 rounded-lg px-3"
                    disabled={working}
                    onClick={() => onRestore(item)}
                    type="button"
                    variant="outline"
                  >
                    <RotateCcw className="size-4" />
                    Restore
                  </Button>
                  <Button
                    className="h-8 rounded-lg px-3"
                    disabled={working}
                    onClick={() => onDeleteForever(item)}
                    type="button"
                    variant="destructive"
                  >
                    <Trash2 className="size-4" />
                    Delete forever
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

import {
  type ColumnDef,
  type PaginationState,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import Card from "./Card";
import EmptyState from "./EmptyState";
import LoadingState from "./LoadingState";

interface DataTableProps<TData, TValue> {
  columns: Array<ColumnDef<TData, TValue>>;
  data: TData[];
  searchPlaceholder?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  isLoading?: boolean;
  initialPageSize?: number;
  pageSizeOptions?: number[];
  toolbarAction?: ReactNode;
}

function paginationButtonClass(disabled: boolean) {
  return [
    "rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
    disabled
      ? "cursor-not-allowed border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] text-[color:var(--color-text-secondary)]/60"
      : "border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] text-[color:var(--color-text-primary)] hover:bg-[color:var(--color-bg-hover)]",
  ].join(" ");
}

function renderSortIcon(sortState: false | "asc" | "desc") {
  if (sortState === "asc") {
    return <ArrowUp className="h-4 w-4 text-[color:var(--accent)]" />;
  }

  if (sortState === "desc") {
    return <ArrowDown className="h-4 w-4 text-[color:var(--accent)]" />;
  }

  return <ArrowUpDown className="h-4 w-4 text-[color:var(--color-text-secondary)]" />;
}

export default function DataTable<TData, TValue>({
  columns,
  data,
  searchPlaceholder = "Search",
  emptyTitle = "No results found",
  emptyDescription = "Try changing your search or filter settings.",
  isLoading = false,
  initialPageSize = 5,
  pageSizeOptions = [5, 10, 20],
  toolbarAction,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: initialPageSize,
  });

  const resolvedPageSizeOptions = useMemo(() => {
    const merged = new Set([...pageSizeOptions, initialPageSize]);
    return [...merged].sort((a, b) => a - b);
  }, [initialPageSize, pageSizeOptions]);

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      globalFilter,
      pagination,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onPaginationChange: setPagination,
    globalFilterFn: (row, _columnId, filterValue) => {
      const query = String(filterValue ?? "").trim().toLowerCase();
      if (!query) {
        return true;
      }

      const original = row.original;
      if (!original || typeof original !== "object") {
        return String(original ?? "").toLowerCase().includes(query);
      }

      return Object.values(original as Record<string, unknown>).some((value) =>
        String(value ?? "").toLowerCase().includes(query)
      );
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const rows = table.getRowModel().rows;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--color-border)] px-[var(--card-padding)] py-4">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--color-text-secondary)]" />
          <input
            value={globalFilter}
            onChange={(event) => {
              table.setPageIndex(0);
              setGlobalFilter(event.target.value);
            }}
            placeholder={searchPlaceholder}
            className="h-10 w-full rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] pl-10 pr-3 text-sm text-[color:var(--color-text-primary)] outline-none transition-colors placeholder:text-[color:var(--color-text-secondary)] focus:border-[color:var(--accent)]"
          />
        </div>

        {toolbarAction ? <div className="shrink-0">{toolbarAction}</div> : null}
      </div>

      {isLoading ? (
        <div className="px-[var(--card-padding)] py-5">
          <LoadingState />
        </div>
      ) : rows.length === 0 ? (
        <div className="px-[var(--card-padding)] py-5">
          <EmptyState title={emptyTitle} description={emptyDescription} />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse">
              <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id} className="border-b border-[color:var(--color-border)]">
                    {headerGroup.headers.map((header) => {
                      const canSort = header.column.getCanSort();
                      const sortState = header.column.getIsSorted();

                      return (
                        <th
                          key={header.id}
                          className="px-[var(--table-cell-padding-x)] py-[var(--table-cell-padding-y)] text-left text-xs font-semibold uppercase tracking-[0.08em] text-[color:var(--color-text-secondary)]"
                        >
                          {header.isPlaceholder ? null : canSort ? (
                            <button
                              type="button"
                              onClick={header.column.getToggleSortingHandler()}
                              className="flex items-center gap-2 text-left"
                            >
                              <span>
                                {flexRender(
                                  header.column.columnDef.header,
                                  header.getContext()
                                )}
                              </span>
                              {renderSortIcon(sortState)}
                            </button>
                          ) : (
                            flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )
                          )}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-[color:var(--color-border)] last:border-b-0 hover:bg-[color:var(--color-bg-hover)]/70"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className="px-[var(--table-cell-padding-x)] py-[var(--table-cell-padding-y)] text-sm text-[color:var(--color-text-primary)]"
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--color-border)] px-[var(--card-padding)] py-3">
            <p className="text-sm text-[color:var(--color-text-secondary)]">
              Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={table.getState().pagination.pageSize}
                onChange={(event) => table.setPageSize(Number(event.target.value))}
                className="h-9 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] px-2 text-sm text-[color:var(--color-text-primary)]"
              >
                {resolvedPageSizeOptions.map((sizeOption) => (
                  <option key={sizeOption} value={sizeOption}>
                    {sizeOption} / page
                  </option>
                ))}
              </select>

              <button
                type="button"
                className={paginationButtonClass(!table.getCanPreviousPage())}
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                Previous
              </button>

              <button
                type="button"
                className={paginationButtonClass(!table.getCanNextPage())}
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}

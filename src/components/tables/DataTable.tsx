"use client";

import { useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowUpDown, Download } from "lucide-react";
import { useOps } from "@/components/ops/OpsProvider";
import { TablePagination } from "@/components/tables/TablePagination";

export function DataTable<T>({
  data,
  columns,
  exportName,
  defaultPageSize = 10,
}: {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  exportName?: string;
  defaultPageSize?: number;
}) {
  const { density } = useOps();
  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useReactTable({
    data,
    columns,
    initialState: { pagination: { pageSize: defaultPageSize } },
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const rowHeight = density === "compact" ? "h-7" : density === "comfortable" ? "h-10" : "h-8";

  const exportCsv = () => {
    const keys = columns.map((c) => String(c.id ?? (c as { accessorKey?: string }).accessorKey ?? "col"));
    const header = [...keys, "provenance"].join(",");
    const lines = data.map((row) =>
      [...keys.map((k) => JSON.stringify((row as Record<string, unknown>)[k] ?? "")), "mock"].join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exportName || "ops-export"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-2">
      {exportName && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex h-7 items-center gap-1.5 rounded-ops border border-border-strong bg-surface-2 px-2.5 font-mono text-[11px] text-ink-muted hover:text-ink"
          >
            <Download className="h-3 w-3" /> Export CSV (redacted)
          </button>
        </div>
      )}
      <div className="ops-table-shell">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-surface-2 font-mono text-[11px] uppercase tracking-wider text-ink-muted shadow-[inset_0_-1px_0_rgba(57,83,67,0.8)]">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b border-border-strong">
                {hg.headers.map((header) => (
                  <th key={header.id} className="px-3.5 py-2.5 font-semibold">
                    {header.isPlaceholder ? null : (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1.5 hover:text-white"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-border">
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className={`${rowHeight} transition-colors hover:bg-surface-2`}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-3.5 py-2.5">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <TablePagination
          page={table.getState().pagination.pageIndex + 1}
          totalPages={Math.max(1, table.getPageCount())}
          total={data.length}
          start={data.length === 0 ? 0 : table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}
          end={Math.min((table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize, data.length)}
          pageSize={table.getState().pagination.pageSize}
          onPageChange={(next) => table.setPageIndex(next - 1)}
          onPageSizeChange={(nextSize) => table.setPageSize(nextSize)}
        />
      </div>
    </div>
  );
}

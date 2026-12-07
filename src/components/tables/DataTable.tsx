"use client";

import { useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowUpDown, Download } from "lucide-react";
import { useOps } from "@/components/ops/OpsProvider";

export function DataTable<T>({
  data,
  columns,
  exportName,
}: {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  exportName?: string;
}) {
  const { density } = useOps();
  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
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
      <div className="overflow-x-auto rounded-panel border border-border-strong bg-surface-1 shadow-[0_4px_18px_rgba(0,0,0,0.38)]">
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
                  <td key={cell.id} className="px-3.5 py-2">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

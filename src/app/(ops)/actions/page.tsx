"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps } from "@/components/ops/OpsProvider";
import { RiskBadge, LoadingState } from "@/components/ops/Badges";
import { OpsPageHeader } from "@/components/ops/PageHeader";
import { TablePagination, useTablePagination } from "@/components/tables/TablePagination";
import type { ActionRecord } from "@/lib/contracts/schemas";

export default function ActionsPage() {
  const { ctx } = useOps();
  const q = useQuery({
    queryKey: ["actions", ctx.mockForce],
    queryFn: () => opsFetch<{ items: ActionRecord[] }>("/actions", ctx),
  });
  const pg = useTablePagination(q.data?.items ?? [], 10);

  if (q.isLoading) return <LoadingState rows={8} />;

  return (
    <div className="space-y-5">
      <OpsPageHeader
        eyebrow="CUSTOMERS // AUDIT LEDGER"
        title="Actions & Execution Cascade"
        description="ExecPath (Tier-0 / ModelTier) and ActuationTier (system_api…human_gate) kept separate."
      />
      <div className="ops-table-shell">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
            <tr className="border-b border-border">
              <th className="px-3 py-2">Action ID</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Risk</th>
              <th className="px-3 py-2">ExecPath</th>
              <th className="px-3 py-2">ActuationTier</th>
              <th className="px-3 py-2">Latency</th>
              <th className="px-3 py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pg.paginated.map((a) => (
              <tr key={a.id} className="hover:bg-surface-2">
                <td className="px-3 py-2 font-mono font-semibold">
                  <Link href={`/actions/${a.id}`} className="text-neon hover:underline">{a.id}</Link>
                </td>
                <td className="px-3 py-2 font-mono text-ink">{a.actionType}</td>
                <td className="px-3 py-2"><RiskBadge risk={a.riskLevel} /></td>
                <td className="px-3 py-2 font-mono text-[11px] text-ink-muted">{a.execPath}</td>
                <td className="px-3 py-2 font-mono text-[11px] text-ink-muted">{a.actuationTier}</td>
                <td className="px-3 py-2 font-mono tabular-nums text-ink">{a.latencyMs} ms</td>
                <td className="px-3 py-2 font-mono text-ink">{a.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <TablePagination
          page={pg.page}
          totalPages={pg.totalPages}
          total={pg.total}
          start={pg.start}
          end={pg.end}
          pageSize={pg.pageSize}
          onPageChange={pg.setPage}
          onPageSizeChange={pg.setPageSize}
        />
      </div>
    </div>
  );
}

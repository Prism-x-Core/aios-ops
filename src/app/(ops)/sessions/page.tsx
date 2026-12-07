"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps } from "@/components/ops/OpsProvider";
import { RiskBadge, LoadingState } from "@/components/ops/Badges";
import { OpsPageHeader } from "@/components/ops/PageHeader";
import { TablePagination, useTablePagination } from "@/components/tables/TablePagination";
import type { SessionRecord } from "@/lib/contracts/schemas";

export default function SessionsPage() {
  const { ctx } = useOps();
  const q = useQuery({
    queryKey: ["sessions", ctx.mockForce],
    queryFn: () => opsFetch<{ items: SessionRecord[] }>("/sessions", ctx),
  });
  const pg = useTablePagination(q.data?.items ?? [], 10);

  if (q.isLoading) return <LoadingState rows={8} />;

  return (
    <div className="space-y-5">
      <OpsPageHeader
        eyebrow="CUSTOMERS // TELEMETRY"
        title="Sessions"
        description="No raw audio, transcripts, or screen frames are stored or shown."
      />
      <div className="ops-table-shell">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
            <tr className="border-b border-border">
              <th className="px-3 py-2">Session ID</th>
              <th className="px-3 py-2">Tenant</th>
              <th className="px-3 py-2">Platform</th>
              <th className="px-3 py-2">Turns</th>
              <th className="px-3 py-2">Intents</th>
              <th className="px-3 py-2">Max Risk</th>
              <th className="px-3 py-2">Outcome</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pg.paginated.map((s) => (
              <tr key={s.id} className="hover:bg-surface-2">
                <td className="px-3 py-2 font-mono font-semibold">
                  <Link href={`/sessions/${s.id}`} className="text-neon hover:underline">{s.id}</Link>
                </td>
                <td className="px-3 py-2 font-mono text-ink-muted">{s.tenantId}</td>
                <td className="px-3 py-2 font-mono text-ink-muted">{s.platform}</td>
                <td className="px-3 py-2 font-mono text-ink">{s.turns}</td>
                <td className="px-3 py-2 font-mono text-[11px] text-ink-muted">{s.intentClasses.join(", ")}</td>
                <td className="px-3 py-2"><RiskBadge risk={s.maxRiskLevel} /></td>
                <td className="px-3 py-2 font-mono text-ink">{s.outcome}</td>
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

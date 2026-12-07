"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps } from "@/components/ops/OpsProvider";
import { RiskBadge, StatusBadge, StatCard, LoadingState } from "@/components/ops/Badges";
import { OpsPageHeader, OpsPanel } from "@/components/ops/PageHeader";
import { OpsBarChart, CHART_COLORS } from "@/components/charts/OpsCharts";
import { TablePagination, useTablePagination } from "@/components/tables/TablePagination";
import type { ActionRecord } from "@/lib/contracts/schemas";

export default function ActionsPage() {
  const { ctx } = useOps();
  const q = useQuery({
    queryKey: ["actions", ctx.mockForce],
    queryFn: () => opsFetch<{ items: ActionRecord[] }>("/actions", ctx),
  });
  const items = q.data?.items ?? [];
  const pg = useTablePagination(items, 10);

  if (q.isLoading) return <LoadingState rows={8} />;

  const localCount = items.filter((a) => a.execPath.toLowerCase().includes("tier0") || a.execPath.toLowerCase().includes("local")).length;
  const highRiskCount = items.filter((a) => a.riskLevel === "level_2_medium" || a.riskLevel === "level_3_high").length;
  const avgLatency = items.length ? Math.round(items.reduce((s, a) => s + a.latencyMs, 0) / items.length) : 0;

  const execDist = Object.entries(
    items.reduce<Record<string, number>>((acc, a) => {
      acc[a.execPath] = (acc[a.execPath] ?? 0) + 1;
      return acc;
    }, {})
  ).map(([name, value], i) => ({
    name,
    value,
    color: [CHART_COLORS.neon, CHART_COLORS.cyan, CHART_COLORS.violet, CHART_COLORS.amber][i % 4],
  }));

  return (
    <div className="space-y-5">
      <OpsPageHeader
        eyebrow="CUSTOMERS // AUDIT LEDGER"
        title="Actions & Execution Cascade"
        description="ExecPath (Tier-0 / ModelTier) and ActuationTier (system_api…human_gate) kept separate."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Actions" value={items.length} badge="LEDGER" sub="Sampled execution trace" accent="neon" />
        <StatCard
          label="Local / Tier-0"
          value={`${items.length ? Math.round((localCount / items.length) * 100) : 0}%`}
          badge="OFFLOAD"
          sub={`${localCount} local runs`}
          accent="cyan"
        />
        <StatCard label="Avg Latency" value={`${avgLatency} ms`} badge="CASCADE" sub="End-to-end actuation" accent="violet" />
        <StatCard label="Elevated Risk (L2/L3)" value={highRiskCount} badge="GUARDED" sub="Policy-gated actions" accent="amber" />
      </div>

      <OpsPanel title="Execution Path Breakdown" accent="cyan">
        <OpsBarChart data={execDist} height={170} />
      </OpsPanel>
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
                <td className="px-3 py-2 font-mono text-ink"><StatusBadge status={a.status} /></td>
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

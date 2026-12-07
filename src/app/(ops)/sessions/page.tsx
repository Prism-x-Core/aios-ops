"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps } from "@/components/ops/OpsProvider";
import { RiskBadge, StatusBadge, StatCard, LoadingState } from "@/components/ops/Badges";
import { OpsPageHeader, OpsPanel } from "@/components/ops/PageHeader";
import { OpsBarChart, CHART_COLORS } from "@/components/charts/OpsCharts";
import { TablePagination, useTablePagination } from "@/components/tables/TablePagination";
import type { SessionRecord } from "@/lib/contracts/schemas";

export default function SessionsPage() {
  const { ctx } = useOps();
  const q = useQuery({
    queryKey: ["sessions", ctx.mockForce],
    queryFn: () => opsFetch<{ items: SessionRecord[] }>("/sessions", ctx),
  });
  const items = q.data?.items ?? [];
  const pg = useTablePagination(items, 10);

  if (q.isLoading) return <LoadingState rows={8} />;

  const avgTurns = items.length ? (items.reduce((s, x) => s + x.turns, 0) / items.length).toFixed(1) : "0";
  const highRiskSessions = items.filter((x) => x.maxRiskLevel === "level_2_medium" || x.maxRiskLevel === "level_3_high").length;
  const succeeded = items.filter((x) => x.outcome.toLowerCase().includes("ok") || x.outcome.toLowerCase().includes("complet") || x.outcome.toLowerCase().includes("succ")).length;

  const platformDist = Object.entries(
    items.reduce<Record<string, number>>((acc, x) => {
      acc[x.platform] = (acc[x.platform] ?? 0) + 1;
      return acc;
    }, {})
  ).map(([name, value], i) => ({
    name,
    value,
    color: [CHART_COLORS.cyan, CHART_COLORS.neon, CHART_COLORS.violet, CHART_COLORS.amber][i % 4],
  }));

  return (
    <div className="space-y-5">
      <OpsPageHeader
        eyebrow="CUSTOMERS // TELEMETRY"
        title="Sessions"
        description="No raw audio, transcripts, or screen frames are stored or shown."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Sessions" value={items.length} badge="LIVE" sub="Zero-transcript telemetry" accent="neon" />
        <StatCard label="Avg Turns / Session" value={avgTurns} badge="DEPTH" sub="Multi-step intent chains" accent="cyan" />
        <StatCard label="Clean Outcomes" value={succeeded} badge="SUCCESS" sub="Completed without escalation" accent="violet" />
        <StatCard label="Elevated Risk (L2/L3)" value={highRiskSessions} badge="MONITORED" sub="Trust Gate evaluations" accent="amber" />
      </div>

      <OpsPanel title="Sessions by Platform" accent="violet">
        <OpsBarChart data={platformDist} height={170} />
      </OpsPanel>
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
                <td className="px-3 py-2 font-mono text-ink"><StatusBadge status={s.outcome} /></td>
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

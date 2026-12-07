"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { RiskBadge, StatusBadge, StatCard, LoadingState, ErrorState } from "@/components/ops/Badges";
import { OpsPageHeader, OpsPanel } from "@/components/ops/PageHeader";
import { OpsBarChart, CHART_COLORS } from "@/components/charts/OpsCharts";
import { TablePagination, useTablePagination } from "@/components/tables/TablePagination";
import type { SafetyQueueItem } from "@/lib/contracts/schemas";
import { toast } from "sonner";

export default function SafetyPage() {
  const { ctx } = useOps();
  const canResolve = useCan("safety.resolve");
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ["safety-queue", ctx.mockForce],
    queryFn: () => opsFetch<{ items: SafetyQueueItem[] }>("/safety/queue", ctx),
  });
  const items = q.data?.items ?? [];
  const pg = useTablePagination(items, 10);

  const resolveMut = useMutation({
    mutationFn: (vars: { id: string; decision: "allow" | "block" | "need_more" }) =>
      opsFetch(`/safety/queue/${vars.id}/resolve`, ctx, {
        method: "POST",
        body: JSON.stringify({ decision: vars.decision, note: `Triaged as ${vars.decision}` }),
      }),
    onSuccess: (_, v) => {
      toast.success(`Resolved ${v.id} -> ${v.decision} (no action executed)`);
      qc.invalidateQueries({ queryKey: ["safety-queue"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const pendingCount = items.filter((x) => x.status === "pending").length;
  const highRiskCount = items.filter((x) => x.riskLevel === "level_3_high").length;
  const taintedCount = items.filter((x) => x.isTainted).length;

  const riskDist = [
    { name: "L0 Benign", value: items.filter((x) => x.riskLevel === "level_0_benign").length, color: CHART_COLORS.neon },
    { name: "L1 Low", value: items.filter((x) => x.riskLevel === "level_1_low").length, color: CHART_COLORS.cyan },
    { name: "L2 Med", value: items.filter((x) => x.riskLevel === "level_2_medium").length, color: CHART_COLORS.amber },
    { name: "L3 High", value: items.filter((x) => x.riskLevel === "level_3_high").length, color: CHART_COLORS.danger },
  ];

  return (
    <div className="space-y-5">
      <OpsPageHeader
        eyebrow="INCIDENTS & SAFETY // ABUSE TRIAGE"
        title="Trust & Safety Queue"
        description="Resolving a queue item never executes or approves the underlying user action. Manual Trust Gate override is forbidden."
      />

      {!q.isLoading && !q.isError && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Queue Volume" value={items.length} badge="TRIAGE" sub="Safety review items" accent="cyan" />
            <StatCard label="Pending Review" value={pendingCount} badge="OPEN" sub="Awaiting ops_trust decision" accent="amber" />
            <StatCard label="High Risk (L3)" value={highRiskCount} badge="CRITICAL" sub="Trust Gate escalated" accent={highRiskCount > 0 ? "danger" : "neon"} />
            <StatCard label="Tainted Contexts" value={taintedCount} badge="ISOLATED" sub="Untrusted prompt origin" accent="violet" />
          </div>

          <OpsPanel title="Queue Distribution by Risk Level" accent="warn">
            <OpsBarChart data={riskDist} height={160} />
          </OpsPanel>
        </>
      )}

      {q.isLoading ? (
        <LoadingState rows={6} />
      ) : q.isError ? (
        <ErrorState detail={(q.error as Error).message} onRetry={() => q.refetch()} />
      ) : (
        <div className="ops-table-shell">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
              <tr className="border-b border-border">
                <th className="px-3 py-2">ID</th>
                <th className="px-3 py-2">Tenant</th>
                <th className="px-3 py-2">Reason</th>
                <th className="px-3 py-2">Action Type</th>
                <th className="px-3 py-2">Risk</th>
                <th className="px-3 py-2">Tainted</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Triage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {pg.paginated.map((item) => (
                <tr key={item.id} className="hover:bg-surface-2">
                  <td className="px-3 py-2 font-mono text-ink">{item.id}</td>
                  <td className="px-3 py-2 font-mono text-neon">{item.tenantId}</td>
                  <td className="px-3 py-2 font-mono text-sem-warn">{item.reason}</td>
                  <td className="px-3 py-2 font-mono text-ink">{item.actionType}</td>
                  <td className="px-3 py-2"><RiskBadge risk={item.riskLevel} /></td>
                  <td className="px-3 py-2 font-mono">{item.isTainted ? "YES" : "no"}</td>
                  <td className="px-3 py-2 font-mono text-ink-muted"><StatusBadge status={item.status} /></td>
                  <td className="px-3 py-2 text-right">
                    <div className="inline-flex gap-1">
                      {(["allow", "block", "need_more"] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          disabled={!canResolve}
                          title={!canResolve ? "Requires ops_trust" : d}
                          onClick={() => resolveMut.mutate({ id: item.id, decision: d })}
                          className="rounded border border-border-strong bg-surface-2 px-2 py-0.5 font-mono text-[11px] text-ink hover:border-neon disabled:opacity-40"
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </td>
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
      )}
    </div>
  );
}

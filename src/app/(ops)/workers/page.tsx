"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { LoadingState, StatCard, StatusBadge } from "@/components/ops/Badges";
import { OpsPageHeader, OpsPanel } from "@/components/ops/PageHeader";
import { OpsBarChart, CHART_COLORS } from "@/components/charts/OpsCharts";
import { TablePagination, useTablePagination } from "@/components/tables/TablePagination";
import type { WorkerJob } from "@/lib/contracts/schemas";
import { toast } from "sonner";

export default function WorkersPage() {
  const { ctx } = useOps();
  const canWorkers = useCan("workers.write");
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ["worker-jobs", ctx.mockForce],
    queryFn: () => opsFetch<{ items: WorkerJob[] }>("/workers/jobs", ctx),
  });
  const items = q.data?.items ?? [];
  const pg = useTablePagination(items, 10);

  const mut = useMutation({
    mutationFn: (vars: { id: string; op: "replay" | "terminate" }) =>
      opsFetch(`/workers/jobs/${vars.id}/${vars.op}`, ctx, { method: "POST" }),
    onSuccess: (_, v) => {
      toast.success(`Job ${v.id} ${v.op} queued`);
      qc.invalidateQueries({ queryKey: ["worker-jobs"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isLoading) return <LoadingState rows={8} />;

  const runningCount = items.filter((j) => j.status === "running" || j.status === "paused_for_approval").length;
  const stuckOrFailed = items.filter((j) => j.status === "stuck" || j.status === "failed").length;
  const avgStep = items.length ? (items.reduce((s, j) => s + j.agentStep, 0) / items.length).toFixed(1) : "0";

  const queueDist = Object.entries(
    items.reduce<Record<string, number>>((acc, j) => {
      acc[j.queue] = (acc[j.queue] ?? 0) + 1;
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
        eyebrow="PLATFORM // TEMPORAL"
        title="Worker & Temporal Queues"
        description="6 bulkhead queues (aios-comms, aios-main, aios-memory, aios-mesh, aios-browser, aios-evals). Max agent step cap: 5."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Jobs" value={items.length} badge="TEMPORAL" sub="Across 6 bulkheads" accent="neon" />
        <StatCard label="Running / Queued" value={runningCount} badge="ACTIVE" sub="In-flight executions" accent="cyan" />
        <StatCard label="Stuck / Failed" value={stuckOrFailed} badge="ALERT" sub="Needs replay or kill" accent={stuckOrFailed > 0 ? "danger" : "neon"} />
        <StatCard label="Avg Agent Step" value={`${avgStep} / 5`} badge="CAP 5" sub="Bounded loop safety" accent="violet" />
      </div>

      <OpsPanel title="Bulkhead Queue Load" accent="cyan">
        <OpsBarChart data={queueDist} height={165} />
      </OpsPanel>
      <div className="ops-table-shell">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
            <tr className="border-b border-border">
              <th className="px-3 py-2">Job ID</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Queue</th>
              <th className="px-3 py-2">Tenant</th>
              <th className="px-3 py-2">Step</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pg.paginated.map((j) => (
              <tr key={j.id} className="hover:bg-surface-2">
                <td className="px-3 py-2 font-mono text-ink">{j.id}</td>
                <td className="px-3 py-2 font-mono text-ink-muted">{j.jobType}</td>
                <td className="px-3 py-2 font-mono text-neon">{j.queue}</td>
                <td className="px-3 py-2 font-mono text-ink-muted">{j.tenantId}</td>
                <td className="px-3 py-2 font-mono text-ink">{j.agentStep}/5</td>
                <td className="px-3 py-2 font-mono"><StatusBadge status={j.status} /></td>
                <td className="px-3 py-2 text-right">
                  <div className="inline-flex gap-1">
                    <button
                      type="button"
                      disabled={!canWorkers}
                      onClick={() => mut.mutate({ id: j.id, op: "replay" })}
                      className="rounded border border-border-strong px-2 py-0.5 font-mono text-[11px] text-ink hover:border-neon disabled:opacity-40"
                    >
                      Replay
                    </button>
                    <button
                      type="button"
                      disabled={!canWorkers}
                      onClick={() => mut.mutate({ id: j.id, op: "terminate" })}
                      className="rounded border border-sem-danger/50 px-2 py-0.5 font-mono text-[11px] text-sem-danger disabled:opacity-40"
                    >
                      Terminate
                    </button>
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
    </div>
  );
}

"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { ProvenanceBadge, StatCard, LoadingState, ErrorState } from "@/components/ops/Badges";
import { OpsPageHeader, OpsPanel } from "@/components/ops/PageHeader";
import { OpsBarChart, CHART_COLORS } from "@/components/charts/OpsCharts";
import { TablePagination, useTablePagination } from "@/components/tables/TablePagination";
import { ConfirmActionModal } from "@/components/ops/Dialogs";
import type { KillSwitch } from "@/lib/contracts/schemas";
import { toast } from "sonner";

export default function KillSwitchesPage() {
  const { ctx, ticket } = useOps();
  const canKill = useCan("kill_switch.write");
  const qc = useQueryClient();
  const [selected, setSelected] = useState<KillSwitch | null>(null);

  const q = useQuery({
    queryKey: ["kill-switches", ctx.mockForce],
    queryFn: () => opsFetch<{ items: KillSwitch[] }>("/kill-switches", ctx),
  });
  const items = q.data?.items ?? [];
  const pg = useTablePagination(items, 10);

  const mut = useMutation({
    mutationFn: (vars: { key: string; enabled: boolean; reason: string }) =>
      opsFetch<KillSwitch>(`/kill-switches/${vars.key}`, ctx, {
        method: "PUT",
        body: JSON.stringify({ enabled: vars.enabled, reason: vars.reason, ttl_seconds: 3600 }),
      }),
    onSuccess: (res) => {
      toast.success(`Kill switch ${res.key} -> ${res.enabled ? "ON" : "OFF"}`);
      qc.invalidateQueries({ queryKey: ["kill-switches"] });
      setSelected(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const activeCount = items.filter((ks) => ks.enabled).length;
  const standbyCount = items.length - activeCount;
  const ttlCount = items.filter((ks) => Boolean(ks.ttlRemainingSec)).length;
  const scopeDist = Object.entries(
    items.reduce<Record<string, number>>((acc, ks) => {
      acc[ks.scope] = (acc[ks.scope] ?? 0) + 1;
      return acc;
    }, {})
  ).map(([name, value], i) => ({
    name,
    value,
    color: [CHART_COLORS.danger, CHART_COLORS.amber, CHART_COLORS.cyan, CHART_COLORS.violet][i % 4],
  }));

  return (
    <div className="space-y-6">
      <OpsPageHeader
        eyebrow="INCIDENTS & SAFETY // EMERGENCY CONTROLS"
        title="Kill Switches"
        description="Emergency actuation halts across global, region, plan-tier, and tenant scopes."
        actions={
          <span className="inline-flex items-center gap-2 font-mono text-xs text-sky-300">
            Propagation &lt; 50 ms <ProvenanceBadge provenance="target" />
          </span>
        }
      />

      {!q.isLoading && !q.isError && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Active Halts (ON)"
              value={activeCount}
              badge="LIVE HALT"
              sub="Actuation paths blocked"
              accent={activeCount > 0 ? "danger" : "neon"}
            />
            <StatCard label="Standby Safe (OFF)" value={standbyCount} badge="NOMINAL" sub="Normal routing active" accent="neon" />
            <StatCard label="TTL Auto-Expiry" value={ttlCount} badge="BOUNDED" sub="Auto-revert timers" accent="amber" />
            <StatCard label="Scopes Covered" value={scopeDist.length} badge="BLAST RADIUS" sub="Global / region / tier" accent="cyan" />
          </div>

          <OpsPanel title="Kill Switches by Scope" accent="danger">
            <OpsBarChart data={scopeDist} height={155} />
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
                <th className="px-3 py-2.5">Key</th>
                <th className="px-3 py-2.5">Effect</th>
                <th className="px-3 py-2.5">Scope</th>
                <th className="px-3 py-2.5">State</th>
                <th className="px-3 py-2.5">TTL</th>
                <th className="px-3 py-2.5">Ticket / Reason</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {pg.paginated.map((ks) => (
                <tr key={ks.key} className="hover:bg-surface-2">
                  <td className="px-3 py-2 font-mono font-semibold text-white">{ks.key}</td>
                  <td className="px-3 py-2 text-ink-muted">{ks.effect}</td>
                  <td className="px-3 py-2 font-mono">
                    <span className="rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-medium uppercase text-sky-300">
                      {ks.scope}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        ks.enabled
                          ? "border-sem-danger/70 bg-sem-danger/20 text-sem-danger shadow-[0_0_10px_rgba(255,77,79,0.2)]"
                          : "border-neon/40 bg-neon/10 text-neon"
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${ks.enabled ? "animate-pulse bg-sem-danger" : "bg-neon"}`} />
                      {ks.enabled ? "ON" : "OFF"}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-mono text-amber-300">
                    {ks.ttlRemainingSec ? `${ks.ttlRemainingSec}s` : "—"}
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-ink-muted">
                    {ks.ticket ? `${ks.ticket} · ${ks.reason}` : "—"}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      disabled={!canKill}
                      title={!canKill ? "Requires ops_sre" : `Toggle ${ks.key}`}
                      onClick={() => setSelected(ks)}
                      className={`${ks.enabled ? "ops-btn-secondary" : "ops-btn-danger"} h-7 px-2.5 font-mono`}
                    >
                      Flip {ks.enabled ? "OFF" : "ON"}
                    </button>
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

      <OpsPanel title="On-Device Controls (Non-Operable from Ops)" accent="info">
        <p className="text-xs text-ink-muted">
          Desktop panic hotkey (<span className="font-mono text-white">Ctrl+Alt+Shift+Escape</span> /{" "}
          <span className="font-mono text-white">Ctrl+Alt+Shift+K</span>) and Mobile hold{" "}
          <span className="font-mono text-white">Volume Down + Power 3s</span> halt local actuators
          on-device. Ops never triggers client-side panic remotely.
        </p>
        <p className="mt-2 font-mono text-[11px] text-sem-info">
          Doc note: actuator halt target varies across docs (&lt;200 ms OPS_RUNBOOK vs &lt;50 ms
          DEVICE_AUTOMATION vs &lt;25 ms PLAN_05).
        </p>
      </OpsPanel>

      <ConfirmActionModal
        open={Boolean(selected)}
        title={`Toggle Kill Switch: ${selected?.key ?? ""}`}
        description={`Flip ${selected?.key} to ${selected?.enabled ? "OFF" : "ON"}`}
        requireTypeConfirm={selected?.key === "global_all" && !selected?.enabled ? "GLOBAL_STOP" : undefined}
        requireStepUp={selected?.key === "global_all" && !selected?.enabled}
        ticket={ticket}
        onClose={() => setSelected(null)}
        onConfirm={(reason) => {
          if (!selected) return;
          mut.mutate({ key: selected.key, enabled: !selected.enabled, reason });
        }}
      />
    </div>
  );
}

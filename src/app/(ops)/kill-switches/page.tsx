"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { ProvenanceBadge, LoadingState, ErrorState } from "@/components/ops/Badges";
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-ink">Kill Switches</h1>
          <p className="text-xs text-ink-muted">
            Emergency actuation halts. Propagation target: &lt; 50 ms <ProvenanceBadge provenance="target" />
          </p>
        </div>
      </div>

      {q.isLoading ? (
        <LoadingState rows={6} />
      ) : q.isError ? (
        <ErrorState detail={(q.error as Error).message} onRetry={() => q.refetch()} />
      ) : (
        <div className="overflow-x-auto rounded-panel border border-border bg-surface-1">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
              <tr className="border-b border-border">
                <th className="px-3 py-2">Key</th>
                <th className="px-3 py-2">Effect</th>
                <th className="px-3 py-2">Scope</th>
                <th className="px-3 py-2">State</th>
                <th className="px-3 py-2">TTL</th>
                <th className="px-3 py-2">Ticket / Reason</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(q.data?.items ?? []).map((ks) => (
                <tr key={ks.key} className="hover:bg-surface-2">
                  <td className="px-3 py-2 font-mono font-semibold text-ink">{ks.key}</td>
                  <td className="px-3 py-2 text-ink-muted">{ks.effect}</td>
                  <td className="px-3 py-2 font-mono text-ink-muted">{ks.scope}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex rounded px-2 py-0.5 font-mono text-[11px] font-bold ${
                        ks.enabled ? "bg-sem-danger text-white" : "bg-surface-3 text-ink-muted"
                      }`}
                    >
                      {ks.enabled ? "ON" : "OFF"}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-mono text-ink-muted">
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
                      className="rounded-ops border border-border-strong bg-surface-2 px-2.5 py-1 font-mono text-xs text-ink hover:border-neon disabled:opacity-40"
                    >
                      Flip {ks.enabled ? "OFF" : "ON"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Non-operable On-Device Panic Info Card */}
      <div className="rounded-panel border border-border-strong bg-surface-1 p-4 text-xs text-ink-muted">
        <p className="font-mono text-[11px] font-semibold text-ink">
          On-Device Controls (Non-Operable from Ops)
        </p>
        <p className="mt-1">
          Desktop panic hotkey (<span className="font-mono text-ink">Ctrl+Alt+Shift+Escape</span> /{" "}
          <span className="font-mono text-ink">Ctrl+Alt+Shift+K</span>) and Mobile hold{" "}
          <span className="font-mono text-ink">Volume Down + Power 3s</span> halt local actuators
          on-device. Ops never triggers client-side panic remotely.
        </p>
        <p className="mt-2 font-mono text-[11px] text-sem-info">
          Doc note: actuator halt target varies across docs (&lt;200 ms OPS_RUNBOOK vs &lt;50 ms
          DEVICE_AUTOMATION vs &lt;25 ms PLAN_05).
        </p>
      </div>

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

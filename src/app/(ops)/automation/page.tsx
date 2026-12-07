"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { CompatBadge, LoadingState } from "@/components/ops/Badges";
import { OpsPageHeader } from "@/components/ops/PageHeader";
import type { CompatRow } from "@/lib/contracts/schemas";
import { toast } from "sonner";

export default function AutomationPage() {
  const { ctx } = useOps();
  const canKill = useCan("automation.kill");
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ["automation-matrix", ctx.mockForce],
    queryFn: () => opsFetch<{ items: CompatRow[] }>("/automation/matrix", ctx),
  });

  const killMut = useMutation({
    mutationFn: (vars: { packageId: string; killed: boolean }) =>
      opsFetch(`/safety/automation-kills/${encodeURIComponent(vars.packageId)}`, ctx, {
        method: "PUT",
        body: JSON.stringify({ killed: vars.killed, reason: "Ghost Fingers package kill" }),
      }),
    onSuccess: () => {
      toast.success("Package automation kill updated (audited)");
      qc.invalidateQueries({ queryKey: ["automation-matrix"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isLoading) return <LoadingState rows={8} />;

  return (
    <div className="space-y-5">
      <OpsPageHeader
        eyebrow="FLEET // ACTUATION CASCADE"
        title="Ghost Fingers & App Compatibility Matrix"
        description="Actuation cascade T1–T5 (DEVICE_AUTOMATION). Banking apps & password managers are hard BLOCKED."
      />

      <div className="rounded-panel border border-sem-warn/50 bg-sem-warn/10 px-4 py-2 font-mono text-xs text-sem-warn">
        POLICY: Don&apos;t market an app until its row is GREEN on reference builds.
      </div>

      <div className="overflow-x-auto rounded-panel border border-border bg-surface-1">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
            <tr className="border-b border-border">
              <th className="px-3 py-2">App</th>
              <th className="px-3 py-2">OS</th>
              <th className="px-3 py-2">Primary Path</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Success (n/N)</th>
              <th className="px-3 py-2">Owner</th>
              <th className="px-3 py-2 text-right">Package Kill</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(q.data?.items ?? []).map((r) => (
              <tr key={r.id} className="hover:bg-surface-2">
                <td className="px-3 py-2 font-medium text-ink">{r.app}</td>
                <td className="px-3 py-2 font-mono text-ink-muted">{r.os}</td>
                <td className="px-3 py-2 font-mono text-[11px] text-ink-muted">{r.primaryPath.join(" → ")}</td>
                <td className="px-3 py-2"><CompatBadge status={r.status} /></td>
                <td className="px-3 py-2 font-mono text-ink-muted">
                  {r.totalCount > 0 ? `${r.successCount}/${r.totalCount}` : "—"}
                </td>
                <td className="px-3 py-2 font-mono text-ink-muted">{r.owner}</td>
                <td className="px-3 py-2 text-right">
                  <button
                    type="button"
                    disabled={!canKill || r.status === "BLOCKED"}
                    title={!canKill ? "Requires ops_trust" : "Toggle global package kill"}
                    onClick={() => killMut.mutate({ packageId: r.packageId, killed: !r.killed })}
                    className={`rounded-ops border px-2 py-0.5 font-mono text-[11px] disabled:opacity-40 ${
                      r.killed ? "border-sem-danger bg-sem-danger text-white" : "border-border-strong text-ink-muted"
                    }`}
                  >
                    {r.killed ? "KILLED" : "Kill"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

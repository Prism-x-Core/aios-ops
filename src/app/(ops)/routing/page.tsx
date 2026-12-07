"use client";

import { useQuery } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps } from "@/components/ops/OpsProvider";
import { ProvenanceBadge, LoadingState } from "@/components/ops/Badges";
import type { RouterSlotStatus } from "@/lib/contracts/schemas";

export default function RoutingPage() {
  const { ctx } = useOps();
  const q = useQuery({
    queryKey: ["router-slots", ctx.mockForce],
    queryFn: () => opsFetch<{ items: RouterSlotStatus[] }>("/router/slots", ctx),
  });

  if (q.isLoading) return <LoadingState rows={5} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl font-bold text-ink">AI Routing &amp; Provider Slots</h1>
        <p className="text-xs text-ink-muted">
          EV-R01 invariants: os.hardware billed to cloud = 0 · offline Tier 2/3 calls = 0 · plan-cap violations = 0.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-panel border border-border bg-surface-1 p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">os.hardware Cloud Bills</span>
            <ProvenanceBadge provenance="mock" />
          </div>
          <p className="mt-1 font-mono text-lg font-bold text-neon">0</p>
        </div>
        <div className="rounded-panel border border-border bg-surface-1 p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Offline Tier 2/3 Calls</span>
            <ProvenanceBadge provenance="mock" />
          </div>
          <p className="mt-1 font-mono text-lg font-bold text-neon">0</p>
        </div>
        <div className="rounded-panel border border-border bg-surface-1 p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Plan-Cap Violations</span>
            <ProvenanceBadge provenance="mock" />
          </div>
          <p className="mt-1 font-mono text-lg font-bold text-neon">0</p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-panel border border-border bg-surface-1">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
            <tr className="border-b border-border">
              <th className="px-3 py-2">Slot</th>
              <th className="px-3 py-2">Role</th>
              <th className="px-3 py-2">Primary (Masked)</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">p95 Latency</th>
              <th className="px-3 py-2">Schema Pass</th>
              <th className="px-3 py-2">Cost / 1k</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(q.data?.items ?? []).map((s) => (
              <tr key={s.slot} className="hover:bg-surface-2">
                <td className="px-3 py-2 font-mono font-semibold text-neon">{s.slot}</td>
                <td className="px-3 py-2 text-ink">{s.role}</td>
                <td className="px-3 py-2 font-mono text-ink-muted">{s.primaryProviderId}</td>
                <td className="px-3 py-2 font-mono text-ink">{s.status}</td>
                <td className="px-3 py-2 font-mono text-ink">{s.p95Ms} ms</td>
                <td className="px-3 py-2 font-mono text-neon">{s.schemaPassPct}%</td>
                <td className="px-3 py-2 font-mono text-ink-muted">${s.costPer1kUsd.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

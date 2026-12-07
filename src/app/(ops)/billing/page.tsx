"use client";

import { useQuery } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps } from "@/components/ops/OpsProvider";
import { PlanBadge, ProvenanceBadge, LoadingState } from "@/components/ops/Badges";
import { OpsPageHeader } from "@/components/ops/PageHeader";
import type { Subscription } from "@/lib/contracts/schemas";

export default function BillingPage() {
  const { ctx } = useOps();
  const q = useQuery({
    queryKey: ["billing-subs", ctx.mockForce],
    queryFn: () => opsFetch<{ items: Subscription[] }>("/billing/subscriptions", ctx),
  });

  if (q.isLoading) return <LoadingState rows={8} />;

  return (
    <div className="space-y-5">
      <OpsPageHeader
        eyebrow="COMMERCIAL // SUBSCRIPTIONS"
        title="Billing & Subscriptions"
        description="Stripe mirror — capability plans only."
        actions={
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-sem-info">
            Entitlement propagation &lt;100 ms <ProvenanceBadge provenance="target" />
          </span>
        }
      />

      <div className="overflow-x-auto rounded-panel border border-border bg-surface-1">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
            <tr className="border-b border-border">
              <th className="px-3 py-2">Sub ID</th>
              <th className="px-3 py-2">Tenant</th>
              <th className="px-3 py-2">Plan</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Cycle</th>
              <th className="px-3 py-2">Channel</th>
              <th className="px-3 py-2">MRR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(q.data?.items ?? []).map((s) => (
              <tr key={s.id} className="hover:bg-surface-2">
                <td className="px-3 py-2 font-mono text-ink">{s.id}</td>
                <td className="px-3 py-2 font-mono text-neon">{s.tenantId}</td>
                <td className="px-3 py-2"><PlanBadge plan={s.plan} /></td>
                <td className={`px-3 py-2 font-mono ${s.status === "past_due" ? "text-sem-danger" : "text-ink"}`}>
                  {s.status}
                </td>
                <td className="px-3 py-2 font-mono text-ink-muted">{s.cycle}</td>
                <td className="px-3 py-2 font-mono text-ink-muted">{s.channel}</td>
                <td className="px-3 py-2 font-mono text-ink">${s.mrrUsd}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

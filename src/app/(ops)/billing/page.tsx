"use client";

import { useQuery } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps } from "@/components/ops/OpsProvider";
import { PlanBadge, ProvenanceBadge, StatusBadge, StatCard, LoadingState } from "@/components/ops/Badges";
import { OpsPageHeader, OpsPanel } from "@/components/ops/PageHeader";
import { OpsBarChart, CHART_COLORS } from "@/components/charts/OpsCharts";
import { TablePagination, useTablePagination } from "@/components/tables/TablePagination";
import type { Subscription } from "@/lib/contracts/schemas";

export default function BillingPage() {
  const { ctx } = useOps();
  const q = useQuery({
    queryKey: ["billing-subs", ctx.mockForce],
    queryFn: () => opsFetch<{ items: Subscription[] }>("/billing/subscriptions", ctx),
  });
  const items = q.data?.items ?? [];
  const pg = useTablePagination(items, 10);

  if (q.isLoading) return <LoadingState rows={8} />;

  const totalMrr = items.reduce((s, x) => s + x.mrrUsd, 0);
  const activeCount = items.filter((x) => x.status === "active").length;
  const pastDueCount = items.filter((x) => x.status === "past_due").length;

  const mrrByPlan = [
    { name: "Mesh $19", value: items.filter((x) => x.plan === "personal_mesh").reduce((s, x) => s + x.mrrUsd, 0), color: CHART_COLORS.cyan },
    { name: "Pro $49", value: items.filter((x) => x.plan === "autonomous_pro").reduce((s, x) => s + x.mrrUsd, 0), color: CHART_COLORS.neon },
    { name: "Team $99", value: items.filter((x) => x.plan === "team_workspace").reduce((s, x) => s + x.mrrUsd, 0), color: CHART_COLORS.violet },
  ];

  return (
    <div className="space-y-5">
      <OpsPageHeader
        eyebrow="COMMERCIAL // SUBSCRIPTIONS"
        title="Billing & Subscriptions"
        description="Stripe mirror — capability plans only."
        actions={
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-sky-300">
            Entitlement propagation &lt;100 ms <ProvenanceBadge provenance="target" />
          </span>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Tracked MRR" value={`$${totalMrr.toLocaleString()}`} badge="REVENUE" sub="Recurring capability plans" accent="neon" />
        <StatCard label="Subscriptions" value={items.length} badge="STRIPE" sub="Mirrored ledger rows" accent="cyan" />
        <StatCard label="Active Paid" value={activeCount} badge="HEALTHY" sub="Entitlements synced" accent="violet" />
        <StatCard label="Past Due" value={pastDueCount} badge="DUNNING" sub="Grace / retry state" accent={pastDueCount > 0 ? "danger" : "amber"} />
      </div>

      <OpsPanel title="Monthly Recurring Revenue by Plan ($ USD)" accent="cyan">
        <OpsBarChart data={mrrByPlan} height={165} unit="USD" />
      </OpsPanel>

      <div className="ops-table-shell">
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
            {pg.paginated.map((s) => (
              <tr key={s.id} className="hover:bg-surface-2">
                <td className="px-3 py-2 font-mono text-ink">{s.id}</td>
                <td className="px-3 py-2 font-mono text-neon">{s.tenantId}</td>
                <td className="px-3 py-2"><PlanBadge plan={s.plan} /></td>
                <td className="px-3 py-2 font-mono"><StatusBadge status={s.status} /></td>
                <td className="px-3 py-2 font-mono text-ink-muted">{s.cycle}</td>
                <td className="px-3 py-2 font-mono text-ink-muted">{s.channel}</td>
                <td className="px-3 py-2 font-mono text-ink">${s.mrrUsd}</td>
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

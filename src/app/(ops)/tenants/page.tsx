"use client";

import Link from "next/link";
import { useQueryState } from "nuqs";
import { useQuery } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps } from "@/components/ops/OpsProvider";
import { PlanBadge, StatusBadge, StatCard, LoadingState, ErrorState } from "@/components/ops/Badges";
import { OpsPageHeader, OpsPanel } from "@/components/ops/PageHeader";
import { OpsBarChart, CHART_COLORS } from "@/components/charts/OpsCharts";
import { TablePagination, useTablePagination } from "@/components/tables/TablePagination";
import type { Tenant } from "@/lib/contracts/schemas";

export default function TenantsPage() {
  const { ctx } = useOps();
  const [qParam, setQParam] = useQueryState("q", { defaultValue: "" });
  const [planParam, setPlanParam] = useQueryState("plan", { defaultValue: "" });

  const q = useQuery({
    queryKey: ["tenants", qParam, planParam, ctx.mockForce],
    queryFn: () =>
      opsFetch<{ items: Tenant[] }>(
        `/tenants?q=${encodeURIComponent(qParam)}&plan=${encodeURIComponent(planParam)}`,
        ctx
      ),
  });
  const items = q.data?.items ?? [];
  const pg = useTablePagination(items, 10);

  const proTeamCount = items.filter((t) => t.plan === "autonomous_pro" || t.plan === "team_workspace").length;
  const totalDevices = items.reduce((s, t) => s + t.deviceCount, 0);
  const flaggedCount = items.filter((t) => t.fairUseFlag || t.taintedFlag).length;

  const planDist = [
    { name: "Free", value: items.filter((t) => t.plan === "free_explorer").length, color: CHART_COLORS.cyan },
    { name: "Mesh $19", value: items.filter((t) => t.plan === "personal_mesh").length, color: CHART_COLORS.violet },
    { name: "Pro $49", value: items.filter((t) => t.plan === "autonomous_pro").length, color: CHART_COLORS.neon },
    { name: "Team $99", value: items.filter((t) => t.plan === "team_workspace").length, color: CHART_COLORS.amber },
  ];

  return (
    <div className="space-y-5">
      <OpsPageHeader
        eyebrow="CUSTOMERS // DIRECTORY"
        title="Tenants Directory"
        description="PII masked by default. Search by tenant ID, masked/hashed email, or scenario ID."
      />

      {!q.isLoading && !q.isError && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Tenants Matched" value={items.length} badge="DIRECTORY" sub="Active filter scope" accent="neon" />
            <StatCard label="Pro & Team Plans" value={proTeamCount} badge="PAID" sub="Autonomous / Team tier" accent="violet" />
            <StatCard label="Paired Devices" value={totalDevices} badge="FLEET" sub="Active hardware seats" accent="cyan" />
            <StatCard label="Fair-Use / Tainted" value={flaggedCount} badge="WATCH" sub="Policy flags active" accent={flaggedCount > 0 ? "amber" : "neon"} />
          </div>

          <OpsPanel title="Tenants by Capability Plan" accent="neon">
            <OpsBarChart data={planDist} height={160} />
          </OpsPanel>
        </>
      )}

      <div className="ops-panel flex flex-wrap gap-2 p-3">
        <input
          value={qParam}
          onChange={(e) => setQParam(e.target.value)}
          placeholder="Search tenant id or email…"
          className="ops-input w-64"
        />
        <select
          value={planParam}
          onChange={(e) => setPlanParam(e.target.value)}
          className="ops-select"
        >
          <option value="">All Plans</option>
          <option value="free_explorer">Free Explorer</option>
          <option value="personal_mesh">Personal Mesh</option>
          <option value="autonomous_pro">Autonomous Pro</option>
          <option value="team_workspace">Team / Workspace</option>
        </select>
      </div>

      {q.isLoading ? (
        <LoadingState rows={8} />
      ) : q.isError ? (
        <ErrorState detail={(q.error as Error).message} onRetry={() => q.refetch()} />
      ) : (
        <div className="ops-table-shell">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
              <tr className="border-b border-border">
                <th className="px-3 py-2.5">Tenant ID</th>
                <th className="px-3 py-2.5">Masked Email</th>
                <th className="px-3 py-2.5">Initials</th>
                <th className="px-3 py-2.5">Plan</th>
                <th className="px-3 py-2.5">Devices</th>
                <th className="px-3 py-2.5">Region</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {pg.paginated.map((t) => (
                <tr key={t.id} className="hover:bg-surface-2">
                  <td className="px-3 py-2 font-mono font-semibold">
                    <Link href={`/tenants/${t.id}`} className="text-neon hover:underline">
                      {t.id}
                    </Link>
                  </td>
                  <td className="px-3 py-2 font-mono text-ink-muted">{t.maskedEmail}</td>
                  <td className="px-3 py-2 font-mono text-white">{t.initials}</td>
                  <td className="px-3 py-2"><PlanBadge plan={t.plan} /></td>
                  <td className="px-3 py-2 font-mono text-ink-muted">{t.deviceCount}/{t.deviceLimit}</td>
                  <td className="px-3 py-2 font-mono text-ink-muted">{t.region}</td>
                  <td className="px-3 py-2 font-mono text-white"><StatusBadge status={t.status} /></td>
                  <td className="px-3 py-2 font-mono text-[10px]">
                    {t.fairUseFlag && <span className="mr-1 rounded bg-sem-warn/20 px-1.5 py-0.5 text-sem-warn">FAIR-USE</span>}
                    {t.taintedFlag && <span className="rounded bg-sem-danger/20 px-1.5 py-0.5 text-sem-danger">TAINTED</span>}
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

"use client";

import Link from "next/link";
import { useQueryState } from "nuqs";
import { useQuery } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps } from "@/components/ops/OpsProvider";
import { PlanBadge, LoadingState, ErrorState } from "@/components/ops/Badges";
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-xl font-bold text-ink">Tenants Directory</h1>
        <p className="text-xs text-ink-muted">
          PII masked by default. Search by tenant ID, masked/hashed email, or scenario ID.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          value={qParam}
          onChange={(e) => setQParam(e.target.value)}
          placeholder="Search tenant id or email…"
          className="h-8 w-64 rounded-ops border border-border-strong bg-surface-2 px-3 text-xs text-ink"
        />
        <select
          value={planParam}
          onChange={(e) => setPlanParam(e.target.value)}
          className="h-8 rounded-ops border border-border-strong bg-surface-2 px-2 font-mono text-xs text-ink"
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
        <div className="overflow-x-auto rounded-panel border border-border bg-surface-1">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
              <tr className="border-b border-border">
                <th className="px-3 py-2">Tenant ID</th>
                <th className="px-3 py-2">Masked Email</th>
                <th className="px-3 py-2">Initials</th>
                <th className="px-3 py-2">Plan</th>
                <th className="px-3 py-2">Devices</th>
                <th className="px-3 py-2">Region</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(q.data?.items ?? []).map((t) => (
                <tr key={t.id} className="hover:bg-surface-2">
                  <td className="px-3 py-2 font-mono font-semibold">
                    <Link href={`/tenants/${t.id}`} className="text-neon hover:underline">
                      {t.id}
                    </Link>
                  </td>
                  <td className="px-3 py-2 font-mono text-ink-muted">{t.maskedEmail}</td>
                  <td className="px-3 py-2 font-mono text-ink">{t.initials}</td>
                  <td className="px-3 py-2"><PlanBadge plan={t.plan} /></td>
                  <td className="px-3 py-2 font-mono text-ink-muted">{t.deviceCount}/{t.deviceLimit}</td>
                  <td className="px-3 py-2 font-mono text-ink-muted">{t.region}</td>
                  <td className="px-3 py-2 font-mono text-ink">{t.status}</td>
                  <td className="px-3 py-2 font-mono text-[10px]">
                    {t.fairUseFlag && <span className="mr-1 rounded bg-sem-warn/20 px-1.5 py-0.5 text-sem-warn">FAIR-USE</span>}
                    {t.taintedFlag && <span className="rounded bg-sem-danger/20 px-1.5 py-0.5 text-sem-danger">TAINTED</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { LoadingState, ErrorState, StatCard, StatusBadge } from "@/components/ops/Badges";
import { OpsPageHeader, OpsPanel } from "@/components/ops/PageHeader";
import { OpsBarChart, CHART_COLORS } from "@/components/charts/OpsCharts";
import { TablePagination, useTablePagination } from "@/components/tables/TablePagination";
import type { BreakGlassRequest, OpsAuditEntry } from "@/lib/contracts/schemas";
import { toast } from "sonner";

export default function SecurityPage() {
  const { ctx } = useOps();
  const canApproveBg = useCan("break_glass.approve");
  const qc = useQueryClient();
  const [tab, setTab] = useState<"audit" | "break_glass" | "compliance">("audit");

  const auditQ = useQuery({
    queryKey: ["ops-audit", ctx.mockForce],
    queryFn: () => opsFetch<{ items: OpsAuditEntry[] }>("/staff/audit", ctx),
  });
  const auditPg = useTablePagination(auditQ.data?.items ?? [], 10);

  const bgQ = useQuery({
    queryKey: ["break-glass-queue", ctx.mockForce],
    queryFn: () => opsFetch<{ items: BreakGlassRequest[] }>("/staff/break-glass", ctx),
  });

  const approveMut = useMutation({
    mutationFn: (id: string) =>
      opsFetch(`/staff/break-glass/${id}/approve`, ctx, { method: "POST" }),
    onSuccess: () => {
      toast.success("Break-glass approved (dual-control audited)");
      qc.invalidateQueries({ queryKey: ["break-glass-queue"] });
      qc.invalidateQueries({ queryKey: ["ops-audit"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const auditItems = auditQ.data?.items ?? [];
  const bgItems = bgQ.data?.items ?? [];
  const allowedCount = auditItems.filter((e) => e.result.toLowerCase().includes("allow") || e.result.toLowerCase().includes("ok")).length;

  const roleDist = Object.entries(
    auditItems.reduce<Record<string, number>>((acc, e) => {
      acc[e.role] = (acc[e.role] ?? 0) + 1;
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
        eyebrow="GOVERNANCE // AUDIT & RBAC"
        title="Security & Compliance"
        description="Append-only Ops Audit Log, dual-control Break-Glass queue, and COMPLIANCE §6 launch checklist."
        actions={
          <span className="rounded-full border border-neon/45 bg-neon/10 px-3 py-1 font-mono text-xs font-medium text-neon">
            append-only ✓
          </span>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Audit Log Entries" value={auditItems.length} badge="IMMUTABLE" sub="Append-only ledger" accent="neon" />
        <StatCard label="Allowed Actions" value={allowedCount} badge="RBAC OK" sub="Policy verified" accent="cyan" />
        <StatCard label="Break-Glass Requests" value={bgItems.length} badge="2-PERSON" sub="Dual-control queue" accent="amber" />
        <StatCard label="Active Staff Roles" value={roleDist.length} badge="LEAST PRIV" sub="Scoped permissions" accent="violet" />
      </div>

      {roleDist.length > 0 && (
        <OpsPanel title="Audit Activity by Staff Role" accent="violet">
          <OpsBarChart data={roleDist} height={155} />
        </OpsPanel>
      )}

      <div className="flex gap-2 border-b border-border pb-2 font-mono text-xs">
        <button
          type="button"
          onClick={() => setTab("audit")}
          className={`rounded-ops px-3 py-1.5 ${tab === "audit" ? "bg-neon font-semibold text-black" : "text-ink-muted"}`}
        >
          Ops Audit Log ({auditQ.data?.items.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setTab("break_glass")}
          className={`rounded-ops px-3 py-1.5 ${tab === "break_glass" ? "bg-neon font-semibold text-black" : "text-ink-muted"}`}
        >
          Break-Glass Queue ({bgQ.data?.items.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setTab("compliance")}
          className={`rounded-ops px-3 py-1.5 ${tab === "compliance" ? "bg-neon font-semibold text-black" : "text-ink-muted"}`}
        >
          Compliance Checklist
        </button>
      </div>

      {tab === "audit" &&
        (auditQ.isLoading ? (
          <LoadingState rows={8} />
        ) : auditQ.isError ? (
          <ErrorState detail={(auditQ.error as Error).message} onRetry={() => auditQ.refetch()} />
        ) : (
          <div className="ops-table-shell">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
                <tr className="border-b border-border">
                  <th className="px-3 py-2">Timestamp</th>
                  <th className="px-3 py-2">Actor</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">Action</th>
                  <th className="px-3 py-2">Target</th>
                  <th className="px-3 py-2">Ticket</th>
                  <th className="px-3 py-2">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {auditPg.paginated.map((e) => (
                  <tr key={e.id} className="hover:bg-surface-2">
                    <td className="px-3 py-1.5 font-mono text-[11px] text-ink-muted">{e.ts}</td>
                    <td className="px-3 py-1.5 font-mono text-ink">{e.actor}</td>
                    <td className="px-3 py-1.5 font-mono text-neon">{e.role}</td>
                    <td className="px-3 py-1.5 font-mono text-ink">{e.action}</td>
                    <td className="px-3 py-1.5 font-mono text-ink-muted">{e.target}</td>
                    <td className="px-3 py-1.5 font-mono text-ink-muted">{e.ticket ?? "—"}</td>
                    <td className="px-3 py-1.5 font-mono"><StatusBadge status={e.result} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <TablePagination
              page={auditPg.page}
              totalPages={auditPg.totalPages}
              total={auditPg.total}
              start={auditPg.start}
              end={auditPg.end}
              pageSize={auditPg.pageSize}
              onPageChange={auditPg.setPage}
              onPageSizeChange={auditPg.setPageSize}
            />
          </div>
        ))}

      {tab === "break_glass" && (
        <div className="space-y-3">
          {(bgQ.data?.items ?? []).map((b) => (
            <div
              key={b.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-border bg-surface-1 p-4 text-xs"
            >
              <div className="space-y-1">
                <p className="font-mono font-semibold text-ink">
                  {b.id} · Target: {b.tenantId} · Ticket: {b.ticket}
                </p>
                <p className="text-ink-muted">
                  Requester: {b.requester} · Duration: {b.durationMin}m · Reason: {b.reason}
                </p>
              </div>
              <button
                type="button"
                disabled={!canApproveBg || b.status !== "pending"}
                title={!canApproveBg ? "Requires different ops_admin" : "Approve dual-control break-glass"}
                onClick={() => approveMut.mutate(b.id)}
                className="h-8 rounded-ops bg-sem-warn px-3 font-mono text-xs font-semibold text-black disabled:opacity-40"
              >
                {b.status === "pending" ? "Approve (Dual-Control)" : b.status.toUpperCase()}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "compliance" && (
        <div className="space-y-2 rounded-panel border border-border bg-surface-1 p-4 text-xs text-ink">
          {[
            "Privacy Policy & Terms of Service live on marketing site",
            "In-app permission education & Approve/Cancel Trust Gate verified",
            "GDPR Data Export & Delete Cascade tested end-to-end",
            "Android SYSTEM_ALERT_WINDOW & Accessibility declarations prepared",
            "EdDSA 15-min JWT key rotation runbook verified",
          ].map((c) => (
            <div key={c} className="flex items-center gap-2">
              <span className="text-neon">✓</span>
              <span>{c}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

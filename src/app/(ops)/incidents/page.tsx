"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { SeverityBadge, LoadingState, ErrorState } from "@/components/ops/Badges";
import { OpsPageHeader } from "@/components/ops/PageHeader";
import { TablePagination, useTablePagination } from "@/components/tables/TablePagination";
import type { Incident } from "@/lib/contracts/schemas";
import { toast } from "sonner";

export default function IncidentsPage() {
  const { ctx, ticket } = useOps();
  const canWrite = useCan("incidents.write");
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [severity, setSeverity] = useState<"SEV1" | "SEV2" | "SEV3" | "SEV4">("SEV2");

  const q = useQuery({
    queryKey: ["incidents", ctx.mockForce],
    queryFn: () => opsFetch<{ items: Incident[] }>("/incidents", ctx),
  });
  const pg = useTablePagination(q.data?.items ?? [], 10);

  const openMut = useMutation({
    mutationFn: () =>
      opsFetch<Incident>("/incidents", ctx, {
        method: "POST",
        body: JSON.stringify({ title, severity, scope: "global" }),
      }),
    onSuccess: (inc) => {
      toast.success(`Opened ${inc.id}`);
      setTitle("");
      qc.invalidateQueries({ queryKey: ["incidents"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <OpsPageHeader
        eyebrow="INCIDENTS & SAFETY // ON-CALL"
        title="Incidents & Runbooks"
        description="SEV1–SEV4 fleet incident tracker and interactive OPS_RUNBOOK checklists."
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) openMut.mutate();
        }}
        className="ops-panel flex flex-wrap items-center gap-2 p-3"
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New incident title…"
          className="ops-input min-w-[240px] flex-1"
        />
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value as typeof severity)}
          className="ops-select"
        >
          <option value="SEV1">SEV1 (Immediate page)</option>
          <option value="SEV2">SEV2 (&gt;15m outage)</option>
          <option value="SEV3">SEV3 (Business hrs)</option>
          <option value="SEV4">SEV4 (Cosmetic)</option>
        </select>
        <button
          type="submit"
          disabled={!canWrite || !ticket.trim() || !title.trim()}
          title={!canWrite ? "Requires ops_sre" : !ticket.trim() ? "Set ticket ID in header" : "Open incident"}
          className="ops-btn-primary"
        >
          Open Incident
        </button>
      </form>

      {q.isLoading ? (
        <LoadingState rows={6} />
      ) : q.isError ? (
        <ErrorState detail={(q.error as Error).message} onRetry={() => q.refetch()} />
      ) : (
        <div className="ops-table-shell">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
              <tr className="border-b border-border">
                <th className="px-3 py-2.5">ID</th>
                <th className="px-3 py-2.5">Severity</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Title</th>
                <th className="px-3 py-2.5">Commander</th>
                <th className="px-3 py-2.5">Scope</th>
                <th className="px-3 py-2.5">Ticket</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {pg.paginated.map((inc) => (
                <tr key={inc.id} className="hover:bg-surface-2">
                  <td className="px-3 py-2 font-mono font-semibold">
                    <Link href={`/incidents/${inc.id}`} className="text-neon hover:underline">
                      {inc.id}
                    </Link>
                  </td>
                  <td className="px-3 py-2"><SeverityBadge severity={inc.severity} /></td>
                  <td className="px-3 py-2 font-mono text-white">{inc.status}</td>
                  <td className="px-3 py-2 text-ink">{inc.title}</td>
                  <td className="px-3 py-2 text-ink-muted">{inc.commander}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-ink-muted">{inc.affectedScope}</td>
                  <td className="px-3 py-2 font-mono text-ink-muted">{inc.linkedTicket}</td>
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

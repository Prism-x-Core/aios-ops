"use client";

import { use } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { SeverityBadge, LoadingState, ErrorState } from "@/components/ops/Badges";
import { CustomerCopyComposer } from "@/components/ops/Dialogs";
import type { Incident } from "@/lib/contracts/schemas";
import { toast } from "sonner";

export default function IncidentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { ctx } = useOps();
  const canWrite = useCan("incidents.write");
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ["incident", id, ctx.mockForce],
    queryFn: () => opsFetch<Incident>(`/incidents/${id}`, ctx),
  });

  const patchMut = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      opsFetch<Incident>(`/incidents/${id}`, ctx, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: () => {
      toast.success("Incident updated & audited");
      qc.invalidateQueries({ queryKey: ["incident", id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isLoading) return <LoadingState rows={6} />;
  if (q.isError) return <ErrorState detail={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const inc = q.data!;

  return (
    <div className="space-y-6">
      <Link href="/incidents" className="font-mono text-xs text-neon hover:underline">
        ← Back to Incidents
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-border bg-surface-1 p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <SeverityBadge severity={inc.severity} />
            <span className="font-mono text-sm font-bold text-ink">{inc.id}</span>
            <span className="rounded bg-surface-3 px-2 py-0.5 font-mono text-xs text-sem-warn">
              {inc.status}
            </span>
          </div>
          <h1 className="font-display text-lg font-bold text-ink">{inc.title}</h1>
          <p className="font-mono text-xs text-ink-muted">
            Commander: {inc.commander} · Scope: {inc.affectedScope} · Ticket: {inc.linkedTicket}
          </p>
        </div>

        <select
          disabled={!canWrite}
          value={inc.status}
          onChange={(e) => patchMut.mutate({ status: e.target.value })}
          className="h-8 rounded-ops border border-border-strong bg-surface-2 px-2 font-mono text-xs text-ink disabled:opacity-40"
        >
          <option value="open">open</option>
          <option value="investigating">investigating</option>
          <option value="mitigated">mitigated</option>
          <option value="resolved">resolved</option>
        </select>
      </div>

      {inc.severity === "SEV1" && (
        <div className="rounded-panel border border-sem-danger/60 bg-sem-danger/10 p-4 font-mono text-xs text-sem-danger">
          SEV1 SECURITY ADVISORY COUNTDOWN: 72h regulatory notification window active (SECURITY_PRIVACY §10.2).
        </div>
      )}

      {inc.runbookSteps && (
        <section className="rounded-panel border border-border bg-surface-1 p-4">
          <h2 className="font-display text-sm font-semibold text-ink">
            Interactive Runbook Checklist (Runbook {inc.runbookId})
          </h2>
          <div className="mt-3 space-y-2">
            {inc.runbookSteps.map((st) => (
              <label key={st.id} className="flex items-center gap-2.5 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={st.done}
                  disabled={!canWrite}
                  onChange={(e) => {
                    const next = inc.runbookSteps!.map((x) =>
                      x.id === st.id ? { ...x, done: e.target.checked } : x
                    );
                    patchMut.mutate({ runbookSteps: next });
                  }}
                  className="h-4 w-4 accent-neon"
                />
                <span className={st.done ? "text-ink-muted line-through" : ""}>{st.label}</span>
              </label>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-panel border border-border bg-surface-1 p-4">
        <h2 className="mb-2 font-display text-sm font-semibold text-ink">
          Customer Status Banner Draft (EV-U01 Lint Enforced)
        </h2>
        <CustomerCopyComposer
          disabled={!canWrite}
          initialText="Advanced planning temporarily paused; local controls unaffected."
          onPublish={(txt) => toast.success(`Published status copy: "${txt}"`)}
        />
      </section>
    </div>
  );
}

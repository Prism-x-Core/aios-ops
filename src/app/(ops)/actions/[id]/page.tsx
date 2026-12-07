"use client";

import { use } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { RiskBadge, LoadingState, ErrorState } from "@/components/ops/Badges";
import { TrustGatePath } from "@/components/ops/Dialogs";
import type { ActionRecord } from "@/lib/contracts/schemas";
import { toast } from "sonner";

export default function ActionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { ctx } = useOps();
  const canTrust = useCan("action.block_intent");

  const q = useQuery({
    queryKey: ["action", id],
    queryFn: () => opsFetch<ActionRecord>(`/actions/${id}`, ctx),
  });

  const blockMut = useMutation({
    mutationFn: () =>
      opsFetch(`/actions/${id}/block-intent`, ctx, {
        method: "POST",
        body: JSON.stringify({ reason: "Trust Analyst intent class block" }),
      }),
    onSuccess: () => toast.success("Intent class blocked for tenant (audited)"),
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isLoading) return <LoadingState rows={5} />;
  if (q.isError) return <ErrorState detail={(q.error as Error).message} />;
  const a = q.data!;

  return (
    <div className="space-y-5">
      <Link href="/actions" className="font-mono text-xs text-neon hover:underline">← Back to Actions</Link>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-border bg-surface-1 p-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-mono text-lg font-bold text-ink">{a.id}</h1>
            <RiskBadge risk={a.riskLevel} />
          </div>
          <p className="mt-1 font-mono text-xs text-ink-muted">
            {a.actionType} · {a.execPath} · {a.actuationTier} · {a.latencyMs} ms
          </p>
        </div>
        <button
          type="button"
          disabled={!canTrust}
          title={!canTrust ? "Requires ops_trust" : "Block intent class for tenant"}
          onClick={() => blockMut.mutate()}
          className="h-8 rounded-ops border border-sem-danger/50 bg-sem-danger/10 px-3 font-mono text-xs text-sem-danger disabled:opacity-40"
        >
          Block Intent Class
        </button>
      </div>
      <div className="rounded-panel border border-border bg-surface-1 p-4">
        <h2 className="mb-2 font-display text-sm font-semibold text-ink">Trust Gate Path</h2>
        <TrustGatePath verdict={a.status === "denied" ? "DENY" : "ALLOW"} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-panel border border-border bg-surface-1 p-4 font-mono text-xs">
          <h2 className="mb-2 font-display text-sm font-semibold text-ink">Parameters (Shape Only)</h2>
          <pre className="text-ink-muted">{JSON.stringify(a.paramShape, null, 2)}</pre>
        </div>
        <div className="rounded-panel border border-border bg-surface-1 p-4 font-mono text-xs">
          <h2 className="mb-2 font-display text-sm font-semibold text-ink">Merkle Audit Chain ✓</h2>
          <p className="text-ink-muted">prev_hash: {a.prevHash}</p>
          <p className="mt-1 text-neon">record_hash: {a.recordHash}</p>
        </div>
      </div>
    </div>
  );
}

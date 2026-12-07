"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps } from "@/components/ops/OpsProvider";
import { LoadingState } from "@/components/ops/Badges";
import { OpsPageHeader } from "@/components/ops/PageHeader";
import type { Tenant } from "@/lib/contracts/schemas";

export default function PrivacyPage() {
  const { ctx } = useOps();
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ["privacy-deletes", ctx.mockForce],
    queryFn: () => opsFetch<{ retentionAlertCount: number; deletes: Tenant[] }>("/privacy/deletes", ctx),
  });

  const spikeMut = useMutation({
    mutationFn: () => opsFetch("/__mock/retention-spike", ctx, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["privacy-deletes"] }),
  });

  if (q.isLoading) return <LoadingState rows={5} />;

  const count = q.data?.retentionAlertCount ?? 0;

  return (
    <div className="space-y-6">
      <OpsPageHeader
        eyebrow="GOVERNANCE // ZERO-KNOWLEDGE"
        title="Privacy & Memory Ops"
        description="Right-to-be-Forgotten delete cascade & volatile audio/frame retention probes (must equal 0 durable)."
      />

      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-panel border p-4 ${
          count > 0 ? "border-sem-danger bg-sem-danger/15" : "border-neon/40 bg-neon-deep/30"
        }`}
      >
        <div>
          <p className="font-mono text-xs font-bold text-ink">
            Volatile Audio / Frame Retention Probe: {count} durable records
          </p>
          <p className="text-xs text-ink-muted">
            Reference retention: audio buffers &lt;30s · screen frames &lt;100ms · turns 30d · audit ledger 2y.
          </p>
        </div>
        <button
          type="button"
          onClick={() => spikeMut.mutate()}
          className="h-8 rounded-ops border border-border-strong bg-surface-2 px-3 font-mono text-xs text-ink"
        >
          {count > 0 ? "Clear Simulated Alert" : "Simulate Probe > 0"}
        </button>
      </div>

      <div className="rounded-panel border border-border bg-surface-1 p-4 text-xs">
        <h2 className="mb-2 font-display text-sm font-semibold text-ink">
          Pending GDPR Delete Cascades ({q.data?.deletes.length ?? 0})
        </h2>
        {(q.data?.deletes ?? []).map((t) => (
          <div key={t.id} className="flex justify-between border-t border-border py-2 font-mono">
            <span className="text-neon">{t.id}</span>
            <span className="text-ink-muted">relational → pgvector HNSW → graph pruning → edge-vault zeroize</span>
          </div>
        ))}
      </div>
    </div>
  );
}

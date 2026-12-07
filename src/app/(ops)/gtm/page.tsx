"use client";

import { useQuery } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { CustomerCopyComposer } from "@/components/ops/Dialogs";
import { LoadingState } from "@/components/ops/Badges";
import { toast } from "sonner";

export default function GtmPage() {
  const { ctx } = useOps();
  const canEdit = useCan("banners.write");

  const q = useQuery({
    queryKey: ["gtm", ctx.mockForce],
    queryFn: () =>
      opsFetch<{
        invites: Array<{ code: string; plan: string; used: number; maxUses: number }>;
        statusPage: { overall: string; message: string };
      }>("/gtm", ctx),
  });

  if (q.isLoading) return <LoadingState rows={4} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl font-bold text-ink">GTM &amp; Status Tools</h1>
        <p className="text-xs text-ink-muted">
          In-Island upsell copy experiments, beta invite codes, and status-page publisher (EV-U01 lint enforced).
        </p>
      </div>

      <div className="rounded-panel border border-border bg-surface-1 p-4">
        <h2 className="mb-2 font-display text-sm font-semibold text-ink">
          In-Island Upsell Copy Experiment (Token-Language Lint Active)
        </h2>
        <CustomerCopyComposer
          disabled={!canEdit}
          initialText="3-Device Mesh Available on Autonomous Pro"
          onPublish={() => toast.success("Upsell copy saved (EV-U01 pass)")}
        />
      </div>

      <div className="rounded-panel border border-border bg-surface-1 p-4 text-xs">
        <h2 className="mb-2 font-display text-sm font-semibold text-ink">Closed-Beta Invite Codes</h2>
        {(q.data?.invites ?? []).map((inv) => (
          <div key={inv.code} className="flex justify-between border-t border-border py-2 font-mono">
            <span className="text-neon">{inv.code}</span>
            <span className="text-ink-muted">{inv.plan} · {inv.used}/{inv.maxUses} used</span>
          </div>
        ))}
      </div>
    </div>
  );
}

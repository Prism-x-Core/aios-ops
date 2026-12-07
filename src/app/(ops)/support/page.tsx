"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { TrustGatePath, CustomerCopyComposer } from "@/components/ops/Dialogs";
import { OpsPageHeader, OpsPanel } from "@/components/ops/PageHeader";
import type { Tenant } from "@/lib/contracts/schemas";
import { toast } from "sonner";

export default function SupportPage() {
  const { ctx, setTicket } = useOps();
  const canBanner = useCan("banners.write");
  const [extId, setExtId] = useState("ZD-88104");
  const [replayId, setReplayId] = useState("dispatch_001");

  const ticketQ = useQuery({
    queryKey: ["support-ticket", extId],
    queryFn: () => opsFetch<{ ticketId: string; tenant: Tenant }>(`/support/tickets/${extId}`, ctx),
  });

  const bannerMut = useMutation({
    mutationFn: (text: string) =>
      opsFetch("/banners", ctx, {
        method: "POST",
        body: JSON.stringify({ audience: "all", severity: "info", text }),
      }),
    onSuccess: () => toast.success("Customer outage banner published (EV-U01 passed)"),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <OpsPageHeader
        eyebrow="CUSTOMERS // TRIAGE & SHADOW"
        title="Support Workspace"
        description="Ticket deep-link, read-only Reproduce Dispatch, and EV-U01 linted outage banner composer."
      />

      <OpsPanel title="Ticket Deep-Link" accent="neon">
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            value={extId}
            onChange={(e) => setExtId(e.target.value)}
            className="h-8 rounded-ops border border-border-strong bg-surface-2 px-3 font-mono text-xs text-ink"
          />
          <button
            type="button"
            onClick={() => setTicket(extId)}
            className="h-8 rounded-ops bg-neon px-3 text-xs font-semibold text-black"
          >
            Set Working Ticket
          </button>
        </div>
        {ticketQ.data && (
          <p className="mt-3 font-mono text-xs text-ink-muted">
            Mapped Tenant: <span className="text-neon">{ticketQ.data.tenant.id}</span> ·{" "}
            {ticketQ.data.tenant.maskedEmail} · Plan: {ticketQ.data.tenant.plan}
          </p>
        )}
      </OpsPanel>

      <OpsPanel
        title="Reproduce Dispatch (Read-Only Replay on Recorded Metadata)"
        accent="info"
        action={
          <input
            value={replayId}
            onChange={(e) => setReplayId(e.target.value)}
            className="ops-input h-7 w-40 font-mono"
          />
        }
      >
        <TrustGatePath verdict="CONFIRM" />
        <p className="mt-3 font-mono text-xs text-ink-muted">
          Diff ({replayId}): requires_disambiguation=true · intent_class=comms.send · risk_level=2 · nothing executed.
        </p>
      </OpsPanel>

      <OpsPanel title="Outage Banner Composer (Customer-Copy Lint)" accent="warn">
        <CustomerCopyComposer
          disabled={!canBanner}
          initialText="Messaging automation temporarily paused"
          onPublish={(txt) => bannerMut.mutate(txt)}
        />
      </OpsPanel>
    </div>
  );
}

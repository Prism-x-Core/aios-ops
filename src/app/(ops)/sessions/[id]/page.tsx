"use client";

import { use } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps } from "@/components/ops/OpsProvider";
import { RiskBadge, LoadingState, ErrorState } from "@/components/ops/Badges";
import type { SessionRecord } from "@/lib/contracts/schemas";

export default function SessionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { ctx } = useOps();
  const q = useQuery({
    queryKey: ["session", id],
    queryFn: () =>
      opsFetch<{ session: SessionRecord; events: Array<{ ts: string; type: string; sizeBytes: number; payload: string }> }>(
        `/sessions/${id}`,
        ctx
      ),
  });

  if (q.isLoading) return <LoadingState rows={5} />;
  if (q.isError) return <ErrorState detail={(q.error as Error).message} />;
  const { session, events } = q.data!;

  return (
    <div className="space-y-5">
      <Link href="/sessions" className="font-mono text-xs text-neon hover:underline">← Back to Sessions</Link>
      <div className="rounded-panel border border-sem-info/40 bg-sem-info/10 px-4 py-2 font-mono text-xs text-sem-info">
        No raw audio, transcripts or frames are stored or shown.
      </div>
      <div className="rounded-panel border border-border bg-surface-1 p-5">
        <div className="flex items-center gap-3">
          <h1 className="font-mono text-lg font-bold text-ink">{session.id}</h1>
          <RiskBadge risk={session.maxRiskLevel} />
          <span className="font-mono text-xs text-ink-muted">Trace: {session.traceId}</span>
        </div>
        <p className="mt-2 font-mono text-xs text-ink-muted">
          Tenant: {session.tenantId} · Platform: {session.platform} · Turns: {session.turns} · Widgets: {session.widgetTypes.join(", ")}
        </p>
      </div>
      <div className="rounded-panel border border-border bg-surface-1 p-4">
        <h2 className="mb-3 font-display text-sm font-semibold text-ink">SSE Event Log (Payload Redacted)</h2>
        <div className="space-y-2 font-mono text-xs">
          {events.map((ev, i) => (
            <div key={i} className="flex justify-between rounded bg-surface-2 px-3 py-2">
              <span className="text-neon">{ev.type}</span>
              <span className="text-ink-muted">{ev.sizeBytes} B · {ev.payload}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

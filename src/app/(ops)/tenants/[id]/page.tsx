"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { PlanBadge, WatermarkedPII, LoadingState, ErrorState } from "@/components/ops/Badges";
import { ConfirmActionModal } from "@/components/ops/Dialogs";
import { ZERO_KNOWLEDGE_EXCLUDED } from "@/lib/redaction/redact";
import type { Device, Tenant } from "@/lib/contracts/schemas";
import { toast } from "sonner";

export default function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { ctx, persona, ticket } = useOps();
  const canSuspend = useCan("tenant.suspend");
  const canBan = useCan("tenant.ban");
  const canGdpr = useCan("tenant.gdpr_delete");
  const canBreakGlass = useCan("break_glass.request");
  const qc = useQueryClient();

  const [tab, setTab] = useState<"overview" | "devices" | "support_shadow">("overview");
  const [confirmOp, setConfirmOp] = useState<"suspend" | "unsuspend" | "ban" | "gdpr-delete" | "break-glass" | null>(null);

  const q = useQuery({
    queryKey: ["tenant", id, ctx.mockForce],
    queryFn: () => opsFetch<{ tenant: Tenant; devices: Device[] }>(`/tenants/${id}`, ctx),
  });

  const actionMut = useMutation({
    mutationFn: (vars: { op: string; reason: string }) =>
      opsFetch(`/tenants/${id}/${vars.op}`, ctx, {
        method: "POST",
        body: JSON.stringify({ reason: vars.reason, durationMin: 30 }),
      }),
    onSuccess: (_, vars) => {
      toast.success(`Executed tenant.${vars.op} (audited)`);
      qc.invalidateQueries({ queryKey: ["tenant", id] });
      setConfirmOp(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isLoading) return <LoadingState rows={6} />;
  if (q.isError) return <ErrorState detail={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const { tenant, devices } = q.data!;

  return (
    <div className="space-y-6">
      <Link href="/tenants" className="font-mono text-xs text-neon hover:underline">
        ← Back to Tenants
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 rounded-panel border border-border bg-surface-1 p-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <h1 className="font-mono text-lg font-bold text-ink">{tenant.id}</h1>
            <PlanBadge plan={tenant.plan} />
            <span className="rounded bg-surface-3 px-2 py-0.5 font-mono text-xs text-ink">
              {tenant.status}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <WatermarkedPII
              revealed={tenant.breakGlassActive}
              maskedValue={tenant.maskedEmail}
              rawValue={tenant.rawEmail}
              staffEmail={persona.email}
              ticket={ticket || "INC-0000"}
            />
            <WatermarkedPII
              revealed={tenant.breakGlassActive}
              maskedValue={tenant.initials}
              rawValue={tenant.rawDisplayName}
              staffEmail={persona.email}
              ticket={ticket || "INC-0000"}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!canBreakGlass}
            title={!canBreakGlass ? "Requires ops_support or ops_trust" : "Request break-glass PII reveal"}
            onClick={() => setConfirmOp("break-glass")}
            className="h-8 rounded-ops border border-sem-warn/50 bg-sem-warn/10 px-2.5 font-mono text-xs text-sem-warn disabled:opacity-40"
          >
            Request Break-Glass
          </button>
          <button
            type="button"
            disabled={!canSuspend}
            onClick={() => setConfirmOp(tenant.status === "suspended" ? "unsuspend" : "suspend")}
            className="h-8 rounded-ops border border-border-strong bg-surface-2 px-2.5 font-mono text-xs text-ink disabled:opacity-40"
          >
            {tenant.status === "suspended" ? "Unsuspend" : "Soft Suspend"}
          </button>
          <button
            type="button"
            disabled={!canBan}
            onClick={() => setConfirmOp("ban")}
            className="h-8 rounded-ops border border-sem-danger/50 bg-sem-danger/10 px-2.5 font-mono text-xs text-sem-danger disabled:opacity-40"
          >
            Hard Ban
          </button>
          <button
            type="button"
            disabled={!canGdpr}
            onClick={() => setConfirmOp("gdpr-delete")}
            className="h-8 rounded-ops bg-sem-danger px-2.5 font-mono text-xs font-semibold text-white disabled:opacity-40"
          >
            GDPR Delete
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border pb-2 font-mono text-xs">
        {(["overview", "devices", "support_shadow"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-ops px-3 py-1.5 ${
              tab === t ? "bg-neon font-semibold text-black" : "text-ink-muted hover:text-ink"
            }`}
          >
            {t === "support_shadow" ? "Support Session (Read-Only)" : t.toUpperCase()}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-panel border border-border bg-surface-1 p-4">
            <h2 className="font-display text-sm font-semibold text-ink">
              Redacted Memory Vault Counts (Never Content)
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs">
              {Object.entries(tenant.memoryCounts).map(([k, v]) => (
                <div key={k} className="flex justify-between rounded-ops border border-border bg-surface-2 px-3 py-1.5">
                  <span className="text-ink-muted">{k}</span>
                  <span className="text-neon">{v}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {tenant.peopleLabels.map((p) => (
                <span key={p.id} className="rounded bg-surface-3 px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                  {p.id} · {p.type} · {p.label}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-panel border border-border bg-surface-1 p-4">
            <h2 className="font-display text-sm font-semibold text-ink">
              Why Can&apos;t I See Local Content?
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              AIOS is local-first &amp; zero-knowledge. Even under dual-control break-glass, Ops never accesses:
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-ink-muted">
              {ZERO_KNOWLEDGE_EXCLUDED.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === "devices" && (
        <div className="overflow-x-auto rounded-panel border border-border bg-surface-1">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
              <tr className="border-b border-border">
                <th className="px-3 py-2">Device ID</th>
                <th className="px-3 py-2">Label (Platform · Model)</th>
                <th className="px-3 py-2">Pairing</th>
                <th className="px-3 py-2">Online</th>
                <th className="px-3 py-2">Pubkey</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {devices.map((d) => (
                <tr key={d.id} className="hover:bg-surface-2">
                  <td className="px-3 py-2 font-mono text-ink">{d.id}</td>
                  <td className="px-3 py-2 font-mono text-ink-muted">{d.platform} · {d.model}</td>
                  <td className="px-3 py-2 font-mono text-ink">{d.pairingStatus}</td>
                  <td className="px-3 py-2 font-mono">{d.isOnline ? "ONLINE" : "OFFLINE"}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-ink-faint">{d.pubkeyFingerprint}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "support_shadow" && (
        <div className="rounded-panel border border-sem-info/50 bg-surface-1 p-4">
          <p className="mb-3 rounded-ops bg-sem-info/15 px-3 py-1.5 font-mono text-xs text-sem-info">
            View-only · redacted · impersonation disabled (Surface 2 shadow)
          </p>
          <p className="text-xs text-ink-muted">
            Plan: <strong className="text-ink">{tenant.plan}</strong> · Learning Paused:{" "}
            <strong className="text-ink">{String(tenant.learningPaused)}</strong> · Paired Devices:{" "}
            <strong className="text-ink">{tenant.deviceCount}/{tenant.deviceLimit}</strong>
          </p>
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(confirmOp)}
        title={`Tenant Action: ${confirmOp ?? ""}`}
        description={`Target: ${tenant.id}. Customer audit log is notified when break-glass is approved.`}
        requireTypeConfirm={confirmOp === "ban" ? "HARD_BAN" : confirmOp === "gdpr-delete" ? "GDPR_DELETE" : undefined}
        requireStepUp={confirmOp === "gdpr-delete"}
        ticket={ticket}
        onClose={() => setConfirmOp(null)}
        onConfirm={(reason) => {
          if (!confirmOp) return;
          actionMut.mutate({ op: confirmOp, reason });
        }}
      />
    </div>
  );
}

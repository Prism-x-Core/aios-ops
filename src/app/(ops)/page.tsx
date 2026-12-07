"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, CartesianGrid } from "recharts";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { KpiTile, ProvenanceBadge, SeverityBadge, LoadingState, ErrorState } from "@/components/ops/Badges";
import { ConfirmActionModal } from "@/components/ops/Dialogs";
import type { Incident, KillSwitch, ProvenanceValue } from "@/lib/contracts/schemas";
import { toast } from "sonner";

interface SloResponse {
  window: string;
  apiP95Ms: ProvenanceValue;
  sseSuccessPct: ProvenanceValue;
  evD01Pct: ProvenanceValue;
  evN01Pct: ProvenanceValue;
  wrongContactCount: ProvenanceValue;
  voiceTtfbMs: ProvenanceValue;
  edgeOffloadPct: ProvenanceValue;
}

export default function CommandCenterPage() {
  const { ctx, ticket, pollingPaused } = useOps();
  const canKill = useCan("kill_switch.write");
  const qc = useQueryClient();
  const [windowVal, setWindowVal] = useState<"1h" | "24h" | "7d">("24h");
  const [heatMetric, setHeatMetric] = useState<"requests" | "errors">("requests");
  const [pendingKill, setPendingKill] = useState<KillSwitch | null>(null);

  const refetchInterval = pollingPaused ? false : 15_000;

  const sloQ = useQuery({
    queryKey: ["slo", windowVal, ctx.mockForce],
    queryFn: () => opsFetch<SloResponse>(`/slo?window=${windowVal}`, ctx),
    refetchInterval,
  });

  const ksQ = useQuery({
    queryKey: ["kill-switches", ctx.mockForce],
    queryFn: () => opsFetch<{ items: KillSwitch[] }>("/kill-switches", ctx),
    refetchInterval,
  });

  const incQ = useQuery({
    queryKey: ["incidents", ctx.mockForce],
    queryFn: () => opsFetch<{ items: Incident[] }>("/incidents", ctx),
    refetchInterval,
  });

  const heatQ = useQuery({
    queryKey: ["heatmap", ctx.mockForce],
    queryFn: () =>
      opsFetch<{ cells: Array<{ platform: string; slot: string; requests: number; errors: number }> }>(
        "/traffic/heatmap",
        ctx
      ),
  });

  const costQ = useQuery({
    queryKey: ["cost-summary", ctx.mockForce],
    queryFn: () =>
      opsFetch<{
        grossMarginPct: ProvenanceValue;
        series: Array<{ day: string; tier2Usd: number; tier3Usd: number; revenueUsd: number }>;
      }>("/cost/summary", ctx),
  });

  const toggleKill = useMutation({
    mutationFn: (vars: { key: string; enabled: boolean; reason: string }) =>
      opsFetch<KillSwitch>(`/kill-switches/${vars.key}`, ctx, {
        method: "PUT",
        body: JSON.stringify({ enabled: vars.enabled, reason: vars.reason, ttl_seconds: 3600 }),
      }),
    onSuccess: (updated) => {
      toast.success(`Kill switch ${updated.key} -> ${updated.enabled ? "ON" : "OFF"} (audited)`);
      qc.invalidateQueries({ queryKey: ["kill-switches"] });
      setPendingKill(null);
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-ink">Command Center</h1>
          <p className="text-xs text-ink-muted">
            Fleet SLOs, active SEV incidents, live kill switches, platform traffic, and internal burn.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-ops border border-border-strong bg-surface-1 p-1 font-mono text-xs">
          {(["1h", "24h", "7d"] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWindowVal(w)}
              className={`rounded-ops px-2.5 py-1 ${
                windowVal === w ? "bg-neon font-semibold text-black" : "text-ink-muted hover:text-ink"
              }`}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      {/* Global SLO Strip */}
      {sloQ.isLoading ? (
        <LoadingState rows={2} />
      ) : sloQ.isError ? (
        <ErrorState detail={(sloQ.error as Error).message} onRetry={() => sloQ.refetch()} />
      ) : sloQ.data ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <KpiTile label="API p95" metric={sloQ.data.apiP95Ms} />
          <KpiTile label="SSE Connect" metric={sloQ.data.sseSuccessPct} />
          <KpiTile label="EV-D01 Dispatch" metric={sloQ.data.evD01Pct} />
          <KpiTile label="EV-N01 Never-Guess" metric={sloQ.data.evN01Pct} />
          <KpiTile
            label="Wrong-Contact Send"
            metric={sloQ.data.wrongContactCount}
            alert={sloQ.data.wrongContactCount.value > 0}
          />
          <KpiTile label="Voice P95 TTFB" metric={sloQ.data.voiceTtfbMs} />
          <KpiTile label="Edge Offload Mix" metric={sloQ.data.edgeOffloadPct} />
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Live Kill-Switch Panel */}
        <section className="rounded-panel border border-border bg-surface-1 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-ink">Live Kill Switches</h2>
            <Link href="/kill-switches" className="font-mono text-xs text-neon hover:underline">
              Full console →
            </Link>
          </div>
          {ksQ.isLoading ? (
            <LoadingState rows={4} />
          ) : (
            <div className="space-y-2">
              {(ksQ.data?.items ?? []).slice(0, 6).map((ks) => (
                <div
                  key={ks.key}
                  className={`flex items-center justify-between gap-3 rounded-ops border px-3 py-2 ${
                    ks.enabled
                      ? "border-sem-danger/60 bg-sem-danger/10"
                      : "border-border bg-surface-2"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-ink">{ks.key}</span>
                      <span className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                        {ks.scope}
                      </span>
                    </div>
                    <p className="truncate text-[11px] text-ink-muted">{ks.effect}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!canKill}
                    title={!canKill ? "Requires ops_sre" : `Toggle ${ks.key}`}
                    onClick={() => setPendingKill(ks)}
                    className={`shrink-0 rounded-ops border px-2.5 py-1 font-mono text-xs font-semibold disabled:opacity-40 ${
                      ks.enabled
                        ? "border-sem-danger bg-sem-danger text-white"
                        : "border-border-strong bg-surface-3 text-ink-muted hover:border-neon hover:text-neon"
                    }`}
                  >
                    {ks.enabled ? "ON" : "OFF"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Active Incidents & On-Call Pager */}
        <section className="rounded-panel border border-border bg-surface-1 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-ink">Active Incidents &amp; Pager</h2>
            <span className="font-mono text-[11px] text-neon">
              On-call: Marcus Vance (ACK ✓)
            </span>
          </div>
          {incQ.isLoading ? (
            <LoadingState rows={4} />
          ) : (
            <div className="space-y-2">
              {(incQ.data?.items ?? [])
                .filter((i) => i.status !== "resolved")
                .slice(0, 5)
                .map((inc) => (
                  <Link
                    key={inc.id}
                    href={`/incidents/${inc.id}`}
                    className="flex items-center justify-between gap-3 rounded-ops border border-border bg-surface-2 px-3 py-2 hover:border-neon/50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <SeverityBadge severity={inc.severity} />
                        <span className="font-mono text-xs font-semibold text-ink">{inc.id}</span>
                      </div>
                      <p className="mt-1 truncate text-xs text-ink-muted">{inc.title}</p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-sem-warn">{inc.status}</span>
                  </Link>
                ))}
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Traffic Heatmap */}
        <section className="rounded-panel border border-border bg-surface-1 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm font-semibold text-ink">Platform Traffic Heatmap</h2>
              <ProvenanceBadge provenance="mock" />
            </div>
            <div className="flex gap-1 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => setHeatMetric("requests")}
                className={`rounded px-2 py-0.5 ${heatMetric === "requests" ? "bg-neon text-black" : "bg-surface-2 text-ink-muted"}`}
              >
                requests
              </button>
              <button
                type="button"
                onClick={() => setHeatMetric("errors")}
                className={`rounded px-2 py-0.5 ${heatMetric === "errors" ? "bg-sem-danger text-white" : "bg-surface-2 text-ink-muted"}`}
              >
                errors
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 font-mono text-[11px]">
            <div />
            {["00h", "04h", "08h", "12h", "16h", "20h"].map((s) => (
              <div key={s} className="text-center text-ink-faint">{s}</div>
            ))}
            {["windows", "android", "ios", "macos", "web"].map((plat) => (
              <div key={plat} className="contents">
                <div className="flex items-center text-ink-muted">{plat}</div>
                {["00h", "04h", "08h", "12h", "16h", "20h"].map((slot) => {
                  const cell = heatQ.data?.cells.find((c) => c.platform === plat && c.slot === slot);
                  const val = heatMetric === "requests" ? (cell?.requests ?? 0) : (cell?.errors ?? 0);
                  return (
                    <div
                      key={`${plat}-${slot}`}
                      title={`${plat} ${slot}: ${val}`}
                      className={`flex h-7 items-center justify-center rounded-[4px] border border-border tabular-nums ${
                        heatMetric === "errors"
                          ? val > 3
                            ? "bg-sem-danger/30 text-sem-danger"
                            : "bg-surface-2 text-ink-muted"
                          : val > 1400
                            ? "bg-neon/25 text-neon"
                            : val > 800
                              ? "bg-neon/10 text-ink"
                              : "bg-surface-2 text-ink-muted"
                      }`}
                    >
                      {val}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        {/* Cost Burn vs Revenue */}
        <section className="rounded-panel border border-border bg-surface-1 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm font-semibold text-ink">Internal Cost Burn vs Revenue</h2>
              <ProvenanceBadge provenance="mock" />
            </div>
            <span className="font-mono text-[11px] text-sem-info">Margin Target ≥ 70%</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={costQ.data?.series ?? []}>
                <CartesianGrid stroke="#1E2A22" strokeDasharray="3 3" />
                <XAxis dataKey="day" stroke="#9FB0A5" fontSize={11} />
                <YAxis stroke="#9FB0A5" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: "#0A0F0C", borderColor: "#2B3B31", fontSize: 12 }} />
                <ReferenceLine y={2500} stroke="#38BDF8" strokeDasharray="4 4" />
                <Bar dataKey="tier2Usd" stackId="cost" fill="#38BDF8" name="Tier-2 Inference ($)" />
                <Bar dataKey="tier3Usd" stackId="cost" fill="#FFB020" name="Tier-3 Inference ($)" />
                <Bar dataKey="revenueUsd" fill="#00FF6A" name="Plan Revenue ($)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <ConfirmActionModal
        open={Boolean(pendingKill)}
        title={`Flip Kill Switch: ${pendingKill?.key ?? ""}`}
        description={`Set ${pendingKill?.key} to ${pendingKill?.enabled ? "OFF" : "ON"} (TTL 3600s). Writes an immutable OpsAuditEntry.`}
        requireTypeConfirm={
          pendingKill?.key === "global_all" && !pendingKill?.enabled ? "GLOBAL_STOP" : undefined
        }
        requireStepUp={pendingKill?.key === "global_all" && !pendingKill?.enabled}
        ticket={ticket}
        onClose={() => setPendingKill(null)}
        onConfirm={(reason) => {
          if (!pendingKill) return;
          toggleKill.mutate({
            key: pendingKill.key,
            enabled: !pendingKill.enabled,
            reason,
          });
        }}
      />
    </div>
  );
}

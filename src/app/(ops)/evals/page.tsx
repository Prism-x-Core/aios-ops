"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { LoadingState, ErrorState, StatCard } from "@/components/ops/Badges";
import { OpsPageHeader, OpsPanel } from "@/components/ops/PageHeader";
import { OpsBarChart, CHART_COLORS } from "@/components/charts/OpsCharts";
import type { EvalSuite, ModelPack } from "@/lib/contracts/schemas";
import { toast } from "sonner";

export default function EvalsPage() {
  const { ctx } = useOps();
  const canEval = useCan("evals.write");
  const canPromote = useCan("models.promote");
  const qc = useQueryClient();

  const suitesQ = useQuery({
    queryKey: ["eval-suites", ctx.mockForce],
    queryFn: () => opsFetch<{ items: EvalSuite[] }>("/evals/suites", ctx),
  });

  const packsQ = useQuery({
    queryKey: ["model-packs", ctx.mockForce],
    queryFn: () => opsFetch<{ items: ModelPack[] }>("/models/packs", ctx),
  });

  const runMut = useMutation({
    mutationFn: (id: string) => opsFetch(`/evals/suites/${id}/run`, ctx, { method: "POST" }),
    onSuccess: (_, id) => {
      toast.success(`Dispatched eval.dispatch job for ${id}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const promoteMut = useMutation({
    mutationFn: (id: string) => opsFetch(`/models/packs/${id}/promote`, ctx, { method: "POST" }),
    onSuccess: () => {
      toast.success("Model pack promoted");
      qc.invalidateQueries({ queryKey: ["model-packs"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const suites = suitesQ.data?.items ?? [];
  const packs = packsQ.data?.items ?? [];
  const passedSuites = suites.filter((s) => s.gatePassed).length;
  const avgScore = suites.length ? (suites.reduce((s, x) => s + x.latestScore, 0) / suites.length).toFixed(1) : "0";
  const suiteChart = suites.map((s) => ({
    name: s.id,
    value: s.latestScore,
    color: s.gatePassed ? CHART_COLORS.neon : s.blocksMerge === "Warn" ? CHART_COLORS.amber : CHART_COLORS.danger,
  }));

  return (
    <div className="space-y-6">
      <OpsPageHeader
        eyebrow="AI // QUALITY GATES"
        title="Evals & Quality Lab"
        description="Release requires green nightly on MVP spine. EV-N01 must equal 100% for promotion."
      />

      {!suitesQ.isLoading && !suitesQ.isError && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Core Eval Suites" value={suites.length} badge="GATES" sub="Nightly release spine" accent="cyan" />
            <StatCard label="Passing Gates" value={`${passedSuites}/${suites.length}`} badge="GREEN" sub="Gate threshold met" accent="neon" />
            <StatCard label="Mean Suite Score" value={`${avgScore}%`} badge="QUALITY" sub="Weighted average" accent="violet" />
            <StatCard label="Model & Prompt Packs" value={packs.length} badge="REGISTRY" sub="Tracked candidates" accent="amber" />
          </div>

          <OpsPanel title="Suite Pass Scores (%)" accent="violet">
            <OpsBarChart data={suiteChart} height={165} unit="%" />
          </OpsPanel>
        </>
      )}

      {suitesQ.isLoading ? (
        <LoadingState rows={8} />
      ) : suitesQ.isError ? (
        <ErrorState detail={(suitesQ.error as Error).message} onRetry={() => suitesQ.refetch()} />
      ) : (
        <OpsPanel title="Evaluation Suites (8 Core Gates)" accent="neon">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
              <tr className="border-b border-border">
                <th className="px-3 py-2">Suite</th>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Gate</th>
                <th className="px-3 py-2">Merge</th>
                <th className="px-3 py-2">Score</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(suitesQ.data?.items ?? []).map((s) => (
                <tr key={s.id} className="hover:bg-surface-2">
                  <td className="px-3 py-2 font-mono font-semibold">
                    <Link href={`/evals/${s.id}`} className="text-neon hover:underline">
                      {s.id}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-ink">{s.name}</td>
                  <td className="px-3 py-2 text-ink-muted">{s.gateText}</td>
                  <td className="px-3 py-2 font-mono text-ink-muted">{s.blocksMerge}</td>
                  <td className="px-3 py-2 font-mono tabular-nums text-ink">{s.latestScore}%</td>
                  <td className="px-3 py-2 font-mono">
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] ${
                        s.gatePassed
                          ? "bg-neon-deep/60 text-neon"
                          : s.blocksMerge === "Warn"
                            ? "bg-sem-warn/20 text-sem-warn"
                            : "bg-sem-danger/20 text-sem-danger"
                      }`}
                    >
                      {s.gatePassed ? "PASS" : s.blocksMerge === "Warn" ? "WARN" : "FAIL"}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      disabled={!canEval}
                      title={!canEval ? "Requires ops_ml" : `Run ${s.id}`}
                      onClick={() => runMut.mutate(s.id)}
                      className="rounded-ops border border-border-strong bg-surface-2 px-2.5 py-1 font-mono text-xs text-ink hover:border-neon disabled:opacity-40"
                    >
                      Run now
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </OpsPanel>
      )}

      <OpsPanel title="Prompt, Classifier & Edge Checkpoint (AIOS-Nano) Packs" accent="info">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
              <tr className="border-b border-border">
                <th className="px-3 py-2">Pack ID</th>
                <th className="px-3 py-2">Kind</th>
                <th className="px-3 py-2">Version</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">EV-N01</th>
                <th className="px-3 py-2">EV-D01</th>
                <th className="px-3 py-2 text-right">Promote</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(packsQ.data?.items ?? []).slice(0, 6).map((p) => {
                const n01Blocked = p.evN01Score < 100;
                return (
                  <tr key={p.id} className="hover:bg-surface-2">
                    <td className="px-3 py-2 font-mono text-ink">{p.id}</td>
                    <td className="px-3 py-2 font-mono text-ink-muted">{p.kind}</td>
                    <td className="px-3 py-2 font-mono text-ink">{p.version}</td>
                    <td className="px-3 py-2 font-mono text-ink-muted">{p.status}</td>
                    <td className={`px-3 py-2 font-mono ${n01Blocked ? "text-sem-danger" : "text-neon"}`}>
                      {p.evN01Score}%
                    </td>
                    <td className="px-3 py-2 font-mono text-ink">{p.evD01Score}%</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        disabled={!canPromote || n01Blocked || p.status === "active"}
                        title={
                          !canPromote
                            ? "Requires ops_ml"
                            : n01Blocked
                              ? "Blocked: EV-N01 must be 100%"
                              : "Promote pack"
                        }
                        onClick={() => promoteMut.mutate(p.id)}
                        className="rounded-ops border border-neon/50 bg-neon-deep/40 px-2.5 py-1 font-mono text-xs text-neon disabled:opacity-40"
                      >
                        {n01Blocked ? "EV-N01 < 100%" : "Promote"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </OpsPanel>
    </div>
  );
}

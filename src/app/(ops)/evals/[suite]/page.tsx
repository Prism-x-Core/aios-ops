"use client";

import { use } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps } from "@/components/ops/OpsProvider";
import { LoadingState, ErrorState } from "@/components/ops/Badges";
import type { EvalSuite } from "@/lib/contracts/schemas";

export default function EvalSuiteDetailPage({ params }: { params: Promise<{ suite: string }> }) {
  const { suite } = use(params);
  const { ctx } = useOps();

  const q = useQuery({
    queryKey: ["eval-suite", suite, ctx.mockForce],
    queryFn: () => opsFetch<EvalSuite>(`/evals/suites/${suite}`, ctx),
  });

  if (q.isLoading) return <LoadingState rows={5} />;
  if (q.isError) return <ErrorState detail={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const s = q.data!;
  const chartData = s.history.map((score, i) => ({ run: `R-${14 - i}`, score }));

  return (
    <div className="space-y-6">
      <Link href="/evals" className="font-mono text-xs text-neon hover:underline">
        ← Back to Evals
      </Link>
      <div className="rounded-panel border border-border bg-surface-1 p-5">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-lg font-bold text-ink">
            {s.id} — {s.name}
          </h1>
          <span className="font-mono text-lg font-bold text-neon">{s.latestScore}%</span>
        </div>
        <p className="mt-1 text-xs text-ink-muted">
          Owner: {s.owner} · Gate: {s.gateText} · Merge Policy: {s.blocksMerge}
        </p>
      </div>
      <div className="h-64 rounded-panel border border-border bg-surface-1 p-4">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData}>
            <CartesianGrid stroke="#1E2A22" strokeDasharray="3 3" />
            <XAxis dataKey="run" stroke="#9FB0A5" fontSize={11} />
            <YAxis domain={[85, 100]} stroke="#9FB0A5" fontSize={11} />
            <Tooltip contentStyle={{ backgroundColor: "#0A0F0C", borderColor: "#2B3B31", fontSize: 12 }} />
            <Line type="monotone" dataKey="score" stroke="#00FF6A" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

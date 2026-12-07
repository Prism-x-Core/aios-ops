"use client";

import { useQuery } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps } from "@/components/ops/OpsProvider";
import { KpiTile, ProvenanceBadge, LoadingState } from "@/components/ops/Badges";
import { OpsPageHeader, OpsPanel } from "@/components/ops/PageHeader";
import type { ProvenanceValue } from "@/lib/contracts/schemas";

export default function CostPage() {
  const { ctx } = useOps();
  const q = useQuery({
    queryKey: ["cost-summary", ctx.mockForce],
    queryFn: () =>
      opsFetch<{
        grossMarginPct: ProvenanceValue;
        historicalOffloadMixPct: ProvenanceValue;
        personalMeshCogs: ProvenanceValue;
        proCogs: ProvenanceValue;
        killCriterionTriggered: boolean;
      }>("/cost/summary", ctx),
  });

  if (q.isLoading) return <LoadingState rows={4} />;

  return (
    <div className="space-y-6">
      <OpsPageHeader
        eyebrow="COMMERCIAL // UNIT ECONOMICS"
        title="Cost & Margin (Internal Only)"
        description="Never expose these meters in Surface 2 or customer copy."
      />

      {q.data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiTile label="Gross Margin" metric={q.data.grossMarginPct} />
          <KpiTile label="65% On-Device Offload Mix" metric={q.data.historicalOffloadMixPct} />
          <KpiTile label="Personal Mesh COGS (77.9%)" metric={q.data.personalMeshCogs} />
          <KpiTile label="Autonomous Pro COGS (63.4%)" metric={q.data.proCogs} />
        </div>
      )}

      <OpsPanel
        title="Historical Design Scenario & Kill Criterion"
        accent="warn"
        badge={<ProvenanceBadge provenance="illustrative" />}
      >
        <p className="text-xs text-ink">
          Kill criterion: if median COGS &gt; $7 on Personal Mesh without product change → raise price, tighten caps, or improve edge offload.
        </p>
      </OpsPanel>
    </div>
  );
}

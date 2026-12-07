"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { opsFetch } from "@/lib/api/ops-api";
import { useOps, useCan } from "@/components/ops/OpsProvider";
import { LoadingState } from "@/components/ops/Badges";
import { OpsPageHeader } from "@/components/ops/PageHeader";
import { TablePagination, useTablePagination } from "@/components/tables/TablePagination";
import type { FeatureFlag } from "@/lib/contracts/schemas";
import { toast } from "sonner";

export default function FlagsPage() {
  const { ctx } = useOps();
  const canFlag = useCan("flags.write");
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ["flags", ctx.mockForce],
    queryFn: () => opsFetch<{ items: FeatureFlag[] }>("/flags", ctx),
  });
  const pg = useTablePagination(q.data?.items ?? [], 10);

  const mut = useMutation({
    mutationFn: (vars: { key: string; value: unknown }) =>
      opsFetch(`/flags/${vars.key}`, ctx, {
        method: "PUT",
        body: JSON.stringify({ value: vars.value, reason: "Flag toggle from console" }),
      }),
    onSuccess: () => {
      toast.success("Flag updated & audited");
      qc.invalidateQueries({ queryKey: ["flags"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isLoading) return <LoadingState rows={5} />;

  return (
    <div className="space-y-5">
      <OpsPageHeader
        eyebrow="COMMERCIAL // ROLLOUTS"
        title="Flags & Experiments"
        description="Experiments must not change Trust Gate risk levels, weaken Never-Guess, or introduce token copy."
      />
      <div className="ops-table-shell">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-2 font-mono text-[11px] uppercase text-ink-muted">
            <tr className="border-b border-border">
              <th className="px-3 py-2">Key</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Value</th>
              <th className="px-3 py-2">Scope</th>
              <th className="px-3 py-2">Overrides</th>
              <th className="px-3 py-2">Ticket</th>
              <th className="px-3 py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pg.paginated.map((f) => (
              <tr key={f.key} className="hover:bg-surface-2">
                <td className="px-3 py-2 font-mono font-semibold text-ink">{f.key}</td>
                <td className="px-3 py-2 font-mono text-ink-muted">{f.type}</td>
                <td className="px-3 py-2 font-mono text-neon">{String(f.value)}</td>
                <td className="px-3 py-2 font-mono text-ink-muted">{f.scope}</td>
                <td className="px-3 py-2 font-mono text-ink-muted">{f.overridesCount}</td>
                <td className="px-3 py-2 font-mono text-ink-muted">{f.ticket}</td>
                <td className="px-3 py-2 text-right">
                  <button
                    type="button"
                    disabled={!canFlag}
                    title={!canFlag ? "Requires ops_sre or ops_ml" : "Toggle / Rollback"}
                    onClick={() => mut.mutate({ key: f.key, value: typeof f.value === "boolean" ? !f.value : f.value })}
                    className="rounded-ops border border-border-strong bg-surface-2 px-2.5 py-1 font-mono text-xs text-ink hover:border-neon disabled:opacity-40"
                  >
                    Flip / Rollback
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <TablePagination
          page={pg.page}
          totalPages={pg.totalPages}
          total={pg.total}
          start={pg.start}
          end={pg.end}
          pageSize={pg.pageSize}
          onPageChange={pg.setPage}
          onPageSizeChange={pg.setPageSize}
        />
      </div>
    </div>
  );
}

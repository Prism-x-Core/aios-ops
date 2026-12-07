import { Lock } from "lucide-react";
import { OpsPageHeader } from "@/components/ops/PageHeader";

export default function EnterprisePage() {
  return (
    <div className="space-y-6">
      <OpsPageHeader
        eyebrow="ROADMAP // PHASE 4"
        title="Enterprise Org Ops"
        description="Planned multi-seat organization graph administration and SAML SSO tenant controls."
      />
      <div className="ops-panel border-dashed p-10 text-center">
        <Lock className="mx-auto mb-3 h-6 w-6 text-ink-muted" />
        <span className="rounded bg-surface-3 px-2.5 py-0.5 font-mono text-xs text-ink-muted">
          Planned — Phase 4
        </span>
        <h2 className="mt-3 font-display text-lg font-bold text-white">Enterprise Org Ops</h2>
        <p className="mx-auto mt-1 max-w-md text-xs text-ink-muted">
          Placeholder for shared Team/Workspace knowledge graph ops, SAML SSO tenant administration,
          and enterprise audit exports.
        </p>
      </div>
    </div>
  );
}

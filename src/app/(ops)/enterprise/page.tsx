import { Lock } from "lucide-react";

export default function EnterprisePage() {
  return (
    <div className="rounded-panel border border-dashed border-border-strong bg-surface-1 p-8 text-center">
      <Lock className="mx-auto mb-3 h-6 w-6 text-ink-muted" />
      <span className="rounded bg-surface-3 px-2 py-0.5 font-mono text-xs text-ink-muted">
        Planned — Phase 4
      </span>
      <h1 className="mt-3 font-display text-lg font-bold text-ink">Enterprise Org Ops</h1>
      <p className="mx-auto mt-1 max-w-md text-xs text-ink-muted">
        Placeholder for shared Team/Workspace knowledge graph ops, SAML SSO tenant administration,
        and enterprise audit exports.
      </p>
    </div>
  );
}

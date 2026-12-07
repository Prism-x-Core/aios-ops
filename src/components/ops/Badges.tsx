"use client";

import { AlertTriangle, CheckCircle2, HelpCircle, Info, Lock, ShieldAlert, XCircle } from "lucide-react";
import type { CompatStatus, Plan, Provenance, RiskLevel, Severity } from "@/lib/contracts/enums";
import type { ProvenanceValue } from "@/lib/contracts/schemas";

const PROV_META: Record<Provenance, { label: string; cls: string; tip: string }> = {
  mock: { label: "MOCK", cls: "border-border-strong bg-surface-3 text-ink-muted", tip: "Deterministic mock telemetry (seed 1337)." },
  target: { label: "TARGET", cls: "border-sem-info/40 bg-sem-info/10 text-sem-info", tip: "Documented SLO/threshold target, not achieved metric." },
  illustrative: { label: "ILLUSTRATIVE", cls: "border-sem-warn/40 bg-sem-warn/10 text-sem-warn", tip: "Historical design scenario, not live production data." },
  measured: { label: "MEASURED", cls: "border-neon/40 bg-neon-deep/60 text-neon", tip: "Client/telemetry measured slot (mock-backed in preview)." },
};

export function ProvenanceBadge({ provenance }: { provenance: Provenance }) {
  const m = PROV_META[provenance];
  return (
    <span
      title={m.tip}
      className={`inline-flex shrink-0 items-center gap-1 rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${m.cls}`}
    >
      {m.label}
      <HelpCircle className="h-2.5 w-2.5 opacity-70" />
    </span>
  );
}

export function KpiTile({
  label,
  metric,
  delta,
  alert,
}: {
  label: string;
  metric: ProvenanceValue;
  delta?: string;
  alert?: boolean;
}) {
  return (
    <div
      className={`flex h-full flex-col justify-between rounded-panel border border-t-2 p-4 shadow-[0_4px_18px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.04)] transition-all ${
        alert
          ? "border-sem-danger/75 border-t-sem-danger bg-sem-danger/12"
          : metric.provenance === "illustrative"
            ? "border-border-strong border-t-sem-warn bg-surface-1 hover:border-sem-warn/55 hover:bg-surface-2"
            : "border-border-strong border-t-neon bg-surface-1 hover:border-neon/55 hover:bg-surface-2"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium leading-snug text-ink-muted">{label}</span>
        <ProvenanceBadge provenance={metric.provenance} />
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="font-mono text-2xl font-semibold tabular-nums tracking-tight text-white">
          {metric.value}
          <span className="ml-1 text-xs font-normal text-ink-muted">{metric.unit}</span>
        </span>
        {delta && <span className="font-mono text-[11px] font-medium text-ink-muted">{delta}</span>}
      </div>
      <div className="mt-2.5 min-h-[16px] border-t border-border pt-2 font-mono text-[11px]">
        {metric.target !== undefined ? (
          <span className="text-sem-info">
            TARGET {metric.targetOp ?? ""} {metric.target} {metric.unit}
          </span>
        ) : (
          <span className="text-ink-faint">No fixed threshold</span>
        )}
      </div>
    </div>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const styles: Record<Severity, string> = {
    SEV1: "bg-sem-danger text-white border-sem-danger",
    SEV2: "bg-orange-500/20 text-orange-300 border-orange-500/50",
    SEV3: "bg-sem-warn/15 text-sem-warn border-sem-warn/40",
    SEV4: "bg-surface-3 text-ink-muted border-border-strong",
  };
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-[4px] border px-2 py-0.5 font-mono text-[11px] font-semibold ${styles[severity]}`}>
      <AlertTriangle className="h-3 w-3" />
      {severity}
    </span>
  );
}

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  const map: Record<RiskLevel, { label: string; cls: string }> = {
    level_0_benign: { label: "L0 BENIGN", cls: "border-border-strong text-ink-muted bg-surface-2" },
    level_1_low: { label: "L1 LOW", cls: "border-sem-info/40 text-sem-info bg-sem-info/10" },
    level_2_medium: { label: "L2 MED", cls: "border-sem-warn/40 text-sem-warn bg-sem-warn/10" },
    level_3_high: { label: "L3 HIGH", cls: "border-sem-danger/50 text-sem-danger bg-sem-danger/10" },
  };
  const item = map[risk];
  return (
    <span className={`inline-flex shrink-0 items-center rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] font-medium ${item.cls}`}>
      {item.label}
    </span>
  );
}

export function PlanBadge({ plan }: { plan: Plan }) {
  const map: Record<Plan, { label: string; cls: string }> = {
    free_explorer: { label: "FREE", cls: "border-border-strong text-ink-muted bg-surface-2" },
    personal_mesh: { label: "MESH $19", cls: "border-sem-info/40 text-sem-info bg-sem-info/10" },
    autonomous_pro: { label: "PRO $49", cls: "border-neon/50 text-neon bg-neon-deep/40" },
    team_workspace: { label: "TEAM $99", cls: "border-sem-warn/50 text-sem-warn bg-sem-warn/10" },
  };
  const m = map[plan];
  return (
    <span className={`inline-flex shrink-0 items-center rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] ${m.cls}`}>
      {m.label}
    </span>
  );
}

export function CompatBadge({ status }: { status: CompatStatus }) {
  const map: Record<CompatStatus, string> = {
    GREEN: "border-neon/50 bg-neon-deep/50 text-neon",
    YELLOW: "border-sem-warn/50 bg-sem-warn/15 text-sem-warn",
    RED: "border-sem-danger/50 bg-sem-danger/15 text-sem-danger",
    BLOCKED: "blocked-hatched border-sem-danger/60 text-sem-danger font-bold",
    UNTESTED: "border-dashed border-border-strong text-ink-muted bg-transparent",
  };
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-[4px] border px-2 py-0.5 font-mono text-[11px] ${map[status]}`}>
      {status === "GREEN" && <CheckCircle2 className="h-3 w-3" />}
      {status === "RED" && <XCircle className="h-3 w-3" />}
      {status === "BLOCKED" && <ShieldAlert className="h-3 w-3" />}
      {status}
    </span>
  );
}

export function WatermarkedPII({
  revealed,
  maskedValue,
  rawValue,
  staffEmail,
  ticket,
}: {
  revealed: boolean;
  maskedValue: string;
  rawValue: string;
  staffEmail: string;
  ticket: string;
}) {
  if (!revealed) {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted">
        <Lock className="h-3 w-3 text-ink-faint" />
        {maskedValue}
      </span>
    );
  }
  return (
    <span
      title={`Watermarked PII: ${staffEmail} · ${ticket}`}
      className="pii-watermark inline-flex items-center gap-2 rounded-ops border border-sem-warn/50 px-2 py-0.5 font-mono text-xs text-sem-warn"
    >
      <span>{rawValue}</span>
      <span className="text-[10px] opacity-80">
        [{staffEmail} · {ticket}]
      </span>
    </span>
  );
}

export function ErrorState({
  title = "Request Failed",
  detail,
  instance,
  onRetry,
}: {
  title?: string;
  detail: string;
  instance?: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="rounded-panel border border-sem-danger/50 bg-sem-danger/10 p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-xs font-semibold text-sem-danger">{title}</p>
          <p className="text-xs text-ink">{detail}</p>
          {instance && <p className="font-mono text-[11px] text-ink-muted">instance: {instance}</p>}
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-ops border border-sem-danger/50 px-3 py-1 text-xs font-medium text-white hover:bg-sem-danger/20"
          >
            Retry
          </button>
        )}
      </div>
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-panel border border-dashed border-border-strong bg-surface-1 p-8 text-center">
      <Info className="mb-2 h-5 w-5 text-ink-muted" />
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="mt-1 text-xs text-ink-muted">{description}</p>
    </div>
  );
}

export function LoadingState({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2 rounded-panel border border-border bg-surface-1 p-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-8 animate-pulse rounded-ops bg-surface-2" />
      ))}
    </div>
  );
}

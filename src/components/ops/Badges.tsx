"use client";

import { AlertTriangle, CheckCircle2, HelpCircle, Info, Lock, ShieldAlert, XCircle } from "lucide-react";
import type { CompatStatus, Plan, Provenance, RiskLevel, Severity } from "@/lib/contracts/enums";
import type { ProvenanceValue } from "@/lib/contracts/schemas";

const PROV_META: Record<Provenance, { label: string; cls: string; dot: string; tip: string }> = {
  mock: { label: "MOCK", cls: "border-border-strong bg-surface-3 text-ink-muted", dot: "bg-ink-muted", tip: "Deterministic mock telemetry (seed 1337)." },
  target: { label: "TARGET", cls: "border-sky-400/45 bg-sky-500/12 text-sky-300", dot: "bg-sky-400", tip: "Documented SLO/threshold target, not achieved metric." },
  illustrative: { label: "ILLUSTRATIVE", cls: "border-amber-400/45 bg-amber-500/12 text-amber-300", dot: "bg-amber-400", tip: "Historical design scenario, not live production data." },
  measured: { label: "MEASURED", cls: "border-neon/50 bg-neon-deep/65 text-neon shadow-[0_0_10px_rgba(0,255,106,0.12)]", dot: "bg-neon", tip: "Client/telemetry measured slot (mock-backed in preview)." },
};

export function ProvenanceBadge({ provenance }: { provenance: Provenance }) {
  const m = PROV_META[provenance];
  return (
    <span
      title={m.tip}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${m.cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {m.label}
      <HelpCircle className="h-2.5 w-2.5 opacity-70" />
    </span>
  );
}

export type OpsAccent = "neon" | "cyan" | "amber" | "violet" | "danger";

const ACCENT_MAP: Record<OpsAccent, { border: string; dot: string; text: string; pill: string }> = {
  neon: {
    border: "border-border-strong border-t-neon hover:border-neon/60",
    dot: "bg-neon shadow-[0_0_8px_#00FF6A]",
    text: "text-neon",
    pill: "border-neon/35 bg-neon/10 text-neon",
  },
  cyan: {
    border: "border-border-strong border-t-sky-400 hover:border-sky-400/60",
    dot: "bg-sky-400 shadow-[0_0_8px_#38BDF8]",
    text: "text-sky-300",
    pill: "border-sky-400/35 bg-sky-500/10 text-sky-300",
  },
  amber: {
    border: "border-border-strong border-t-amber-400 hover:border-amber-400/60",
    dot: "bg-amber-400 shadow-[0_0_8px_#FFB020]",
    text: "text-amber-300",
    pill: "border-amber-400/35 bg-amber-500/10 text-amber-300",
  },
  violet: {
    border: "border-border-strong border-t-violet-400 hover:border-violet-400/60",
    dot: "bg-violet-400 shadow-[0_0_8px_#A78BFA]",
    text: "text-violet-300",
    pill: "border-violet-400/35 bg-violet-500/10 text-violet-300",
  },
  danger: {
    border: "border-sem-danger/70 border-t-sem-danger hover:border-sem-danger",
    dot: "bg-sem-danger shadow-[0_0_8px_#FF4D4F]",
    text: "text-sem-danger",
    pill: "border-sem-danger/45 bg-sem-danger/15 text-sem-danger",
  },
};

export function StatCard({
  label,
  value,
  sub,
  badge,
  accent = "neon",
}: {
  label: string;
  value: string | number;
  sub?: string;
  badge?: string;
  accent?: OpsAccent;
}) {
  const a = ACCENT_MAP[accent];
  return (
    <div
      className={`flex h-full flex-col justify-between rounded-panel border border-t-2 bg-surface-1 p-4 shadow-[0_4px_18px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.04)] transition-all hover:bg-surface-2 ${a.border}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-xs font-medium text-ink-muted">
          <span className={`h-1.5 w-1.5 rounded-full ${a.dot}`} />
          {label}
        </span>
        {badge && (
          <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium uppercase ${a.pill}`}>
            {badge}
          </span>
        )}
      </div>
      <div className="mt-3 font-mono text-2xl font-semibold tabular-nums tracking-tight text-white">
        {value}
      </div>
      {sub && (
        <div className={`mt-2 border-t border-border pt-2 font-mono text-[11px] ${a.text}`}>
          {sub}
        </div>
      )}
    </div>
  );
}

export function KpiTile({
  label,
  metric,
  delta,
  alert,
  accent,
}: {
  label: string;
  metric: ProvenanceValue;
  delta?: string;
  alert?: boolean;
  accent?: OpsAccent;
}) {
  const effectiveAccent: OpsAccent = alert
    ? "danger"
    : accent ?? (metric.provenance === "illustrative" ? "amber" : "neon");
  const a = ACCENT_MAP[effectiveAccent];
  return (
    <div
      className={`flex h-full flex-col justify-between rounded-panel border border-t-2 p-4 shadow-[0_4px_18px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.04)] transition-all ${
        alert
          ? "border-sem-danger/75 border-t-sem-danger bg-sem-danger/12"
          : `bg-surface-1 hover:bg-surface-2 ${a.border}`
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium leading-snug text-ink-muted">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${a.dot}`} />
          {label}
        </span>
        <ProvenanceBadge provenance={metric.provenance} />
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="font-mono text-2xl font-semibold tabular-nums tracking-tight text-white">
          {metric.value}
          <span className="ml-1 text-xs font-normal text-ink-muted">{metric.unit}</span>
        </span>
        {delta && <span className={`font-mono text-[11px] font-medium ${a.text}`}>{delta}</span>}
      </div>
      <div className="mt-2.5 min-h-[16px] border-t border-border pt-2 font-mono text-[11px]">
        {metric.target !== undefined ? (
          <span className="text-sky-300">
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
    SEV1: "border-sem-danger bg-sem-danger/25 text-white shadow-[0_0_12px_rgba(255,77,79,0.28)]",
    SEV2: "border-orange-500/60 bg-orange-500/15 text-orange-300 shadow-[0_0_10px_rgba(249,115,22,0.16)]",
    SEV3: "border-amber-400/50 bg-amber-500/15 text-amber-300",
    SEV4: "border-sky-400/40 bg-sky-500/10 text-sky-300",
  };
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${styles[severity]}`}>
      <AlertTriangle className="h-3 w-3" />
      {severity}
    </span>
  );
}

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  const map: Record<RiskLevel, { label: string; cls: string; dot: string }> = {
    level_0_benign: { label: "L0 BENIGN", cls: "border-emerald-400/35 text-emerald-300 bg-emerald-500/10", dot: "bg-emerald-400" },
    level_1_low: { label: "L1 LOW", cls: "border-sky-400/45 text-sky-300 bg-sky-500/12", dot: "bg-sky-400" },
    level_2_medium: { label: "L2 MED", cls: "border-amber-400/50 text-amber-300 bg-amber-500/12", dot: "bg-amber-400" },
    level_3_high: { label: "L3 HIGH", cls: "border-sem-danger/60 text-sem-danger bg-sem-danger/15 shadow-[0_0_10px_rgba(255,77,79,0.15)]", dot: "bg-sem-danger" },
  };
  const item = map[risk];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${item.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${item.dot}`} />
      {item.label}
    </span>
  );
}

export function PlanBadge({ plan }: { plan: Plan }) {
  const map: Record<Plan, { label: string; cls: string }> = {
    free_explorer: { label: "FREE", cls: "border-border-strong text-ink-muted bg-surface-2" },
    personal_mesh: { label: "MESH $19", cls: "border-sky-400/50 text-sky-300 bg-sky-500/12" },
    autonomous_pro: { label: "PRO $49", cls: "border-neon/55 text-neon bg-neon-deep/50 shadow-[0_0_10px_rgba(0,255,106,0.12)]" },
    team_workspace: { label: "TEAM $99", cls: "border-violet-400/55 text-violet-300 bg-violet-500/12" },
  };
  const m = map[plan];
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${m.cls}`}>
      {m.label}
    </span>
  );
}

export function CompatBadge({ status }: { status: CompatStatus }) {
  const map: Record<CompatStatus, string> = {
    GREEN: "border-neon/50 bg-neon-deep/55 text-neon shadow-[0_0_10px_rgba(0,255,106,0.12)]",
    YELLOW: "border-amber-400/50 bg-amber-500/15 text-amber-300",
    RED: "border-sem-danger/55 bg-sem-danger/15 text-sem-danger",
    BLOCKED: "blocked-hatched border-sem-danger/70 text-sem-danger font-bold",
    UNTESTED: "border-dashed border-border-strong text-ink-muted bg-transparent",
  };
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${map[status]}`}>
      {status === "GREEN" && <CheckCircle2 className="h-3 w-3" />}
      {status === "RED" && <XCircle className="h-3 w-3" />}
      {status === "BLOCKED" && <ShieldAlert className="h-3 w-3" />}
      {status}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  const isGood = ["active", "completed", "succeeded", "ok", "resolved", "open_ok", "allow", "allowed"].includes(s);
  const isWarn = ["pending", "mitigating", "investigating", "queued", "running", "past_due", "need_more", "paused"].includes(s);
  const isBad = ["failed", "stuck", "blocked", "denied", "suspended", "cancelled", "terminated", "block"].includes(s);

  const cls = isGood
    ? "border-neon/45 bg-neon/10 text-neon"
    : isBad
      ? "border-sem-danger/55 bg-sem-danger/15 text-sem-danger"
      : isWarn
        ? "border-amber-400/45 bg-amber-500/12 text-amber-300"
        : "border-sky-400/40 bg-sky-500/10 text-sky-300";

  const dot = isGood
    ? "bg-neon"
    : isBad
      ? "bg-sem-danger"
      : isWarn
        ? "bg-amber-400"
        : "bg-sky-400";

  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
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

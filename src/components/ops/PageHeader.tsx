import { cn } from "@/lib/utils";

export function OpsPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-strong pb-4">
      <div className="space-y-1">
        {eyebrow && (
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-neon">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-xl font-semibold tracking-[-0.015em] text-white sm:text-2xl">
          {title}
        </h1>
        <p className="max-w-3xl text-xs leading-relaxed text-ink-muted">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function OpsPanel({
  title,
  badge,
  action,
  accent = "default",
  children,
  className,
}: {
  title: string;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  accent?: "default" | "neon" | "cyan" | "violet" | "warn" | "danger" | "info";
  children: React.ReactNode;
  className?: string;
}) {
  const topBorder = {
    default: "border-t-border-strong",
    neon: "border-t-neon",
    cyan: "border-t-sky-400",
    violet: "border-t-violet-400",
    warn: "border-t-sem-warn",
    danger: "border-t-sem-danger",
    info: "border-t-sem-info",
  }[accent];

  return (
    <section className={cn("ops-panel border-t-2", topBorder, className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-strong bg-surface-2 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <h2 className="font-display text-sm font-semibold tracking-[-0.01em] text-white">{title}</h2>
          {badge}
        </div>
        {action && <div className="flex items-center gap-2">{action}</div>}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

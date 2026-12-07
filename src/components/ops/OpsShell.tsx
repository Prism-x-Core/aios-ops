"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Bot,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Database,
  DollarSign,
  Flag,
  FlaskConical,
  GitBranch,
  Globe,
  KeyRound,
  Layers,
  Lock,
  LogOut,
  Megaphone,
  Pause,
  Play,
  RefreshCw,
  Search,
  Server,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Ticket,
  Users,
  Wrench,
} from "lucide-react";
import { useOps } from "./OpsProvider";
import { STAFF_PERSONAS, can } from "@/lib/rbac/roles";
import { opsFetch } from "@/lib/api/ops-api";
import { toast } from "sonner";

interface NavItem {
  label: string;
  href: string;
  phase: "P1" | "P2" | "P3" | "P4";
  icon: React.ComponentType<{ className?: string }>;
  locked?: boolean;
}

const NAV_GROUPS: Array<{ group: string; items: NavItem[] }> = [
  {
    group: "Overview",
    items: [{ label: "Command center", href: "/", phase: "P1", icon: Activity }],
  },
  {
    group: "Incidents & Safety",
    items: [
      { label: "Incidents", href: "/incidents", phase: "P1", icon: AlertTriangle },
      { label: "Kill switches", href: "/kill-switches", phase: "P1", icon: AlertOctagon },
      { label: "Trust & safety", href: "/safety", phase: "P2", icon: ShieldAlert },
    ],
  },
  {
    group: "Customers",
    items: [
      { label: "Tenants", href: "/tenants", phase: "P1", icon: Users },
      { label: "Support workspace", href: "/support", phase: "P2", icon: Wrench },
      { label: "Sessions", href: "/sessions", phase: "P2", icon: Layers },
      { label: "Actions", href: "/actions", phase: "P2", icon: Bot },
    ],
  },
  {
    group: "Fleet",
    items: [
      { label: "Mesh & devices", href: "/mesh", phase: "P2", icon: Globe },
      { label: "Ghost Fingers & automation", href: "/automation", phase: "P2", icon: SlidersHorizontal },
    ],
  },
  {
    group: "AI",
    items: [
      { label: "Routing", href: "/routing", phase: "P2", icon: GitBranch },
      { label: "Evals & quality lab", href: "/evals", phase: "P1", icon: FlaskConical },
    ],
  },
  {
    group: "Commercial",
    items: [
      { label: "Billing", href: "/billing", phase: "P2", icon: CreditCard },
      { label: "Cost & margin", href: "/cost", phase: "P1", icon: DollarSign },
      { label: "Flags & experiments", href: "/flags", phase: "P2", icon: Flag },
      { label: "GTM tools", href: "/gtm", phase: "P2", icon: Megaphone },
    ],
  },
  {
    group: "Platform",
    items: [
      { label: "Worker & Temporal", href: "/workers", phase: "P2", icon: Server },
      { label: "Developer & platform", href: "/platform", phase: "P3", icon: Database },
    ],
  },
  {
    group: "Governance",
    items: [
      { label: "Privacy & memory ops", href: "/privacy", phase: "P2", icon: KeyRound },
      { label: "Security & compliance", href: "/security", phase: "P1", icon: Shield },
    ],
  },
  {
    group: "Roadmap",
    items: [{ label: "Enterprise org ops", href: "/enterprise", phase: "P4", icon: Lock, locked: true }],
  },
];

export function OpsShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    persona,
    setPersona,
    ticket,
    setTicket,
    region,
    setRegion,
    density,
    setDensity,
    pollingPaused,
    setPollingPaused,
    mockForce,
    setMockForce,
    ctx,
  } = useOps();

  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [mockBarOpen, setMockBarOpen] = useState(false);
  const [editingTicket, setEditingTicket] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const allItems = NAV_GROUPS.flatMap((g) => g.items);
  const activeRoute = allItems.find((it) =>
    it.href === "/" ? pathname === "/" : pathname.startsWith(it.href)
  );

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      {/* Permanent MOCK DATA thin strip */}
      <div className="flex h-6 items-center justify-between border-b border-neon/25 bg-[#07130C] px-4 font-mono text-[11px] text-neon">
        <span className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-neon" />
          MOCK DATA · Surface 3 · Internal · not for customers
        </span>
        <span className="hidden text-ink-muted sm:inline">
          {persona.name} ({persona.role}) · {region.toUpperCase()} · {density}
        </span>
      </div>

      {/* Global Incident & Stale Banners */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-orange-500/35 bg-orange-950/30 px-4 py-1.5 text-xs text-orange-200">
        <span className="flex items-center gap-2 font-mono">
          <span className="h-2 w-2 animate-pulse rounded-full bg-orange-400" />
          ACTIVE SEV2: INC-1042 — Provider outage on cloud.frontier slot (cloud_tier3 kill switch ON)
        </span>
        <Link href="/incidents/INC-1042" className="font-mono text-xs text-orange-300 hover:underline">
          Open INC-1042 →
        </Link>
      </div>

      {mockForce === "stale" && (
        <div className="border-b border-sem-warn/50 bg-sem-warn/15 px-4 py-1 font-mono text-xs text-sem-warn">
          STALE DATA (&gt;60 s): Polling degraded in simulated stale mode.
        </div>
      )}

      <div className="flex flex-1">
        {/* Left Sidebar */}
        <aside
          className={`flex shrink-0 flex-col border-r border-border-strong bg-[#090F0B] shadow-[4px_0_24px_rgba(0,0,0,0.45)] transition-all duration-150 ${
            collapsed ? "w-14" : "w-64"
          }`}
        >
          <div className="flex h-13 items-center justify-between border-b border-border-strong bg-surface-2 px-3.5 py-2.5">
            {!collapsed && (
              <Link href="/" className="flex items-center gap-2 font-display text-sm font-bold tracking-[0.14em] text-white">
                <span className="h-2 w-2 rounded-full bg-neon shadow-[0_0_8px_#00FF6A]" />
                <span>
                  PRISM<span className="text-neon">X</span> · OPS
                </span>
              </Link>
            )}
            <button
              type="button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed((v) => !v)}
              className="rounded-ops border border-border-strong bg-surface-1 p-1 text-ink-muted transition-colors hover:border-neon/50 hover:bg-surface-3 hover:text-white"
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>

          <nav aria-label="Ops sidebar" className="flex-1 space-y-4 overflow-y-auto p-2.5">
            {NAV_GROUPS.map((g) => (
              <div key={g.group} className="space-y-1">
                {!collapsed && (
                  <p className="px-2.5 pb-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    {g.group}
                  </p>
                )}
                <div className="space-y-0.5">
                  {g.items.map((item) => {
                    const active =
                      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        title={item.label}
                        className={`flex items-center justify-between rounded-ops px-2.5 py-2 text-xs transition-all ${
                          active
                            ? "border-l-2 border-l-neon bg-neon/10 font-semibold text-white shadow-[inset_0_0_0_1px_rgba(0,255,106,0.2)]"
                            : "text-ink-muted hover:bg-surface-2 hover:text-white"
                        } ${item.locked ? "opacity-60" : ""}`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-neon" : "text-ink-muted"}`} />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </span>
                        {!collapsed && (
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                              active ? "bg-neon-deep text-neon" : "border border-border bg-surface-1 text-ink-faint"
                            }`}
                          >
                            {item.phase}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {!collapsed && (
            <div className="border-t border-border-strong bg-surface-2 p-3">
              <div className="flex items-center justify-between gap-2 rounded-ops border border-border bg-surface-1 px-2.5 py-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{persona.name}</p>
                  <p className="truncate font-mono text-[10px] text-neon">{persona.role}</p>
                </div>
                <Link
                  href="/login"
                  title="Switch persona / Sign out"
                  className="rounded-ops border border-border-strong bg-surface-2 p-1.5 text-ink-muted transition-colors hover:border-neon/60 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header */}
          <header className="sticky top-0 z-30 flex min-h-[52px] flex-wrap items-center justify-between gap-2 border-b border-border-strong bg-[#0A110D]/95 px-5 py-2 shadow-[0_4px_20px_rgba(0,0,0,0.42)] backdrop-blur-md">
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-1.5 font-mono text-xs text-ink-muted md:flex">
                <span>OPS</span>
                <span className="text-ink-faint">/</span>
                <span className="rounded border border-border bg-surface-2 px-2 py-0.5 font-medium text-white">
                  {activeRoute?.label ?? "Detail"}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="flex h-8 items-center gap-2 rounded-ops border border-border-strong bg-surface-2 px-3 text-xs text-ink-muted shadow-[inset_0_1px_2px_rgba(0,0,0,0.3)] transition-colors hover:border-neon/60 hover:text-white"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Search or jump…</span>
                <kbd className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                  Ctrl K
                </kbd>
              </button>

              <select
                aria-label="Region filter"
                value={region}
                onChange={(e) => setRegion(e.target.value as typeof region)}
                className="ops-select"
              >
                <option value="all">ALL REGIONS</option>
                <option value="us">US</option>
                <option value="eu">EU</option>
                <option value="ap">AP</option>
              </select>

              <button
                type="button"
                onClick={() => setPollingPaused(!pollingPaused)}
                className="inline-flex h-8 items-center gap-1.5 rounded-ops border border-border-strong bg-surface-2 px-2.5 font-mono text-xs text-ink hover:border-neon/50"
                title={pollingPaused ? "Resume 15s polling" : "Pause live polling"}
              >
                <span className={`h-2 w-2 rounded-full ${pollingPaused ? "bg-ink-faint" : "animate-pulse bg-neon"}`} />
                {pollingPaused ? "PAUSED" : "LIVE"}
                {pollingPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              </button>
            </div>

            <div className="flex items-center gap-2">
              {editingTicket ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setEditingTicket(false);
                  }}
                >
                  <input
                    value={ticket}
                    onChange={(e) => setTicket(e.target.value)}
                    placeholder="INC-1042"
                    className="h-8 w-28 rounded-ops border border-neon bg-surface-2 px-2 font-mono text-xs text-ink"
                    autoFocus
                    onBlur={() => setEditingTicket(false)}
                  />
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingTicket(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-ops border border-border-strong bg-surface-2 px-2.5 font-mono text-xs text-ink hover:border-neon/50"
                  title="Working-under-ticket ID (X-Ops-Ticket)"
                >
                  <Ticket className="h-3.5 w-3.5 text-neon" />
                  <span>{ticket || "NO TICKET"}</span>
                </button>
              )}

              <Link href="/kill-switches" className="ops-btn-danger">
                <AlertOctagon className="h-3.5 w-3.5" />
                Kill Switch
              </Link>
            </div>
          </header>

          {/* Main Workspace */}
          <main className="mx-auto w-full max-w-[1600px] flex-1 p-5 sm:p-6">{children}</main>

          {/* Ops Status Footer */}
          <footer className="border-t border-border-strong bg-[#090F0B] px-5 py-2.5 pr-28 font-mono text-[11px] text-ink-muted">
            <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-white">
                  PRISM<span className="text-neon">X</span> · OPS
                </span>
                <span className="text-ink-faint">|</span>
                <span>@aios/contracts 0.4.2</span>
                <span className="text-ink-faint">|</span>
                <span className="text-neon">MODE: MOCK</span>
                <span className="text-ink-faint">|</span>
                <span>REGION: {region.toUpperCase()}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-ink-faint">
                <span>Ctrl+K Command Palette</span>
                <span>·</span>
                <span className="text-ink-muted">
                  Staff: {persona.name} ({persona.role})
                </span>
              </div>
            </div>
          </footer>
        </div>
      </div>

      {/* Command Palette (Ctrl+K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 p-4 pt-20"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCmdOpen(false);
          }}
        >
          <Command className="w-full max-w-lg overflow-hidden rounded-panel border border-border-strong bg-surface-1 shadow-2xl">
            <Command.Input
              placeholder="Jump to route, tenant, incident, or kill switch…"
              className="h-11 w-full border-b border-border bg-surface-2 px-4 text-sm text-ink placeholder:text-ink-faint focus:outline-none"
            />
            <Command.List className="max-h-80 overflow-y-auto p-2">
              <Command.Empty className="p-4 text-center text-xs text-ink-muted">
                No matching command.
              </Command.Empty>
              <Command.Group heading="Routes" className="font-mono text-[10px] text-ink-faint">
                {allItems.map((it) => (
                  <Command.Item
                    key={it.href}
                    onSelect={() => {
                      router.push(it.href);
                      setCmdOpen(false);
                    }}
                    className="flex cursor-pointer items-center justify-between rounded-ops px-3 py-2 text-xs text-ink aria-selected:bg-surface-3 aria-selected:text-neon"
                  >
                    <span>{it.label}</span>
                    <span className="font-mono text-[10px] text-ink-muted">{it.href}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            </Command.List>
          </Command>
        </div>
      )}

      {/* Floating Dev Mock Toolbar */}
      <div className="fixed bottom-3 left-3 z-40">
        {mockBarOpen ? (
          <div className="w-72 space-y-2.5 rounded-panel border border-neon/40 bg-surface-1 p-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold text-neon">DEV MOCK TOOLBAR</span>
              <button
                type="button"
                onClick={() => setMockBarOpen(false)}
                className="font-mono text-xs text-ink-muted hover:text-ink"
              >
                Hide
              </button>
            </div>
            <div>
              <label className="block font-mono text-[10px] text-ink-muted">Persona / Role</label>
              <select
                value={persona.id}
                onChange={(e) => {
                  const found = STAFF_PERSONAS.find((p) => p.id === e.target.value);
                  if (found) setPersona(found);
                }}
                className="ops-select mt-1 h-7 w-full"
              >
                {STAFF_PERSONAS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.role} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="block font-mono text-[10px] text-ink-muted">Force State</label>
                <select
                  value={mockForce}
                  onChange={(e) => setMockForce(e.target.value as typeof mockForce)}
                  className="ops-select mt-1 h-7 w-full px-1.5 text-[11px]"
                >
                  <option value="">normal</option>
                  <option value="slow">slow (1.4s)</option>
                  <option value="error">error (503)</option>
                  <option value="empty">empty</option>
                  <option value="stale">stale (&gt;60s)</option>
                </select>
              </div>
              <div>
                <label className="block font-mono text-[10px] text-ink-muted">Table Density</label>
                <select
                  value={density}
                  onChange={(e) => setDensity(e.target.value as typeof density)}
                  className="ops-select mt-1 h-7 w-full px-1.5 text-[11px]"
                >
                  <option value="compact">compact (28px)</option>
                  <option value="default">default (32px)</option>
                  <option value="comfortable">comfortable (40px)</option>
                </select>
              </div>
            </div>
            <div className="flex gap-1.5 pt-1">
              <button
                type="button"
                onClick={async () => {
                  await opsFetch("/__mock/reset", ctx, { method: "POST" });
                  toast.success("Mock store reset to seed 1337");
                  window.location.reload();
                }}
                className="ops-btn-secondary h-7 flex-1 font-mono text-[11px]"
              >
                <RefreshCw className="h-3 w-3" /> Reset Data
              </button>
              <span className="flex items-center rounded-ops border border-border px-2 font-mono text-[10px] text-ink-muted">
                {can(persona.role, "kill_switch.write") ? "SRE+" : "SCOPED"}
              </span>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setMockBarOpen(true)}
            className="rounded-ops border border-neon/40 bg-surface-1 px-2.5 py-1.5 font-mono text-[11px] text-neon shadow-lg hover:bg-surface-2"
          >
            Mock: {persona.role}
          </button>
        )}
      </div>
    </div>
  );
}

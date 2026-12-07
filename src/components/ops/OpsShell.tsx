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

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      {/* Permanent MOCK DATA thin strip */}
      <div className="flex h-6 items-center justify-between border-b border-neon/30 bg-neon-deep/50 px-3 font-mono text-[11px] text-neon">
        <span>MOCK DATA · Surface 3 · Internal · not for customers</span>
        <span className="hidden sm:inline">
          Role: {persona.role} · Env: {region.toUpperCase()} · Density: {density}
        </span>
      </div>

      {/* Global Incident & Stale Banners */}
      <div className="flex items-center justify-between border-b border-orange-500/40 bg-orange-950/35 px-4 py-1.5 text-xs text-orange-200">
        <span className="flex items-center gap-2 font-mono">
          <span className="h-2 w-2 animate-pulse rounded-full bg-orange-400" />
          ACTIVE SEV2: INC-1042 — Provider outage on cloud.frontier slot (cloud_tier3 kill switch ON)
        </span>
        <Link href="/incidents/INC-1042" className="font-mono text-xs text-orange-300 underline">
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
          className={`shrink-0 border-r border-border bg-surface-1 transition-all duration-150 ${
            collapsed ? "w-14" : "w-60"
          }`}
        >
          <div className="flex h-12 items-center justify-between border-b border-border px-3">
            {!collapsed && (
              <Link href="/" className="font-display text-sm font-bold tracking-[0.14em] text-white">
                PRISM<span className="text-neon">X</span> · OPS
              </Link>
            )}
            <button
              type="button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed((v) => !v)}
              className="rounded-ops p-1 text-ink-muted hover:bg-surface-2 hover:text-ink"
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>

          <nav aria-label="Ops sidebar" className="space-y-4 p-2">
            {NAV_GROUPS.map((g) => (
              <div key={g.group}>
                {!collapsed && (
                  <p className="px-2 pb-1 font-mono text-[10px] uppercase tracking-wider text-ink-faint">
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
                        className={`flex items-center justify-between rounded-ops px-2 py-1.5 text-xs transition ${
                          active
                            ? "border-l-2 border-l-neon bg-surface-3 font-semibold text-neon"
                            : "text-ink-muted hover:bg-surface-2 hover:text-ink"
                        } ${item.locked ? "opacity-55" : ""}`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </span>
                        {!collapsed && (
                          <span className="rounded bg-surface-2 px-1 font-mono text-[10px] text-ink-faint">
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
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header */}
          <header className="flex h-12 flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-1 px-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="flex h-8 items-center gap-2 rounded-ops border border-border-strong bg-surface-2 px-2.5 text-xs text-ink-muted hover:border-neon/50 hover:text-ink"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Search tenants, routes, IDs…</span>
                <kbd className="rounded bg-surface-3 px-1 font-mono text-[10px]">Ctrl K</kbd>
              </button>

              <select
                aria-label="Region filter"
                value={region}
                onChange={(e) => setRegion(e.target.value as typeof region)}
                className="h-8 rounded-ops border border-border-strong bg-surface-2 px-2 font-mono text-xs text-ink"
              >
                <option value="all">ALL REGIONS</option>
                <option value="us">US</option>
                <option value="eu">EU</option>
                <option value="ap">AP</option>
              </select>

              <button
                type="button"
                onClick={() => setPollingPaused(!pollingPaused)}
                className="inline-flex h-8 items-center gap-1.5 rounded-ops border border-border-strong bg-surface-2 px-2 font-mono text-xs text-ink"
                title={pollingPaused ? "Resume 15s polling" : "Pause live polling"}
              >
                <span className={`h-2 w-2 rounded-full ${pollingPaused ? "bg-ink-faint" : "animate-pulse bg-neon"}`} />
                {pollingPaused ? "PAUSED" : "LIVE"}
                {pollingPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              </button>
            </div>

            <div className="flex items-center gap-2">
              {/* Working-under-ticket chip */}
              {editingTicket ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setEditingTicket(false);
                  }}
                  className="flex items-center gap-1"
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

              <Link
                href="/kill-switches"
                className="inline-flex h-8 items-center gap-1.5 rounded-ops border border-sem-danger/60 bg-sem-danger/10 px-2.5 font-mono text-xs font-semibold text-sem-danger hover:bg-sem-danger/20"
              >
                <AlertOctagon className="h-3.5 w-3.5" />
                Kill Switch
              </Link>

              <span className="hidden rounded-ops border border-neon/40 bg-neon-deep/40 px-2 py-1 font-mono text-[11px] text-neon md:inline">
                {persona.role}
              </span>

              <Link
                href="/login"
                title="Switch persona / Sign out"
                className="inline-flex h-8 w-8 items-center justify-center rounded-ops border border-border-strong bg-surface-2 text-ink-muted hover:text-ink"
              >
                <LogOut className="h-3.5 w-3.5" />
              </Link>
            </div>
          </header>

          {/* Main Workspace */}
          <main className="flex-1 p-4 sm:p-6">{children}</main>
        </div>
      </div>

      {/* Command Palette (Ctrl+K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 pt-20 p-4"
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
          <div className="w-72 space-y-2 rounded-panel border border-neon/40 bg-surface-1 p-3 shadow-2xl">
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
                className="mt-1 h-7 w-full rounded-ops border border-border-strong bg-surface-2 px-2 font-mono text-xs text-ink"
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
                  className="mt-1 h-7 w-full rounded-ops border border-border-strong bg-surface-2 px-1.5 font-mono text-[11px] text-ink"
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
                  className="mt-1 h-7 w-full rounded-ops border border-border-strong bg-surface-2 px-1.5 font-mono text-[11px] text-ink"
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
                className="flex flex-1 items-center justify-center gap-1 rounded-ops border border-border-strong bg-surface-2 py-1 font-mono text-[11px] text-ink hover:border-neon"
              >
                <RefreshCw className="h-3 w-3" /> Reset Data
              </button>
              <span className="rounded-ops border border-border px-2 py-1 font-mono text-[10px] text-ink-muted">
                {can(persona.role, "kill_switch.write") ? "SRE+" : "READ/SCOPED"}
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

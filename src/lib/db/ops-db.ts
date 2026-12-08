import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { createSeedData, type OpsStoreData } from "@/lib/db/seed-data";
import type { OpsAuditEntry } from "@/lib/contracts/schemas";

const require = createRequire(import.meta.url);

export type DbDriverKind = "postgres" | "sqlite";

interface SqliteStatement {
  run: (...params: unknown[]) => unknown;
  get: (...params: unknown[]) => Record<string, unknown> | undefined;
  all: (...params: unknown[]) => Array<Record<string, unknown>>;
}

interface SqliteDatabase {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS ops_tenants (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  plan TEXT NOT NULL,
  status TEXT NOT NULL,
  region TEXT NOT NULL,
  raw_email TEXT NOT NULL,
  masked_email TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ops_tenants_plan_status ON ops_tenants (plan, status, region);

CREATE TABLE IF NOT EXISTS ops_devices (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  platform TEXT NOT NULL,
  pairing_status TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ops_devices_tenant ON ops_devices (tenant_id);

CREATE TABLE IF NOT EXISTS ops_incidents (
  id TEXT PRIMARY KEY,
  severity TEXT NOT NULL,
  status TEXT NOT NULL,
  opened_at TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_kill_switches (
  key TEXT PRIMARY KEY,
  scope TEXT NOT NULL,
  enabled INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_flags (
  key TEXT PRIMARY KEY,
  scope TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_sessions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  platform TEXT NOT NULL,
  started_at TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ops_sessions_tenant ON ops_sessions (tenant_id);

CREATE TABLE IF NOT EXISTS ops_actions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  risk_level TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ops_actions_tenant ON ops_actions (tenant_id);

CREATE TABLE IF NOT EXISTS ops_safety_queue (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  risk_level TEXT NOT NULL,
  status TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_eval_suites (
  id TEXT PRIMARY KEY,
  gate_passed INTEGER NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_model_packs (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  status TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_router_slots (
  slot TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_compat_matrix (
  id TEXT PRIMARY KEY,
  package_id TEXT NOT NULL,
  status TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_subscriptions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  plan TEXT NOT NULL,
  status TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_worker_jobs (
  id TEXT PRIMARY KEY,
  queue TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_audit_log (
  id TEXT PRIMARY KEY,
  ts TEXT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_break_glass (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_banners (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_beta_invites (
  code TEXT PRIMARY KEY,
  plan TEXT NOT NULL,
  created_at TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_idempotency (
  idem_key TEXT PRIMARY KEY,
  hash TEXT NOT NULL,
  status INTEGER NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_traffic_cells (
  platform TEXT NOT NULL,
  slot TEXT NOT NULL,
  requests INTEGER NOT NULL,
  errors INTEGER NOT NULL,
  PRIMARY KEY (platform, slot)
);

CREATE TABLE IF NOT EXISTS ops_cost_series (
  day TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL,
  tier2_usd REAL NOT NULL,
  tier3_usd REAL NOT NULL,
  revenue_usd REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS ops_session_events (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  ts TEXT NOT NULL,
  type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ops_session_events_sid ON ops_session_events (session_id);
`;

const ALL_TABLES = [
  "ops_tenants",
  "ops_devices",
  "ops_incidents",
  "ops_kill_switches",
  "ops_flags",
  "ops_sessions",
  "ops_actions",
  "ops_safety_queue",
  "ops_eval_suites",
  "ops_model_packs",
  "ops_router_slots",
  "ops_compat_matrix",
  "ops_subscriptions",
  "ops_worker_jobs",
  "ops_audit_log",
  "ops_break_glass",
  "ops_banners",
  "ops_beta_invites",
  "ops_idempotency",
  "ops_meta",
  "ops_traffic_cells",
  "ops_cost_series",
  "ops_session_events",
] as const;

declare global {
  // eslint-disable-next-line no-var
  var __opsSqliteDb: SqliteDatabase | undefined;
  // eslint-disable-next-line no-var
  var __opsPgPool: import("pg").Pool | undefined;
  // eslint-disable-next-line no-var
  var __opsDbInitialized: boolean | undefined;
}

export function getDbDriver(): DbDriverKind {
  const url = process.env.DATABASE_URL ?? "";
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
    return "postgres";
  }
  return "sqlite";
}

function getSqlitePath(): string {
  if (process.env.OPS_DB_PATH) return process.env.OPS_DB_PATH;
  if (process.env.NODE_ENV === "test" || process.env.VITEST === "true") return ":memory:";
  return path.join(process.cwd(), "data", "ops.db");
}

function getSqlite(): SqliteDatabase {
  if (!globalThis.__opsSqliteDb) {
    const dbPath = getSqlitePath();
    if (dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    const { DatabaseSync } = require("node:sqlite") as {
      DatabaseSync: new (filename: string) => SqliteDatabase;
    };
    globalThis.__opsSqliteDb = new DatabaseSync(dbPath);
  }
  return globalThis.__opsSqliteDb;
}

function getPgPool(): import("pg").Pool {
  if (!globalThis.__opsPgPool) {
    const { Pool } = require("pg") as typeof import("pg");
    globalThis.__opsPgPool = new Pool({ connectionString: process.env.DATABASE_URL });
  }
  return globalThis.__opsPgPool;
}

function toPgPlaceholders(sql: string): string {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

export async function dbExec(sql: string): Promise<void> {
  if (getDbDriver() === "postgres") {
    await getPgPool().query(sql);
    return;
  }
  getSqlite().exec(sql);
}

export async function dbRun(sql: string, params: unknown[] = []): Promise<void> {
  if (getDbDriver() === "postgres") {
    await getPgPool().query(toPgPlaceholders(sql), params);
    return;
  }
  getSqlite().prepare(sql).run(...params);
}

export async function dbGetRow(sql: string, params: unknown[] = []): Promise<Record<string, unknown> | undefined> {
  if (getDbDriver() === "postgres") {
    const res = await getPgPool().query(toPgPlaceholders(sql), params);
    return res.rows[0];
  }
  return getSqlite().prepare(sql).get(...params);
}

export async function dbAllRows(sql: string, params: unknown[] = []): Promise<Array<Record<string, unknown>>> {
  if (getDbDriver() === "postgres") {
    const res = await getPgPool().query(toPgPlaceholders(sql), params);
    return res.rows;
  }
  return getSqlite().prepare(sql).all(...params);
}

export async function seedOpsDb(options: { reset?: boolean } = {}): Promise<Record<string, number>> {
  await dbExec(SCHEMA_SQL);

  if (!options.reset) {
    const row = await dbGetRow("SELECT COUNT(*) AS cnt FROM ops_tenants");
    const count = Number(row?.cnt ?? 0);
    if (count > 0) {
      globalThis.__opsDbInitialized = true;
      return getTableCounts();
    }
  } else {
    for (const table of ALL_TABLES) {
      await dbRun(`DELETE FROM ${table}`);
    }
  }

  const seed: OpsStoreData = createSeedData();

  for (const t of seed.tenants) {
    await dbRun(
      `INSERT INTO ops_tenants (id, user_id, plan, status, region, raw_email, masked_email, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [t.id, t.userId, t.plan, t.status, t.region, t.rawEmail, t.maskedEmail, JSON.stringify(t)]
    );
  }
  for (const d of seed.devices) {
    await dbRun(
      `INSERT INTO ops_devices (id, tenant_id, platform, pairing_status, data) VALUES (?, ?, ?, ?, ?)`,
      [d.id, d.tenantId, d.platform, d.pairingStatus, JSON.stringify(d)]
    );
  }
  for (const inc of seed.incidents) {
    await dbRun(
      `INSERT INTO ops_incidents (id, severity, status, opened_at, data) VALUES (?, ?, ?, ?, ?)`,
      [inc.id, inc.severity, inc.status, inc.openedAt, JSON.stringify(inc)]
    );
  }
  for (const ks of seed.killSwitches) {
    await dbRun(
      `INSERT INTO ops_kill_switches (key, scope, enabled, updated_at, data) VALUES (?, ?, ?, ?, ?)`,
      [ks.key, ks.scope, ks.enabled ? 1 : 0, ks.updatedAt, JSON.stringify(ks)]
    );
  }
  for (const fl of seed.flags) {
    await dbRun(
      `INSERT INTO ops_flags (key, scope, data) VALUES (?, ?, ?)`,
      [fl.key, fl.scope, JSON.stringify(fl)]
    );
  }
  for (const s of seed.sessions) {
    await dbRun(
      `INSERT INTO ops_sessions (id, tenant_id, platform, started_at, data) VALUES (?, ?, ?, ?, ?)`,
      [s.id, s.tenantId, s.platform, s.startedAt, JSON.stringify(s)]
    );
  }
  for (const a of seed.actions) {
    await dbRun(
      `INSERT INTO ops_actions (id, tenant_id, session_id, risk_level, data) VALUES (?, ?, ?, ?, ?)`,
      [a.id, a.tenantId, a.traceId, a.riskLevel, JSON.stringify(a)]
    );
  }
  for (const sq of seed.safetyQueue) {
    await dbRun(
      `INSERT INTO ops_safety_queue (id, tenant_id, risk_level, status, data) VALUES (?, ?, ?, ?, ?)`,
      [sq.id, sq.tenantId, sq.riskLevel, sq.status, JSON.stringify(sq)]
    );
  }
  for (const es of seed.evalSuites) {
    await dbRun(
      `INSERT INTO ops_eval_suites (id, gate_passed, data) VALUES (?, ?, ?)`,
      [es.id, es.gatePassed ? 1 : 0, JSON.stringify(es)]
    );
  }
  for (const mp of seed.modelPacks) {
    await dbRun(
      `INSERT INTO ops_model_packs (id, kind, status, data) VALUES (?, ?, ?, ?)`,
      [mp.id, mp.kind, mp.status, JSON.stringify(mp)]
    );
  }
  for (const rs of seed.routerSlots) {
    await dbRun(
      `INSERT INTO ops_router_slots (slot, status, data) VALUES (?, ?, ?)`,
      [rs.slot, rs.status, JSON.stringify(rs)]
    );
  }
  for (const cm of seed.compatMatrix) {
    await dbRun(
      `INSERT INTO ops_compat_matrix (id, package_id, status, data) VALUES (?, ?, ?, ?)`,
      [cm.id, cm.packageId, cm.status, JSON.stringify(cm)]
    );
  }
  for (const sub of seed.subscriptions) {
    await dbRun(
      `INSERT INTO ops_subscriptions (id, tenant_id, plan, status, data) VALUES (?, ?, ?, ?, ?)`,
      [sub.id, sub.tenantId, sub.plan, sub.status, JSON.stringify(sub)]
    );
  }
  for (const j of seed.workerJobs) {
    await dbRun(
      `INSERT INTO ops_worker_jobs (id, queue, status, started_at, data) VALUES (?, ?, ?, ?, ?)`,
      [j.id, j.queue, j.status, j.startedAt, JSON.stringify(j)]
    );
  }
  for (const au of seed.opsAudit) {
    await dbRun(
      `INSERT INTO ops_audit_log (id, ts, actor, action, data) VALUES (?, ?, ?, ?, ?)`,
      [au.id, au.ts, au.actor, au.action, JSON.stringify(au)]
    );
  }
  for (const bg of seed.breakGlassQueue) {
    await dbRun(
      `INSERT INTO ops_break_glass (id, tenant_id, status, created_at, data) VALUES (?, ?, ?, ?, ?)`,
      [bg.id, bg.tenantId, bg.status, bg.createdAt, JSON.stringify(bg)]
    );
  }
  for (const b of seed.banners) {
    await dbRun(
      `INSERT INTO ops_banners (id, created_at, data) VALUES (?, ?, ?)`,
      [b.id, b.createdAt, JSON.stringify(b)]
    );
  }
  for (const inv of seed.betaInvites) {
    await dbRun(
      `INSERT INTO ops_beta_invites (code, plan, created_at, data) VALUES (?, ?, ?, ?)`,
      [inv.code, inv.plan, inv.createdAt, JSON.stringify(inv)]
    );
  }

  await dbRun(`INSERT INTO ops_meta (key, value) VALUES (?, ?)`, [
    "statusPage",
    JSON.stringify(seed.statusPage),
  ]);
  await dbRun(`INSERT INTO ops_meta (key, value) VALUES (?, ?)`, [
    "retentionAlertCount",
    String(seed.retentionAlertCount),
  ]);

  const platforms = ["windows", "android", "ios", "macos", "web"] as const;
  const slots = ["00h", "04h", "08h", "12h", "16h", "20h"];
  for (let pIdx = 0; pIdx < platforms.length; pIdx++) {
    const platform = platforms[pIdx]!;
    const platformSessions = seed.sessions.filter((s) => s.platform === platform).length;
    const baseScale = Math.max(1, platformSessions / 20);
    for (let sIdx = 0; sIdx < slots.length; sIdx++) {
      const slot = slots[sIdx]!;
      const requests = Math.round((320 + sIdx * 110) * baseScale);
      const errors = Math.round(1 + ((pIdx + sIdx) % 4));
      await dbRun(
        `INSERT INTO ops_traffic_cells (platform, slot, requests, errors) VALUES (?, ?, ?, ?)`,
        [platform, slot, requests, errors]
      );
    }
  }

  const totalMrr = seed.subscriptions
    .filter((s) => s.status === "active" || s.status === "trialing")
    .reduce((acc, s) => acc + s.mrrUsd, 0);
  const dailyRevBase = Math.max(2500, Math.round(totalMrr * 1.15));
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  for (let i = 0; i < days.length; i++) {
    const tier2Usd = 305 + i * 18;
    const tier3Usd = 485 - i * 22;
    const revenueUsd = dailyRevBase + i * 115;
    await dbRun(
      `INSERT INTO ops_cost_series (day, sort_order, tier2_usd, tier3_usd, revenue_usd) VALUES (?, ?, ?, ?, ?)`,
      [days[i]!, i, tier2Usd, tier3Usd, revenueUsd]
    );
  }

  for (const s of seed.sessions.slice(0, 60)) {
    const evTypes = ["island.wake", "trust_gate.evaluate", "actuation.verified"] as const;
    for (let eIdx = 0; eIdx < evTypes.length; eIdx++) {
      await dbRun(
        `INSERT INTO ops_session_events (id, session_id, ts, type, size_bytes, payload) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          `${s.id}_ev_${eIdx}`,
          s.id,
          s.startedAt,
          evTypes[eIdx]!,
          128 + eIdx * 64,
          `shape(intent=${s.intentClasses[0] ?? "general"}, risk=${s.maxRiskLevel}, outcome=${s.outcome})`,
        ]
      );
    }
  }

  globalThis.__opsDbInitialized = true;
  return getTableCounts();
}

export async function ensureDbReady(): Promise<void> {
  if (!globalThis.__opsDbInitialized) {
    await seedOpsDb({ reset: false });
  }
}

export async function getTableCounts(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const t of ["ops_tenants", "ops_devices", "ops_incidents", "ops_kill_switches", "ops_flags", "ops_sessions", "ops_actions", "ops_safety_queue", "ops_eval_suites", "ops_model_packs", "ops_router_slots", "ops_compat_matrix", "ops_subscriptions", "ops_worker_jobs", "ops_audit_log", "ops_break_glass", "ops_banners", "ops_beta_invites", "ops_traffic_cells", "ops_cost_series", "ops_session_events"]) {
    const r = await dbGetRow(`SELECT COUNT(*) AS cnt FROM ${t}`);
    counts[t] = Number(r?.cnt ?? 0);
  }
  return counts;
}

export function parseJsonData<T>(row: Record<string, unknown>): T {
  return JSON.parse(String(row.data)) as T;
}

export async function dbAppendAudit(
  entry: Omit<OpsAuditEntry, "id" | "ts" | "result" | "ip_hash"> & { result?: "ok" | "denied" | "error"; ip_hash?: string }
): Promise<OpsAuditEntry> {
  await ensureDbReady();
  const full: OpsAuditEntry = {
    id: `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    ts: new Date().toISOString(),
    actor: entry.actor,
    role: entry.role,
    action: entry.action,
    target: entry.target,
    ticket: entry.ticket,
    reason: entry.reason,
    result: entry.result ?? "ok",
    ip_hash: entry.ip_hash ?? "10.42.0.1",
    diff: entry.diff,
  };
  await dbRun(
    `INSERT INTO ops_audit_log (id, ts, actor, action, data) VALUES (?, ?, ?, ?, ?)`,
    [full.id, full.ts, full.actor, full.action, JSON.stringify(full)]
  );
  return full;
}

export async function dbGetMeta<T>(key: string, fallback: T): Promise<T> {
  await ensureDbReady();
  const r = await dbGetRow(`SELECT value FROM ops_meta WHERE key = ?`, [key]);
  if (!r) return fallback;
  try {
    return JSON.parse(String(r.value)) as T;
  } catch {
    return fallback;
  }
}

export async function dbSetMeta(key: string, value: unknown): Promise<void> {
  await ensureDbReady();
  const serialized = JSON.stringify(value);
  await dbRun(
    `INSERT INTO ops_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, serialized]
  );
}

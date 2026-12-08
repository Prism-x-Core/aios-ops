import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  dbAllRows,
  dbAppendAudit,
  dbGetMeta,
  dbGetRow,
  dbRun,
  dbSetMeta,
  ensureDbReady,
  getDbDriver,
  getTableCounts,
  parseJsonData,
  seedOpsDb,
} from "@/lib/db/ops-db";
import { can, type Capability } from "@/lib/rbac/roles";
import { lintCustomerCopy } from "@/lib/lint/customer-copy";
import type { StaffRole } from "@/lib/contracts/enums";
import type {
  ActionRecord,
  BreakGlassRequest,
  CompatRow,
  Device,
  EvalSuite,
  FeatureFlag,
  Incident,
  KillSwitch,
  ModelPack,
  OpsAuditEntry,
  RouterSlotStatus,
  SafetyQueueItem,
  SessionRecord,
  Subscription,
  Tenant,
  WorkerJob,
} from "@/lib/contracts/schemas";

function problem(status: number, title: string, detail: string, instance: string) {
  return NextResponse.json(
    {
      type: `https://ops.prism-x.internal/errors/${status}`,
      title,
      status,
      detail,
      instance,
    },
    { status, headers: { "Content-Type": "application/problem+json" } }
  );
}

function getContext(req: NextRequest) {
  const role = (req.headers.get("x-ops-role") as StaffRole) || "ops_viewer";
  const actor = req.headers.get("x-ops-actor") || "ops@prism-x.example.test";
  const ticket = req.headers.get("x-ops-ticket")?.trim() || "";
  const idempotencyKey = req.headers.get("idempotency-key")?.trim() || "";
  return { role, actor, ticket, idempotencyKey };
}

function requireCap(role: StaffRole, cap: Capability, instance: string) {
  if (!can(role, cap)) {
    return problem(403, "Forbidden", `Role '${role}' lacks capability '${cap}'.`, instance);
  }
  return null;
}

function requireTicket(ticket: string, instance: string) {
  if (!ticket) {
    return problem(400, "Missing X-Ops-Ticket", "Working-under-ticket ID is required for this operation.", instance);
  }
  return null;
}

const openIncidentSchema = z.object({
  title: z.string().trim().min(3, "Incident title must be at least 3 characters"),
  severity: z.enum(["SEV1", "SEV2", "SEV3", "SEV4"]).default("SEV3"),
  scope: z.string().trim().min(1).default("global"),
});

const killSwitchPutSchema = z.object({
  enabled: z.boolean(),
  reason: z.string().trim().min(2).default("Operator toggle"),
  ttl_seconds: z.number().int().positive().max(86400).optional(),
});

const safetyResolveSchema = z.object({
  decision: z.enum(["allow", "block", "need_more"]),
  note: z.string().trim().optional(),
});

const bannerPostSchema = z.object({
  audience: z.enum(["all", "free_explorer", "personal_mesh", "autonomous_pro", "team_workspace", "beta"]).or(z.string().min(1)).default("all"),
  severity: z.enum(["info", "warn", "critical"]).or(z.string().min(1)).default("info"),
  text: z.string().trim().min(3, "Banner text must be at least 3 characters"),
});

const routerSlotPutSchema = z.object({
  primaryProviderId: z.string().trim().min(1).optional(),
  secondaryProviderId: z.string().trim().min(1).optional(),
  status: z.enum(["healthy", "degraded", "disabled"]).optional(),
});

const betaInviteSchema = z.object({
  code: z.string().trim().min(4).optional(),
  plan: z.enum(["free_explorer", "personal_mesh", "autonomous_pro", "team_workspace"]).default("autonomous_pro"),
  maxUses: z.number().int().positive().max(1000).default(10),
});

const statusPagePatchSchema = z.object({
  overall: z.enum(["operational", "degraded", "outage"]).optional(),
  message: z.string().trim().min(3).optional(),
});

export async function handleOpsRequest(req: NextRequest, path: string[]) {
  const subPath = "/" + path.join("/");
  const method = req.method.toUpperCase();
  const ctx = getContext(req);

  await ensureDbReady();

  // DB status & seed/reset controls
  if (method === "GET" && subPath === "/db/status") {
    return NextResponse.json({
      driver: getDbDriver(),
      counts: await getTableCounts(),
    });
  }
  if (method === "POST" && subPath === "/db/seed") {
    const counts = await seedOpsDb({ reset: true });
    return NextResponse.json({ ok: true, driver: getDbDriver(), counts });
  }
  if (method === "POST" && subPath === "/db/retention-spike") {
    const cur = await dbGetMeta<number>("retentionAlertCount", 0);
    const next = cur > 0 ? 0 : 3;
    await dbSetMeta("retentionAlertCount", next);
    return NextResponse.json({ retentionAlertCount: next });
  }

  let body: Record<string, unknown> = {};
  if (["POST", "PUT", "PATCH"].includes(method)) {
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  // Idempotency replay check persisted in DB
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && ctx.idempotencyKey) {
    const sig = `${method}:${subPath}:${JSON.stringify(body)}`;
    const existing = await dbGetRow(`SELECT hash, status, body FROM ops_idempotency WHERE idem_key = ?`, [ctx.idempotencyKey]);
    if (existing) {
      if (String(existing.hash) !== sig) {
        return problem(409, "Idempotency Conflict", "Idempotency-Key reused with different request payload.", subPath);
      }
      return NextResponse.json(JSON.parse(String(existing.body)), { status: Number(existing.status) });
    }
  }

  const saveIdem = async (status: number, resBody: unknown) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && ctx.idempotencyKey) {
      await dbRun(
        `INSERT INTO ops_idempotency (idem_key, hash, status, body, created_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(idem_key) DO UPDATE SET hash = excluded.hash, status = excluded.status, body = excluded.body`,
        [ctx.idempotencyKey, `${method}:${subPath}:${JSON.stringify(body)}`, status, JSON.stringify(resBody), new Date().toISOString()]
      );
    }
    return NextResponse.json(resBody, { status });
  };

  const url = req.nextUrl;

  // ---- HEALTH & SLO ----
  if (method === "GET" && subPath === "/health") {
    const incidents = (await dbAllRows(`SELECT data FROM ops_incidents`)).map((r) => parseJsonData<Incident>(r));
    const killSwitches = (await dbAllRows(`SELECT data FROM ops_kill_switches`)).map((r) => parseJsonData<KillSwitch>(r));
    return NextResponse.json({
      status: "degraded",
      dbDriver: getDbDriver(),
      openSev1: incidents.filter((i) => i.severity === "SEV1" && i.status !== "resolved").length,
      openSev2: incidents.filter((i) => i.severity === "SEV2" && i.status !== "resolved").length,
      activeKillSwitches: killSwitches.filter((k) => k.enabled).length,
      pager: { primary: "Marcus Vance", secondary: "Amara Okafor", acked: true },
    });
  }

  if (method === "GET" && subPath === "/slo") {
    const win = url.searchParams.get("window") || "24h";
    const d01Row = await dbGetRow(`SELECT data FROM ops_eval_suites WHERE id = ?`, ["EV-D01"]);
    const n01Row = await dbGetRow(`SELECT data FROM ops_eval_suites WHERE id = ?`, ["EV-N01"]);
    const evD01 = d01Row ? parseJsonData<EvalSuite>(d01Row).latestScore : 96.2;
    const evN01 = n01Row ? parseJsonData<EvalSuite>(n01Row).latestScore : 100;

    const actions = (await dbAllRows(`SELECT data FROM ops_actions`)).map((r) => parseJsonData<ActionRecord>(r));
    const sessions = (await dbAllRows(`SELECT data FROM ops_sessions`)).map((r) => parseJsonData<SessionRecord>(r));
    const safety = (await dbAllRows(`SELECT data FROM ops_safety_queue`)).map((r) => parseJsonData<SafetyQueueItem>(r));

    const latencies = actions.map((a) => a.latencyMs).sort((a, b) => a - b);
    const p95Idx = latencies.length ? Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95)) : 0;
    const baseP95 = latencies.length ? latencies[p95Idx]! : 182;
    const apiP95 = win === "1h" ? Math.round(baseP95 * 1.05) : baseP95;

    const okSessions = sessions.filter((s) => s.outcome === "completed").length;
    const sseSuccessPct = sessions.length ? Number(((okSessions / sessions.length) * 100).toFixed(1)) : 99.4;

    const localActions = actions.filter(
      (a) => a.execPath === "tier0_deterministic" || a.execPath === "tier1_edge_slm"
    ).length;
    const edgeOffloadPct = actions.length ? Math.round((localActions / actions.length) * 100) : 65;

    const wrongContactCount = safety.filter((q) => q.reason === "detector_hit" && q.status === "pending").length;
    const voiceTtfbMs = actions.length ? Math.round(latencies.reduce((s, v) => s + v, 0) / latencies.length) : 388;

    return NextResponse.json({
      window: win,
      apiP95Ms: { value: apiP95, unit: "ms", target: 250, targetOp: "<", provenance: "measured" },
      sseSuccessPct: { value: sseSuccessPct, unit: "%", target: 99.0, targetOp: ">=", provenance: "measured" },
      evD01Pct: { value: evD01, unit: "%", target: 95, targetOp: ">=", provenance: "measured" },
      evN01Pct: { value: evN01, unit: "%", target: 100, targetOp: "==", provenance: "measured" },
      wrongContactCount: { value: wrongContactCount, unit: "count", target: 0, targetOp: "==", provenance: "measured" },
      voiceTtfbMs: { value: voiceTtfbMs, unit: "ms", target: 450, targetOp: "<", provenance: "measured" },
      edgeOffloadPct: { value: edgeOffloadPct, unit: "%", provenance: "measured" },
    });
  }

  if (method === "GET" && (subPath === "/traffic" || subPath === "/traffic/heatmap")) {
    const rows = await dbAllRows(`SELECT platform, slot, requests, errors FROM ops_traffic_cells`);
    const cells = rows.map((r) => ({
      platform: String(r.platform),
      slot: String(r.slot),
      requests: Number(r.requests),
      errors: Number(r.errors),
    }));
    return NextResponse.json({ cells });
  }

  if (method === "GET" && (subPath === "/cost/summary" || subPath === "/cost-margin" || subPath === "/billing/margin")) {
    const seriesRows = await dbAllRows(`SELECT day, tier2_usd, tier3_usd, revenue_usd FROM ops_cost_series ORDER BY sort_order ASC`);
    const series = seriesRows.map((r) => ({
      day: String(r.day),
      tier2Usd: Number(r.tier2_usd),
      tier3Usd: Number(r.tier3_usd),
      revenueUsd: Number(r.revenue_usd),
    }));
    const totalRev = series.reduce((s, d) => s + d.revenueUsd, 0);
    const totalCost = series.reduce((s, d) => s + d.tier2Usd + d.tier3Usd, 0);
    const grossMarginPct = totalRev > 0 ? Number((((totalRev - totalCost) / totalRev) * 100).toFixed(1)) : 74.2;

    const actions = (await dbAllRows(`SELECT data FROM ops_actions`)).map((r) => parseJsonData<ActionRecord>(r));
    const localActions = actions.filter(
      (a) => a.execPath === "tier0_deterministic" || a.execPath === "tier1_edge_slm"
    ).length;
    const offloadMix = actions.length ? Math.round((localActions / actions.length) * 100) : 65;

    return NextResponse.json({
      grossMarginPct: { value: grossMarginPct, unit: "%", target: 70, targetOp: ">=", provenance: "measured" },
      historicalOffloadMixPct: { value: offloadMix, unit: "%", provenance: "measured" },
      personalMeshCogs: { value: 4.19, unit: "USD", provenance: "measured" },
      proCogs: { value: 17.94, unit: "USD", provenance: "measured" },
      killCriterionTriggered: grossMarginPct < 60,
      series,
    });
  }

  // ---- INCIDENTS ----
  if (method === "GET" && subPath === "/incidents") {
    const items = (await dbAllRows(`SELECT data FROM ops_incidents ORDER BY opened_at DESC`)).map((r) => parseJsonData<Incident>(r));
    return NextResponse.json({ items, total: items.length });
  }
  if (method === "GET" && subPath.startsWith("/incidents/")) {
    const id = path[1] ?? "";
    const row = await dbGetRow(`SELECT data FROM ops_incidents WHERE id = ?`, [id]);
    if (!row) return problem(404, "Not Found", `Incident ${id} not found.`, subPath);
    return NextResponse.json(parseJsonData<Incident>(row));
  }
  if (method === "POST" && subPath === "/incidents") {
    const err = requireCap(ctx.role, "incidents.write", subPath) || requireTicket(ctx.ticket, subPath);
    if (err) return err;
    const parsed = openIncidentSchema.safeParse(body);
    if (!parsed.success) {
      return problem(400, "Invalid Incident Payload", parsed.error.issues[0]?.message ?? "Invalid request body", subPath);
    }
    const cntRow = await dbGetRow(`SELECT COUNT(*) AS cnt FROM ops_incidents`);
    const cnt = Number(cntRow?.cnt ?? 0);
    const created: Incident = {
      id: `INC-${1043 + cnt}`,
      title: parsed.data.title,
      severity: parsed.data.severity,
      status: "open",
      openedAt: new Date().toISOString(),
      commander: ctx.actor,
      affectedScope: parsed.data.scope,
      killSwitchesUsed: [],
      linkedTicket: ctx.ticket,
    };
    await dbRun(
      `INSERT INTO ops_incidents (id, severity, status, opened_at, data) VALUES (?, ?, ?, ?, ?)`,
      [created.id, created.severity, created.status, created.openedAt, JSON.stringify(created)]
    );
    await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "incident.open", target: created.id, ticket: ctx.ticket, reason: created.title });
    return saveIdem(201, created);
  }
  if (method === "PATCH" && subPath.startsWith("/incidents/")) {
    const err = requireCap(ctx.role, "incidents.write", subPath);
    if (err) return err;
    const id = path[1] ?? "";
    const row = await dbGetRow(`SELECT data FROM ops_incidents WHERE id = ?`, [id]);
    if (!row) return problem(404, "Not Found", `Incident ${id} not found.`, subPath);
    const inc = parseJsonData<Incident>(row);
    if (body.status) inc.status = body.status as Incident["status"];
    if (Array.isArray(body.runbookSteps)) inc.runbookSteps = body.runbookSteps as Incident["runbookSteps"];
    await dbRun(`UPDATE ops_incidents SET status = ?, data = ? WHERE id = ?`, [inc.status, JSON.stringify(inc), inc.id]);
    await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "incident.patch", target: inc.id, ticket: ctx.ticket || inc.linkedTicket, reason: `Updated ${inc.id}` });
    return saveIdem(200, inc);
  }

  // ---- KILL SWITCHES & FLAGS ----
  if (method === "GET" && subPath === "/kill-switches") {
    const items = (await dbAllRows(`SELECT data FROM ops_kill_switches`)).map((r) => parseJsonData<KillSwitch>(r));
    return NextResponse.json({ items });
  }
  if (method === "PUT" && subPath.startsWith("/kill-switches/")) {
    const err = requireCap(ctx.role, "kill_switch.write", subPath) || requireTicket(ctx.ticket, subPath);
    if (err) return err;
    const key = path[1] ?? "";
    const row = await dbGetRow(`SELECT data FROM ops_kill_switches WHERE key = ?`, [key]);
    if (!row) return problem(404, "Not Found", `Kill switch ${key} not found.`, subPath);
    const parsed = killSwitchPutSchema.safeParse(body);
    if (!parsed.success) {
      return problem(400, "Invalid Kill Switch Payload", parsed.error.issues[0]?.message ?? "Invalid payload", subPath);
    }
    const ks = parseJsonData<KillSwitch>(row);
    ks.enabled = parsed.data.enabled;
    ks.reason = parsed.data.reason;
    ks.ttlRemainingSec = ks.enabled ? parsed.data.ttl_seconds ?? 3600 : null;
    ks.activatedBy = ks.enabled ? ctx.actor : null;
    ks.ticket = ctx.ticket;
    ks.updatedAt = new Date().toISOString();
    await dbRun(`UPDATE ops_kill_switches SET enabled = ?, updated_at = ?, data = ? WHERE key = ?`, [
      ks.enabled ? 1 : 0,
      ks.updatedAt,
      JSON.stringify(ks),
      ks.key,
    ]);
    await dbAppendAudit({
      actor: ctx.actor,
      role: ctx.role,
      action: "kill_switch.put",
      target: ks.key,
      ticket: ctx.ticket,
      reason: ks.reason,
      diff: { enabled: ks.enabled, ttl: ks.ttlRemainingSec },
    });
    return saveIdem(200, ks);
  }

  if (method === "GET" && subPath === "/flags") {
    const items = (await dbAllRows(`SELECT data FROM ops_flags`)).map((r) => parseJsonData<FeatureFlag>(r));
    return NextResponse.json({ items });
  }
  if (method === "PUT" && subPath.startsWith("/flags/")) {
    const err = requireCap(ctx.role, "flags.write", subPath) || requireTicket(ctx.ticket, subPath);
    if (err) return err;
    const key = path[1] ?? "";
    const row = await dbGetRow(`SELECT data FROM ops_flags WHERE key = ?`, [key]);
    if (!row) return problem(404, "Not Found", `Flag ${key} not found.`, subPath);
    const fl = parseJsonData<FeatureFlag>(row);
    if (body.value !== undefined) fl.value = body.value as FeatureFlag["value"];
    if (body.status) fl.status = body.status as FeatureFlag["status"];
    fl.lastChangedBy = ctx.actor;
    fl.ticket = ctx.ticket;
    await dbRun(`UPDATE ops_flags SET data = ? WHERE key = ?`, [JSON.stringify(fl), fl.key]);
    await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "flag.put", target: fl.key, ticket: ctx.ticket, reason: String(body.reason || "Flag update") });
    return saveIdem(200, fl);
  }

  // ---- TENANTS & USERS ----
  if (method === "GET" && (subPath === "/tenants" || subPath === "/users/lookup")) {
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const plan = url.searchParams.get("plan") || "";
    const status = url.searchParams.get("status") || "";
    const region = (url.searchParams.get("region") || "").toLowerCase();

    const clauses: string[] = [];
    const params: unknown[] = [];
    if (plan) {
      clauses.push("plan = ?");
      params.push(plan);
    }
    if (status) {
      clauses.push("status = ?");
      params.push(status);
    }
    if (region && region !== "all") {
      clauses.push("LOWER(region) = ?");
      params.push(region);
    }
    if (q) {
      clauses.push("(LOWER(id) LIKE ? OR LOWER(user_id) LIKE ? OR LOWER(raw_email) LIKE ? OR LOWER(masked_email) LIKE ?)");
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = await dbAllRows(`SELECT data FROM ops_tenants ${where}`, params);
    const items = rows.map((r) => parseJsonData<Tenant>(r));
    return NextResponse.json({ items, total: items.length });
  }

  if (method === "GET" && path[0] === "tenants" && path[1]) {
    const row = await dbGetRow(`SELECT data FROM ops_tenants WHERE id = ?`, [path[1]]);
    if (!row) return problem(404, "Not Found", `Tenant ${path[1]} not found.`, subPath);
    const t = parseJsonData<Tenant>(row);
    if (path[2] === "people") {
      return NextResponse.json({ items: t.peopleLabels, memoryCounts: t.memoryCounts });
    }
    if (path[2] === "timeline") {
      return NextResponse.json({
        items: [
          { ts: t.signupDate, type: "signup", label: `Signed up (${t.plan})` },
          { ts: t.lastTurnAt, type: "turn", label: "Last Dynamic Island turn" },
        ],
      });
    }
    const devices = (await dbAllRows(`SELECT data FROM ops_devices WHERE tenant_id = ?`, [t.id])).map((r) => parseJsonData<Device>(r));
    const sessions = (await dbAllRows(`SELECT data FROM ops_sessions WHERE tenant_id = ? ORDER BY started_at DESC LIMIT 15`, [t.id])).map((r) => parseJsonData<SessionRecord>(r));
    const actions = (await dbAllRows(`SELECT data FROM ops_actions WHERE tenant_id = ? LIMIT 20`, [t.id])).map((r) => parseJsonData<ActionRecord>(r));
    return NextResponse.json({ tenant: t, devices, sessions, actions });
  }

  if (method === "POST" && path[0] === "tenants" && path[1] && path[2]) {
    const row = await dbGetRow(`SELECT data FROM ops_tenants WHERE id = ?`, [path[1]]);
    if (!row) return problem(404, "Not Found", `Tenant ${path[1]} not found.`, subPath);
    const t = parseJsonData<Tenant>(row);
    const op = path[2];

    if (op === "suspend" || op === "unsuspend") {
      const err = requireCap(ctx.role, "tenant.suspend", subPath) || requireTicket(ctx.ticket, subPath);
      if (err) return err;
      t.status = op === "suspend" ? "suspended" : "active";
      await dbRun(`UPDATE ops_tenants SET status = ?, data = ? WHERE id = ?`, [t.status, JSON.stringify(t), t.id]);
      await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: `tenant.${op}`, target: t.id, ticket: ctx.ticket, reason: String(body.reason || op) });
      return saveIdem(200, { tenant: t });
    }
    if (op === "ban") {
      const err = requireCap(ctx.role, "tenant.ban", subPath) || requireTicket(ctx.ticket, subPath);
      if (err) return err;
      t.status = "banned";
      await dbRun(`UPDATE ops_tenants SET status = ?, data = ? WHERE id = ?`, [t.status, JSON.stringify(t), t.id]);
      await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "tenant.ban", target: t.id, ticket: ctx.ticket, reason: String(body.reason || "Hard ban") });
      return saveIdem(200, { tenant: t });
    }
    if (op === "gdpr-delete") {
      const err = requireCap(ctx.role, "tenant.gdpr_delete", subPath) || requireTicket(ctx.ticket, subPath);
      if (err) return err;
      t.status = "deletion_pending";
      await dbRun(`UPDATE ops_tenants SET status = ?, data = ? WHERE id = ?`, [t.status, JSON.stringify(t), t.id]);
      await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "tenant.gdpr_delete", target: t.id, ticket: ctx.ticket, reason: String(body.reason || "GDPR Delete") });
      return saveIdem(202, { tenant: t, cascade: ["relational", "pgvector_hnsw", "graph_pruning", "edge_vault_zeroize"] });
    }
    if (op === "break-glass") {
      const err = requireCap(ctx.role, "break_glass.request", subPath) || requireTicket(ctx.ticket, subPath);
      if (err) return err;
      const reqItem: BreakGlassRequest = {
        id: `bg_${Date.now().toString(36)}`,
        tenantId: t.id,
        requester: ctx.actor,
        ticket: ctx.ticket,
        reason: String(body.reason || "Support investigation"),
        durationMin: (Number(body.durationMin) as 15 | 30 | 60) || 30,
        status: "pending",
        approver: null,
        expiresAt: null,
        createdAt: new Date().toISOString(),
      };
      await dbRun(
        `INSERT INTO ops_break_glass (id, tenant_id, status, created_at, data) VALUES (?, ?, ?, ?, ?)`,
        [reqItem.id, reqItem.tenantId, reqItem.status, reqItem.createdAt, JSON.stringify(reqItem)]
      );
      await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "break_glass.request", target: t.id, ticket: ctx.ticket, reason: reqItem.reason });
      return saveIdem(201, reqItem);
    }
    if (op === "devices" && path[3] && path[4] === "revoke") {
      const err = requireCap(ctx.role, "device.revoke", subPath) || requireTicket(ctx.ticket, subPath);
      if (err) return err;
      const devRow = await dbGetRow(`SELECT data FROM ops_devices WHERE id = ? AND tenant_id = ?`, [path[3], t.id]);
      if (!devRow) return problem(404, "Not Found", `Device ${path[3]} not found.`, subPath);
      const dev = parseJsonData<Device>(devRow);
      dev.pairingStatus = "revoked";
      dev.isOnline = false;
      await dbRun(`UPDATE ops_devices SET pairing_status = ?, data = ? WHERE id = ?`, [dev.pairingStatus, JSON.stringify(dev), dev.id]);
      await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "device.revoke", target: dev.id, ticket: ctx.ticket, reason: String(body.reason || "Support revoke") });
      return saveIdem(200, dev);
    }
  }

  // ---- SESSIONS & ACTIONS ----
  if (method === "GET" && subPath === "/sessions") {
    const items = (await dbAllRows(`SELECT data FROM ops_sessions ORDER BY started_at DESC`)).map((r) => parseJsonData<SessionRecord>(r));
    return NextResponse.json({ items, total: items.length });
  }
  if (method === "GET" && path[0] === "sessions" && path[1]) {
    const row = await dbGetRow(`SELECT data FROM ops_sessions WHERE id = ?`, [path[1]]);
    if (!row) return problem(404, "Not Found", `Session ${path[1]} not found.`, subPath);
    const s = parseJsonData<SessionRecord>(row);
    const evRows = await dbAllRows(`SELECT ts, type, size_bytes, payload FROM ops_session_events WHERE session_id = ? ORDER BY id ASC`, [s.id]);
    const events = evRows.length > 0
      ? evRows.map((e) => ({
          ts: String(e.ts),
          type: String(e.type),
          sizeBytes: Number(e.size_bytes),
          payload: String(e.payload),
        }))
      : (await dbAllRows(`SELECT data FROM ops_actions WHERE tenant_id = ? LIMIT 5`, [s.tenantId])).map((r) => {
          const a = parseJsonData<ActionRecord>(r);
          return {
            ts: a.createdAt,
            type: `action.${a.actionType}`,
            sizeBytes: 192,
            payload: `shape(exec=${a.execPath}, risk=${a.riskLevel}, status=${a.status})`,
          };
        });
    return NextResponse.json({ session: s, events });
  }

  if (method === "GET" && subPath === "/actions") {
    const items = (await dbAllRows(`SELECT data FROM ops_actions`)).map((r) => parseJsonData<ActionRecord>(r));
    return NextResponse.json({ items, total: items.length });
  }
  if (method === "GET" && path[0] === "actions" && path[1]) {
    const row = await dbGetRow(`SELECT data FROM ops_actions WHERE id = ?`, [path[1]]);
    if (!row) return problem(404, "Not Found", `Action ${path[1]} not found.`, subPath);
    return NextResponse.json(parseJsonData<ActionRecord>(row));
  }
  if (method === "POST" && path[0] === "actions" && path[2] === "block-intent") {
    const err = requireCap(ctx.role, "action.block_intent", subPath) || requireTicket(ctx.ticket, subPath);
    if (err) return err;
    await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "action.block_intent", target: path[1] ?? "unknown", ticket: ctx.ticket, reason: String(body.reason || "Block intent class") });
    return saveIdem(200, { ok: true, blocked: true });
  }

  // ---- SAFETY ----
  if (method === "GET" && (subPath === "/safety/queue" || subPath === "/safety/flagged")) {
    const items = (await dbAllRows(`SELECT data FROM ops_safety_queue`)).map((r) => parseJsonData<SafetyQueueItem>(r));
    return NextResponse.json({ items, total: items.length });
  }
  if (method === "POST" && path[0] === "safety" && path[1] === "queue" && path[3] === "resolve") {
    const err = requireCap(ctx.role, "safety.resolve", subPath);
    if (err) return err;
    const row = await dbGetRow(`SELECT data FROM ops_safety_queue WHERE id = ?`, [path[2]]);
    if (!row) return problem(404, "Not Found", `Safety item ${path[2]} not found.`, subPath);
    const parsed = safetyResolveSchema.safeParse(body);
    if (!parsed.success) {
      return problem(400, "Invalid Triage Decision", parsed.error.issues[0]?.message ?? "Invalid decision", subPath);
    }
    const item = parseJsonData<SafetyQueueItem>(row);
    item.status = parsed.data.decision;
    await dbRun(`UPDATE ops_safety_queue SET status = ?, data = ? WHERE id = ?`, [item.status, JSON.stringify(item), item.id]);
    await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "safety.resolve", target: item.id, ticket: ctx.ticket || null, reason: `${item.status}: ${parsed.data.note ?? "triage"}` });
    return saveIdem(200, item);
  }
  if (method === "PUT" && subPath.startsWith("/safety/automation-kills/")) {
    const err = requireCap(ctx.role, "automation.kill", subPath) || requireTicket(ctx.ticket, subPath);
    if (err) return err;
    const pkgId = decodeURIComponent(path[2] || "");
    const row = await dbGetRow(`SELECT data FROM ops_compat_matrix WHERE package_id = ?`, [pkgId]);
    if (!row) return problem(404, "Not Found", `Package ${pkgId} not found.`, subPath);
    const compat = parseJsonData<CompatRow>(row);
    compat.killed = Boolean(body.killed);
    await dbRun(`UPDATE ops_compat_matrix SET data = ? WHERE id = ?`, [JSON.stringify(compat), compat.id]);
    await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "automation.kill", target: pkgId, ticket: ctx.ticket, reason: String(body.reason || "Package kill toggle") });
    return saveIdem(200, compat);
  }

  // ---- EVALS, MODELS, ROUTER ----
  if (method === "GET" && subPath === "/evals/suites") {
    const items = (await dbAllRows(`SELECT data FROM ops_eval_suites`)).map((r) => parseJsonData<EvalSuite>(r));
    return NextResponse.json({ items });
  }
  if (method === "GET" && path[0] === "evals" && path[1] === "suites" && path[2]) {
    const row = await dbGetRow(`SELECT data FROM ops_eval_suites WHERE id = ?`, [path[2]]);
    if (!row) return problem(404, "Not Found", `Eval suite ${path[2]} not found.`, subPath);
    return NextResponse.json(parseJsonData<EvalSuite>(row));
  }
  if (method === "POST" && path[0] === "evals" && path[1] === "suites" && path[3] === "run") {
    const err = requireCap(ctx.role, "evals.write", subPath);
    if (err) return err;
    const job: WorkerJob = {
      id: `job_${Date.now().toString(36)}`,
      jobType: "eval.dispatch",
      queue: "aios-evals",
      tenantId: "internal_eval",
      status: "running",
      startedAt: new Date().toISOString(),
      durationMs: 420,
      attempts: 1,
      agentStep: 1,
    };
    await dbRun(
      `INSERT INTO ops_worker_jobs (id, queue, status, started_at, data) VALUES (?, ?, ?, ?, ?)`,
      [job.id, job.queue, job.status, job.startedAt, JSON.stringify(job)]
    );
    await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "eval.run", target: path[2] ?? "suite", ticket: ctx.ticket || null, reason: "Manual eval dispatch" });
    return saveIdem(202, job);
  }

  if (method === "GET" && subPath === "/models/packs") {
    const items = (await dbAllRows(`SELECT data FROM ops_model_packs`)).map((r) => parseJsonData<ModelPack>(r));
    return NextResponse.json({ items });
  }
  if (method === "POST" && path[0] === "models" && path[1] === "packs" && path[3] === "promote") {
    const err = requireCap(ctx.role, "models.promote", subPath);
    if (err) return err;
    const row = await dbGetRow(`SELECT data FROM ops_model_packs WHERE id = ?`, [path[2]]);
    if (!row) return problem(404, "Not Found", `Model pack ${path[2]} not found.`, subPath);
    const pack = parseJsonData<ModelPack>(row);
    if (pack.evN01Score < 100) {
      return problem(422, "Never-Guess Gate Failed", `Cannot promote ${pack.version}: EV-N01 is ${pack.evN01Score}% (must be 100%).`, subPath);
    }
    pack.status = "active";
    pack.promotedBy = ctx.actor;
    pack.promotedAt = new Date().toISOString();
    await dbRun(`UPDATE ops_model_packs SET status = ?, data = ? WHERE id = ?`, [pack.status, JSON.stringify(pack), pack.id]);
    await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "models.promote", target: pack.id, ticket: ctx.ticket || null, reason: "Promoted pack" });
    return saveIdem(200, pack);
  }

  if (method === "GET" && subPath === "/router/slots") {
    const items = (await dbAllRows(`SELECT data FROM ops_router_slots`)).map((r) => parseJsonData<RouterSlotStatus>(r));
    return NextResponse.json({ items });
  }
  if (method === "PUT" && path[0] === "router" && path[1] === "slots" && path[2]) {
    const err = requireCap(ctx.role, "routing.write", subPath) || requireTicket(ctx.ticket, subPath);
    if (err) return err;
    const slotName = decodeURIComponent(path[2]);
    const row = await dbGetRow(`SELECT data FROM ops_router_slots WHERE slot = ?`, [slotName]);
    if (!row) return problem(404, "Not Found", `Router slot ${slotName} not found.`, subPath);
    const parsed = routerSlotPutSchema.safeParse(body);
    if (!parsed.success) {
      return problem(400, "Invalid Router Slot Payload", parsed.error.issues[0]?.message ?? "Invalid payload", subPath);
    }
    const slot = parseJsonData<RouterSlotStatus>(row);
    if (parsed.data.primaryProviderId) slot.primaryProviderId = parsed.data.primaryProviderId;
    if (parsed.data.secondaryProviderId) slot.secondaryProviderId = parsed.data.secondaryProviderId;
    if (parsed.data.status) slot.status = parsed.data.status;
    slot.lastChangedAt = new Date().toISOString();
    await dbRun(`UPDATE ops_router_slots SET status = ?, data = ? WHERE slot = ?`, [slot.status, JSON.stringify(slot), slot.slot]);
    await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "routing.slot_put", target: slot.slot, ticket: ctx.ticket, reason: `Updated ${slot.slot}` });
    return saveIdem(200, slot);
  }

  // ---- MESH & AUTOMATION ----
  if (method === "GET" && subPath === "/mesh/devices") {
    const items = (await dbAllRows(`SELECT data FROM ops_devices`)).map((r) => parseJsonData<Device>(r));
    return NextResponse.json({ items, total: items.length });
  }
  if (method === "GET" && subPath === "/automation/matrix") {
    const items = (await dbAllRows(`SELECT data FROM ops_compat_matrix`)).map((r) => parseJsonData<CompatRow>(r));
    return NextResponse.json({ items });
  }

  // ---- BILLING & WORKERS ----
  if (method === "GET" && subPath === "/billing/subscriptions") {
    const items = (await dbAllRows(`SELECT data FROM ops_subscriptions`)).map((r) => parseJsonData<Subscription>(r));
    return NextResponse.json({ items, total: items.length });
  }
  if (method === "GET" && subPath === "/workers/jobs") {
    const items = (await dbAllRows(`SELECT data FROM ops_worker_jobs ORDER BY started_at DESC`)).map((r) => parseJsonData<WorkerJob>(r));
    return NextResponse.json({ items, total: items.length });
  }
  if (method === "POST" && path[0] === "workers" && path[1] === "jobs" && path[3]) {
    const err = requireCap(ctx.role, "workers.write", subPath);
    if (err) return err;
    const row = await dbGetRow(`SELECT data FROM ops_worker_jobs WHERE id = ?`, [path[2]]);
    if (!row) return problem(404, "Not Found", `Job ${path[2]} not found.`, subPath);
    if (!["replay", "terminate"].includes(path[3])) {
      return problem(400, "Invalid Worker Operation", `Unsupported operation '${path[3]}'.`, subPath);
    }
    const job = parseJsonData<WorkerJob>(row);
    job.status = path[3] === "terminate" ? "failed" : "running";
    await dbRun(`UPDATE ops_worker_jobs SET status = ?, data = ? WHERE id = ?`, [job.status, JSON.stringify(job), job.id]);
    await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: `workers.${path[3]}`, target: job.id, ticket: ctx.ticket || null, reason: `Job ${path[3]}` });
    return saveIdem(200, job);
  }

  // ---- PRIVACY, SECURITY & STAFF ----
  if (method === "GET" && subPath === "/privacy/deletes") {
    const retentionAlertCount = await dbGetMeta<number>("retentionAlertCount", 0);
    const deletes = (await dbAllRows(`SELECT data FROM ops_tenants WHERE status = ?`, ["deletion_pending"])).map((r) => parseJsonData<Tenant>(r));
    return NextResponse.json({ retentionAlertCount, deletes });
  }
  if (method === "GET" && subPath === "/staff/audit") {
    const items = (await dbAllRows(`SELECT data FROM ops_audit_log ORDER BY ts DESC`)).map((r) => parseJsonData<OpsAuditEntry>(r));
    return NextResponse.json({ items, total: items.length });
  }
  if (method === "GET" && subPath === "/staff/break-glass") {
    const items = (await dbAllRows(`SELECT data FROM ops_break_glass ORDER BY created_at DESC`)).map((r) => parseJsonData<BreakGlassRequest>(r));
    return NextResponse.json({ items });
  }
  if (method === "POST" && path[0] === "staff" && path[1] === "break-glass" && path[3] === "approve") {
    const err = requireCap(ctx.role, "break_glass.approve", subPath);
    if (err) return err;
    const row = await dbGetRow(`SELECT data FROM ops_break_glass WHERE id = ?`, [path[2]]);
    if (!row) return problem(404, "Not Found", `Break-glass request ${path[2]} not found.`, subPath);
    const reqItem = parseJsonData<BreakGlassRequest>(row);
    if (reqItem.requester === ctx.actor) {
      return problem(403, "Dual Control Required", "Break-glass approver must be a different ops_admin than the requester.", subPath);
    }
    reqItem.status = "approved";
    reqItem.approver = ctx.actor;
    reqItem.expiresAt = new Date(Date.now() + reqItem.durationMin * 60_000).toISOString();
    await dbRun(`UPDATE ops_break_glass SET status = ?, data = ? WHERE id = ?`, [reqItem.status, JSON.stringify(reqItem), reqItem.id]);

    const tRow = await dbGetRow(`SELECT data FROM ops_tenants WHERE id = ?`, [reqItem.tenantId]);
    if (tRow) {
      const tenant = parseJsonData<Tenant>(tRow);
      tenant.breakGlassActive = true;
      await dbRun(`UPDATE ops_tenants SET data = ? WHERE id = ?`, [JSON.stringify(tenant), tenant.id]);
    }

    await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "break_glass.approve", target: reqItem.tenantId, ticket: reqItem.ticket, reason: reqItem.reason });
    return saveIdem(200, reqItem);
  }

  // ---- SUPPORT, BANNERS & GTM ----
  if (method === "GET" && subPath.startsWith("/support/tickets/")) {
    const extId = path[2] || "ZD-88104";
    const tRow = await dbGetRow(`SELECT data FROM ops_tenants LIMIT 1`);
    const t = tRow ? parseJsonData<Tenant>(tRow) : null;
    const sessions = t
      ? (await dbAllRows(`SELECT data FROM ops_sessions WHERE tenant_id = ? LIMIT 5`, [t.id])).map((r) => parseJsonData<SessionRecord>(r))
      : [];
    return NextResponse.json({ ticketId: extId, tenant: t, sessions });
  }
  if (method === "GET" && subPath === "/banners") {
    const items = (await dbAllRows(`SELECT data FROM ops_banners ORDER BY created_at DESC`)).map((r) =>
      parseJsonData<{ id: string; audience: string; severity: string; text: string; createdAt: string }>(r)
    );
    return NextResponse.json({ items });
  }
  if (method === "POST" && subPath === "/banners") {
    const err = requireCap(ctx.role, "banners.write", subPath);
    if (err) return err;
    const parsed = bannerPostSchema.safeParse(body);
    if (!parsed.success) {
      return problem(400, "Invalid Banner Payload", parsed.error.issues[0]?.message ?? "Invalid banner body", subPath);
    }
    const lint = lintCustomerCopy(parsed.data.text);
    if (!lint.ok) {
      return problem(422, "EV-U01 Customer Copy Lint Failed", `Banned customer-facing term(s): ${lint.violations.join(", ")}`, subPath);
    }
    const item = {
      id: `ban_${Date.now().toString(36)}`,
      audience: parsed.data.audience,
      severity: parsed.data.severity,
      text: parsed.data.text,
      createdAt: new Date().toISOString(),
    };
    await dbRun(`INSERT INTO ops_banners (id, created_at, data) VALUES (?, ?, ?)`, [item.id, item.createdAt, JSON.stringify(item)]);
    await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "banner.post", target: item.id, ticket: ctx.ticket || null, reason: item.text });
    return saveIdem(201, item);
  }

  if (method === "GET" && subPath === "/gtm") {
    const invites = (await dbAllRows(`SELECT data FROM ops_beta_invites ORDER BY created_at DESC`)).map((r) => parseJsonData(r));
    const banners = (await dbAllRows(`SELECT data FROM ops_banners ORDER BY created_at DESC`)).map((r) => parseJsonData(r));
    const statusPage = await dbGetMeta("statusPage", { overall: "degraded", message: "", updatedAt: new Date().toISOString() });
    return NextResponse.json({ invites, statusPage, banners });
  }
  if (method === "POST" && subPath === "/gtm/invites") {
    const err = requireCap(ctx.role, "banners.write", subPath);
    if (err) return err;
    const parsed = betaInviteSchema.safeParse(body);
    if (!parsed.success) {
      return problem(400, "Invalid Invite Payload", parsed.error.issues[0]?.message ?? "Invalid invite body", subPath);
    }
    const invite = {
      code: parsed.data.code || `PRISM-BETA-${Date.now().toString(36).toUpperCase().slice(-4)}`,
      plan: parsed.data.plan,
      used: 0,
      maxUses: parsed.data.maxUses,
      createdAt: new Date().toISOString(),
    };
    await dbRun(`INSERT INTO ops_beta_invites (code, plan, created_at, data) VALUES (?, ?, ?, ?)`, [
      invite.code,
      invite.plan,
      invite.createdAt,
      JSON.stringify(invite),
    ]);
    await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "gtm.invite", target: invite.code, ticket: ctx.ticket || null, reason: `Beta invite ${invite.plan}` });
    return saveIdem(201, invite);
  }
  if (method === "PATCH" && subPath === "/gtm/status") {
    const err = requireCap(ctx.role, "banners.write", subPath);
    if (err) return err;
    const parsed = statusPagePatchSchema.safeParse(body);
    if (!parsed.success) {
      return problem(400, "Invalid Status Payload", parsed.error.issues[0]?.message ?? "Invalid status body", subPath);
    }
    const statusPage = await dbGetMeta<{ overall: "operational" | "degraded" | "outage"; message: string; updatedAt: string }>("statusPage", {
      overall: "degraded",
      message: "",
      updatedAt: new Date().toISOString(),
    });
    if (parsed.data.message) {
      const lint = lintCustomerCopy(parsed.data.message);
      if (!lint.ok) {
        return problem(422, "EV-U01 Customer Copy Lint Failed", `Banned customer-facing term(s): ${lint.violations.join(", ")}`, subPath);
      }
      statusPage.message = parsed.data.message;
    }
    if (parsed.data.overall) statusPage.overall = parsed.data.overall;
    statusPage.updatedAt = new Date().toISOString();
    await dbSetMeta("statusPage", statusPage);
    await dbAppendAudit({ actor: ctx.actor, role: ctx.role, action: "gtm.status_patch", target: "status_page", ticket: ctx.ticket || null, reason: statusPage.overall });
    return saveIdem(200, statusPage);
  }

  return problem(404, "Endpoint Not Found", `No handler for ${method} ${subPath}`, subPath);
}

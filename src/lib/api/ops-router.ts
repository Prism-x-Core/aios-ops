import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStore, resetStore, getIdempotencyMap, appendOpsAudit } from "@/lib/api/mock/store";
import { can, type Capability } from "@/lib/rbac/roles";
import { lintCustomerCopy } from "@/lib/lint/customer-copy";
import type { StaffRole } from "@/lib/contracts/enums";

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
  const mockForce = req.headers.get("x-mock-force") || "";
  return { role, actor, ticket, idempotencyKey, mockForce };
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

  const isTestEnv = process.env.NODE_ENV === "test" || process.env.VITEST === "true";
  if (!isTestEnv) {
    const delay = ctx.mockForce === "slow" ? 1400 : 60 + (subPath.length % 4) * 25;
    await new Promise((r) => setTimeout(r, delay));
  }

  if (ctx.mockForce === "error") {
    return problem(503, "Simulated Upstream Error", "Dev Mock Toolbar forced error mode.", subPath);
  }

  // Dev Mock Toolbar special control endpoints
  if (method === "POST" && subPath === "/__mock/reset") {
    resetStore();
    return NextResponse.json({ ok: true });
  }
  if (method === "POST" && subPath === "/__mock/retention-spike") {
    const store = getStore();
    store.retentionAlertCount = store.retentionAlertCount > 0 ? 0 : 3;
    return NextResponse.json({ retentionAlertCount: store.retentionAlertCount });
  }

  let body: Record<string, unknown> = {};
  if (["POST", "PUT", "PATCH"].includes(method)) {
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  // Idempotency replay check for mutations
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && ctx.idempotencyKey) {
    const idem = getIdempotencyMap();
    const sig = `${method}:${subPath}:${JSON.stringify(body)}`;
    const existing = idem.get(ctx.idempotencyKey);
    if (existing) {
      if (existing.hash !== sig) {
        return problem(409, "Idempotency Conflict", "Idempotency-Key reused with different request payload.", subPath);
      }
      return NextResponse.json(existing.body, { status: existing.status });
    }
  }

  const saveIdem = (status: number, resBody: unknown) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && ctx.idempotencyKey) {
      getIdempotencyMap().set(ctx.idempotencyKey, {
        hash: `${method}:${subPath}:${JSON.stringify(body)}`,
        status,
        body: resBody,
      });
    }
    return NextResponse.json(resBody, { status });
  };

  const store = getStore();
  const url = req.nextUrl;

  if (ctx.mockForce === "empty" && method === "GET") {
    return NextResponse.json({ items: [], total: 0 });
  }

  // ---- HEALTH & SLO ----
  if (method === "GET" && subPath === "/health") {
    return NextResponse.json({
      status: "degraded",
      openSev1: store.incidents.filter((i) => i.severity === "SEV1" && i.status !== "resolved").length,
      openSev2: store.incidents.filter((i) => i.severity === "SEV2" && i.status !== "resolved").length,
      activeKillSwitches: store.killSwitches.filter((k) => k.enabled).length,
      pager: { primary: "Marcus Vance", secondary: "Amara Okafor", acked: true },
    });
  }

  if (method === "GET" && subPath === "/slo") {
    const win = url.searchParams.get("window") || "24h";
    const evD01 = store.evalSuites.find((s) => s.id === "EV-D01")?.latestScore ?? 96.2;
    const evN01 = store.evalSuites.find((s) => s.id === "EV-N01")?.latestScore ?? 100;
    return NextResponse.json({
      window: win,
      apiP95Ms: { value: win === "1h" ? 194 : 182, unit: "ms", target: 250, targetOp: "<", provenance: "mock" },
      sseSuccessPct: { value: 99.4, unit: "%", target: 99.0, targetOp: ">=", provenance: "mock" },
      evD01Pct: { value: evD01, unit: "%", target: 95, targetOp: ">=", provenance: "mock" },
      evN01Pct: { value: evN01, unit: "%", target: 100, targetOp: "==", provenance: "mock" },
      wrongContactCount: { value: 0, unit: "count", target: 0, targetOp: "==", provenance: "mock" },
      voiceTtfbMs: { value: 388, unit: "ms", target: 450, targetOp: "<", provenance: "mock" },
      edgeOffloadPct: { value: 65, unit: "%", provenance: "illustrative" },
    });
  }

  if (method === "GET" && (subPath === "/traffic" || subPath === "/traffic/heatmap")) {
    const platforms = ["windows", "android", "ios", "macos", "web"] as const;
    const slots = ["00h", "04h", "08h", "12h", "16h", "20h"];
    const cells = platforms.flatMap((platform, pIdx) =>
      slots.map((slot, sIdx) => ({
        platform,
        slot,
        requests: Math.round((420 + sIdx * 160) * (platform === "windows" ? 2.1 : 1.0 - pIdx * 0.12)),
        errors: Math.round(2 + ((pIdx + sIdx) % 4)),
      }))
    );
    return NextResponse.json({ cells });
  }

  if (method === "GET" && (subPath === "/cost/summary" || subPath === "/cost-margin" || subPath === "/billing/margin")) {
    return NextResponse.json({
      grossMarginPct: { value: 74.2, unit: "%", target: 70, targetOp: ">=", provenance: "mock" },
      historicalOffloadMixPct: { value: 65, unit: "%", provenance: "illustrative" },
      personalMeshCogs: { value: 4.19, unit: "USD", provenance: "illustrative" },
      proCogs: { value: 17.94, unit: "USD", provenance: "illustrative" },
      killCriterionTriggered: false,
      series: [
        { day: "Mon", tier2Usd: 310, tier3Usd: 490, revenueUsd: 3100 },
        { day: "Tue", tier2Usd: 340, tier3Usd: 520, revenueUsd: 3250 },
        { day: "Wed", tier2Usd: 325, tier3Usd: 460, revenueUsd: 3320 },
        { day: "Thu", tier2Usd: 360, tier3Usd: 410, revenueUsd: 3410 },
        { day: "Fri", tier2Usd: 380, tier3Usd: 395, revenueUsd: 3560 },
      ],
    });
  }

  // ---- INCIDENTS ----
  if (method === "GET" && subPath === "/incidents") {
    return NextResponse.json({ items: store.incidents, total: store.incidents.length });
  }
  if (method === "GET" && subPath.startsWith("/incidents/")) {
    const id = path[1];
    const inc = store.incidents.find((i) => i.id === id);
    if (!inc) return problem(404, "Not Found", `Incident ${id} not found.`, subPath);
    return NextResponse.json(inc);
  }
  if (method === "POST" && subPath === "/incidents") {
    const err = requireCap(ctx.role, "incidents.write", subPath) || requireTicket(ctx.ticket, subPath);
    if (err) return err;
    const parsed = openIncidentSchema.safeParse(body);
    if (!parsed.success) {
      return problem(400, "Invalid Incident Payload", parsed.error.issues[0]?.message ?? "Invalid request body", subPath);
    }
    const created = {
      id: `INC-${1043 + store.incidents.length}`,
      title: parsed.data.title,
      severity: parsed.data.severity,
      status: "open" as const,
      openedAt: new Date().toISOString(),
      commander: ctx.actor,
      affectedScope: parsed.data.scope,
      killSwitchesUsed: [],
      linkedTicket: ctx.ticket,
    };
    store.incidents.unshift(created);
    appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "incident.open", target: created.id, ticket: ctx.ticket, reason: created.title });
    return saveIdem(201, created);
  }
  if (method === "PATCH" && subPath.startsWith("/incidents/")) {
    const err = requireCap(ctx.role, "incidents.write", subPath);
    if (err) return err;
    const id = path[1];
    const inc = store.incidents.find((i) => i.id === id);
    if (!inc) return problem(404, "Not Found", `Incident ${id} not found.`, subPath);
    if (body.status) inc.status = body.status as typeof inc.status;
    if (Array.isArray(body.runbookSteps)) inc.runbookSteps = body.runbookSteps as typeof inc.runbookSteps;
    appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "incident.patch", target: inc.id, ticket: ctx.ticket || inc.linkedTicket, reason: `Updated ${inc.id}` });
    return saveIdem(200, inc);
  }

  // ---- KILL SWITCHES & FLAGS ----
  if (method === "GET" && subPath === "/kill-switches") {
    return NextResponse.json({ items: store.killSwitches });
  }
  if (method === "PUT" && subPath.startsWith("/kill-switches/")) {
    const err = requireCap(ctx.role, "kill_switch.write", subPath) || requireTicket(ctx.ticket, subPath);
    if (err) return err;
    const key = path[1];
    const ks = store.killSwitches.find((k) => k.key === key);
    if (!ks) return problem(404, "Not Found", `Kill switch ${key} not found.`, subPath);
    const parsed = killSwitchPutSchema.safeParse(body);
    if (!parsed.success) {
      return problem(400, "Invalid Kill Switch Payload", parsed.error.issues[0]?.message ?? "Invalid payload", subPath);
    }
    ks.enabled = parsed.data.enabled;
    ks.reason = parsed.data.reason;
    ks.ttlRemainingSec = ks.enabled ? parsed.data.ttl_seconds ?? 3600 : null;
    ks.activatedBy = ks.enabled ? ctx.actor : null;
    ks.ticket = ctx.ticket;
    ks.updatedAt = new Date().toISOString();
    appendOpsAudit({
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
    return NextResponse.json({ items: store.flags });
  }
  if (method === "PUT" && subPath.startsWith("/flags/")) {
    const err = requireCap(ctx.role, "flags.write", subPath) || requireTicket(ctx.ticket, subPath);
    if (err) return err;
    const key = path[1];
    const fl = store.flags.find((f) => f.key === key);
    if (!fl) return problem(404, "Not Found", `Flag ${key} not found.`, subPath);
    if (body.value !== undefined) fl.value = body.value as typeof fl.value;
    if (body.status) fl.status = body.status as typeof fl.status;
    fl.lastChangedBy = ctx.actor;
    fl.ticket = ctx.ticket;
    appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "flag.put", target: fl.key, ticket: ctx.ticket, reason: String(body.reason || "Flag update") });
    return saveIdem(200, fl);
  }

  // ---- TENANTS & USERS ----
  if (method === "GET" && (subPath === "/tenants" || subPath === "/users/lookup")) {
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const plan = url.searchParams.get("plan") || "";
    const status = url.searchParams.get("status") || "";
    const region = (url.searchParams.get("region") || "").toLowerCase();
    const items = store.tenants.filter((t) => {
      if (plan && t.plan !== plan) return false;
      if (status && t.status !== status) return false;
      if (region && region !== "all" && t.region.toLowerCase() !== region) return false;
      if (q) {
        return (
          t.id.toLowerCase().includes(q) ||
          t.userId.toLowerCase().includes(q) ||
          t.rawEmail.toLowerCase().includes(q) ||
          t.maskedEmail.toLowerCase().includes(q)
        );
      }
      return true;
    });
    return NextResponse.json({ items, total: items.length });
  }

  if (method === "GET" && path[0] === "tenants" && path[1]) {
    const t = store.tenants.find((x) => x.id === path[1]);
    if (!t) return problem(404, "Not Found", `Tenant ${path[1]} not found.`, subPath);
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
    const devices = store.devices.filter((d) => d.tenantId === t.id);
    return NextResponse.json({
      tenant: t,
      devices,
      sessions: store.sessions.filter((s) => s.tenantId === t.id).slice(0, 15),
      actions: store.actions.filter((a) => a.tenantId === t.id).slice(0, 20),
    });
  }

  if (method === "POST" && path[0] === "tenants" && path[1] && path[2]) {
    const t = store.tenants.find((x) => x.id === path[1]);
    if (!t) return problem(404, "Not Found", `Tenant ${path[1]} not found.`, subPath);
    const op = path[2];

    if (op === "suspend" || op === "unsuspend") {
      const err = requireCap(ctx.role, "tenant.suspend", subPath) || requireTicket(ctx.ticket, subPath);
      if (err) return err;
      t.status = op === "suspend" ? "suspended" : "active";
      appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: `tenant.${op}`, target: t.id, ticket: ctx.ticket, reason: String(body.reason || op) });
      return saveIdem(200, { tenant: t });
    }
    if (op === "ban") {
      const err = requireCap(ctx.role, "tenant.ban", subPath) || requireTicket(ctx.ticket, subPath);
      if (err) return err;
      t.status = "banned";
      appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "tenant.ban", target: t.id, ticket: ctx.ticket, reason: String(body.reason || "Hard ban") });
      return saveIdem(200, { tenant: t });
    }
    if (op === "gdpr-delete") {
      const err = requireCap(ctx.role, "tenant.gdpr_delete", subPath) || requireTicket(ctx.ticket, subPath);
      if (err) return err;
      t.status = "deletion_pending";
      appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "tenant.gdpr_delete", target: t.id, ticket: ctx.ticket, reason: String(body.reason || "GDPR Delete") });
      return saveIdem(202, { tenant: t, cascade: ["relational", "pgvector_hnsw", "graph_pruning", "edge_vault_zeroize"] });
    }
    if (op === "break-glass") {
      const err = requireCap(ctx.role, "break_glass.request", subPath) || requireTicket(ctx.ticket, subPath);
      if (err) return err;
      const reqItem = {
        id: `bg_${Date.now().toString(36)}`,
        tenantId: t.id,
        requester: ctx.actor,
        ticket: ctx.ticket,
        reason: String(body.reason || "Support investigation"),
        durationMin: (Number(body.durationMin) as 15 | 30 | 60) || 30,
        status: "pending" as const,
        approver: null,
        expiresAt: null,
        createdAt: new Date().toISOString(),
      };
      store.breakGlassQueue.unshift(reqItem);
      appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "break_glass.request", target: t.id, ticket: ctx.ticket, reason: reqItem.reason });
      return saveIdem(201, reqItem);
    }
    if (op === "devices" && path[3] && path[4] === "revoke") {
      const err = requireCap(ctx.role, "device.revoke", subPath) || requireTicket(ctx.ticket, subPath);
      if (err) return err;
      const dev = store.devices.find((d) => d.id === path[3] && d.tenantId === t.id);
      if (!dev) return problem(404, "Not Found", `Device ${path[3]} not found.`, subPath);
      dev.pairingStatus = "revoked";
      dev.isOnline = false;
      appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "device.revoke", target: dev.id, ticket: ctx.ticket, reason: String(body.reason || "Support revoke") });
      return saveIdem(200, dev);
    }
  }

  // ---- SESSIONS & ACTIONS ----
  if (method === "GET" && subPath === "/sessions") {
    return NextResponse.json({ items: store.sessions, total: store.sessions.length });
  }
  if (method === "GET" && path[0] === "sessions" && path[1]) {
    const s = store.sessions.find((x) => x.id === path[1]);
    if (!s) return problem(404, "Not Found", `Session ${path[1]} not found.`, subPath);
    return NextResponse.json({
      session: s,
      events: [
        { ts: s.startedAt, type: "island.wake", sizeBytes: 128, payload: "redacted" },
        { ts: s.startedAt, type: "trust_gate.evaluate", sizeBytes: 256, payload: "redacted" },
        { ts: s.startedAt, type: "actuation.verified", sizeBytes: 192, payload: "redacted" },
      ],
    });
  }

  if (method === "GET" && subPath === "/actions") {
    return NextResponse.json({ items: store.actions, total: store.actions.length });
  }
  if (method === "GET" && path[0] === "actions" && path[1]) {
    const a = store.actions.find((x) => x.id === path[1]);
    if (!a) return problem(404, "Not Found", `Action ${path[1]} not found.`, subPath);
    return NextResponse.json(a);
  }
  if (method === "POST" && path[0] === "actions" && path[2] === "block-intent") {
    const err = requireCap(ctx.role, "action.block_intent", subPath) || requireTicket(ctx.ticket, subPath);
    if (err) return err;
    appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "action.block_intent", target: path[1] ?? "unknown", ticket: ctx.ticket, reason: String(body.reason || "Block intent class") });
    return saveIdem(200, { ok: true, blocked: true });
  }

  // ---- SAFETY ----
  if (method === "GET" && (subPath === "/safety/queue" || subPath === "/safety/flagged")) {
    return NextResponse.json({ items: store.safetyQueue, total: store.safetyQueue.length });
  }
  if (method === "POST" && path[0] === "safety" && path[1] === "queue" && path[3] === "resolve") {
    const err = requireCap(ctx.role, "safety.resolve", subPath);
    if (err) return err;
    const item = store.safetyQueue.find((q) => q.id === path[2]);
    if (!item) return problem(404, "Not Found", `Safety item ${path[2]} not found.`, subPath);
    const parsed = safetyResolveSchema.safeParse(body);
    if (!parsed.success) {
      return problem(400, "Invalid Triage Decision", parsed.error.issues[0]?.message ?? "Invalid decision", subPath);
    }
    item.status = parsed.data.decision;
    appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "safety.resolve", target: item.id, ticket: ctx.ticket || null, reason: `${item.status}: ${parsed.data.note ?? "triage"}` });
    return saveIdem(200, item);
  }
  if (method === "PUT" && subPath.startsWith("/safety/automation-kills/")) {
    const err = requireCap(ctx.role, "automation.kill", subPath) || requireTicket(ctx.ticket, subPath);
    if (err) return err;
    const pkgId = decodeURIComponent(path[2] || "");
    const row = store.compatMatrix.find((r) => r.packageId === pkgId);
    if (!row) return problem(404, "Not Found", `Package ${pkgId} not found.`, subPath);
    row.killed = Boolean(body.killed);
    appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "automation.kill", target: pkgId, ticket: ctx.ticket, reason: String(body.reason || "Package kill toggle") });
    return saveIdem(200, row);
  }

  // ---- EVALS, MODELS, ROUTER ----
  if (method === "GET" && subPath === "/evals/suites") {
    return NextResponse.json({ items: store.evalSuites });
  }
  if (method === "GET" && path[0] === "evals" && path[1] === "suites" && path[2]) {
    const suite = store.evalSuites.find((s) => s.id === path[2]);
    if (!suite) return problem(404, "Not Found", `Eval suite ${path[2]} not found.`, subPath);
    return NextResponse.json(suite);
  }
  if (method === "POST" && path[0] === "evals" && path[1] === "suites" && path[3] === "run") {
    const err = requireCap(ctx.role, "evals.write", subPath);
    if (err) return err;
    const job = {
      id: `job_${Date.now().toString(36)}`,
      jobType: "eval.dispatch" as const,
      queue: "aios-evals" as const,
      tenantId: "internal_eval",
      status: "running" as const,
      startedAt: new Date().toISOString(),
      durationMs: 420,
      attempts: 1,
      agentStep: 1,
    };
    store.workerJobs.unshift(job);
    appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "eval.run", target: path[2] ?? "suite", ticket: ctx.ticket || null, reason: "Manual eval dispatch" });
    return saveIdem(202, job);
  }

  if (method === "GET" && subPath === "/models/packs") {
    return NextResponse.json({ items: store.modelPacks });
  }
  if (method === "POST" && path[0] === "models" && path[1] === "packs" && path[3] === "promote") {
    const err = requireCap(ctx.role, "models.promote", subPath);
    if (err) return err;
    const pack = store.modelPacks.find((p) => p.id === path[2]);
    if (!pack) return problem(404, "Not Found", `Model pack ${path[2]} not found.`, subPath);
    if (pack.evN01Score < 100) {
      return problem(422, "Never-Guess Gate Failed", `Cannot promote ${pack.version}: EV-N01 is ${pack.evN01Score}% (must be 100%).`, subPath);
    }
    pack.status = "active";
    pack.promotedBy = ctx.actor;
    pack.promotedAt = new Date().toISOString();
    appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "models.promote", target: pack.id, ticket: ctx.ticket || null, reason: "Promoted pack" });
    return saveIdem(200, pack);
  }

  if (method === "GET" && subPath === "/router/slots") {
    return NextResponse.json({ items: store.routerSlots });
  }
  if (method === "PUT" && path[0] === "router" && path[1] === "slots" && path[2]) {
    const err = requireCap(ctx.role, "routing.write", subPath) || requireTicket(ctx.ticket, subPath);
    if (err) return err;
    const slotName = decodeURIComponent(path[2]);
    const slot = store.routerSlots.find((s) => s.slot === slotName);
    if (!slot) return problem(404, "Not Found", `Router slot ${slotName} not found.`, subPath);
    const parsed = routerSlotPutSchema.safeParse(body);
    if (!parsed.success) {
      return problem(400, "Invalid Router Slot Payload", parsed.error.issues[0]?.message ?? "Invalid payload", subPath);
    }
    if (parsed.data.primaryProviderId) slot.primaryProviderId = parsed.data.primaryProviderId;
    if (parsed.data.secondaryProviderId) slot.secondaryProviderId = parsed.data.secondaryProviderId;
    if (parsed.data.status) slot.status = parsed.data.status;
    slot.lastChangedAt = new Date().toISOString();
    appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "routing.slot_put", target: slot.slot, ticket: ctx.ticket, reason: `Updated ${slot.slot}` });
    return saveIdem(200, slot);
  }

  // ---- MESH & AUTOMATION ----
  if (method === "GET" && subPath === "/mesh/devices") {
    return NextResponse.json({ items: store.devices, total: store.devices.length });
  }
  if (method === "GET" && subPath === "/automation/matrix") {
    return NextResponse.json({ items: store.compatMatrix });
  }

  // ---- BILLING & WORKERS ----
  if (method === "GET" && subPath === "/billing/subscriptions") {
    return NextResponse.json({ items: store.subscriptions, total: store.subscriptions.length });
  }
  if (method === "GET" && subPath === "/workers/jobs") {
    return NextResponse.json({ items: store.workerJobs, total: store.workerJobs.length });
  }
  if (method === "POST" && path[0] === "workers" && path[1] === "jobs" && path[3]) {
    const err = requireCap(ctx.role, "workers.write", subPath);
    if (err) return err;
    const job = store.workerJobs.find((j) => j.id === path[2]);
    if (!job) return problem(404, "Not Found", `Job ${path[2]} not found.`, subPath);
    if (!["replay", "terminate"].includes(path[3])) {
      return problem(400, "Invalid Worker Operation", `Unsupported operation '${path[3]}'.`, subPath);
    }
    job.status = path[3] === "terminate" ? "failed" : "running";
    appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: `workers.${path[3]}`, target: job.id, ticket: ctx.ticket || null, reason: `Job ${path[3]}` });
    return saveIdem(200, job);
  }

  // ---- PRIVACY, SECURITY & STAFF ----
  if (method === "GET" && subPath === "/privacy/deletes") {
    return NextResponse.json({
      retentionAlertCount: store.retentionAlertCount,
      deletes: store.tenants.filter((t) => t.status === "deletion_pending"),
    });
  }
  if (method === "GET" && subPath === "/staff/audit") {
    return NextResponse.json({ items: store.opsAudit, total: store.opsAudit.length });
  }
  if (method === "GET" && subPath === "/staff/break-glass") {
    return NextResponse.json({ items: store.breakGlassQueue });
  }
  if (method === "POST" && path[0] === "staff" && path[1] === "break-glass" && path[3] === "approve") {
    const err = requireCap(ctx.role, "break_glass.approve", subPath);
    if (err) return err;
    const reqItem = store.breakGlassQueue.find((b) => b.id === path[2]);
    if (!reqItem) return problem(404, "Not Found", `Break-glass request ${path[2]} not found.`, subPath);
    if (reqItem.requester === ctx.actor) {
      return problem(403, "Dual Control Required", "Break-glass approver must be a different ops_admin than the requester.", subPath);
    }
    reqItem.status = "approved";
    reqItem.approver = ctx.actor;
    reqItem.expiresAt = new Date(Date.now() + reqItem.durationMin * 60_000).toISOString();
    const tenant = store.tenants.find((t) => t.id === reqItem.tenantId);
    if (tenant) tenant.breakGlassActive = true;
    appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "break_glass.approve", target: reqItem.tenantId, ticket: reqItem.ticket, reason: reqItem.reason });
    return saveIdem(200, reqItem);
  }

  // ---- SUPPORT, BANNERS & GTM ----
  if (method === "GET" && subPath.startsWith("/support/tickets/")) {
    const extId = path[2] || "ZD-88104";
    const t = store.tenants[0]!;
    return NextResponse.json({
      ticketId: extId,
      tenant: t,
      sessions: store.sessions.filter((s) => s.tenantId === t.id).slice(0, 5),
    });
  }
  if (method === "GET" && subPath === "/banners") {
    return NextResponse.json({ items: store.banners });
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
      return problem(
        422,
        "EV-U01 Customer Copy Lint Failed",
        `Banned customer-facing term(s): ${lint.violations.join(", ")}`,
        subPath
      );
    }
    const item = {
      id: `ban_${Date.now().toString(36)}`,
      audience: parsed.data.audience,
      severity: parsed.data.severity,
      text: parsed.data.text,
      createdAt: new Date().toISOString(),
    };
    store.banners.unshift(item);
    appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "banner.post", target: item.id, ticket: ctx.ticket || null, reason: item.text });
    return saveIdem(201, item);
  }

  if (method === "GET" && subPath === "/gtm") {
    return NextResponse.json({ invites: store.betaInvites, statusPage: store.statusPage, banners: store.banners });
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
    store.betaInvites.unshift(invite);
    appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "gtm.invite", target: invite.code, ticket: ctx.ticket || null, reason: `Beta invite ${invite.plan}` });
    return saveIdem(201, invite);
  }
  if (method === "PATCH" && subPath === "/gtm/status") {
    const err = requireCap(ctx.role, "banners.write", subPath);
    if (err) return err;
    const parsed = statusPagePatchSchema.safeParse(body);
    if (!parsed.success) {
      return problem(400, "Invalid Status Payload", parsed.error.issues[0]?.message ?? "Invalid status body", subPath);
    }
    if (parsed.data.message) {
      const lint = lintCustomerCopy(parsed.data.message);
      if (!lint.ok) {
        return problem(422, "EV-U01 Customer Copy Lint Failed", `Banned customer-facing term(s): ${lint.violations.join(", ")}`, subPath);
      }
      store.statusPage.message = parsed.data.message;
    }
    if (parsed.data.overall) store.statusPage.overall = parsed.data.overall;
    store.statusPage.updatedAt = new Date().toISOString();
    appendOpsAudit({ actor: ctx.actor, role: ctx.role, action: "gtm.status_patch", target: "status_page", ticket: ctx.ticket || null, reason: store.statusPage.overall });
    return saveIdem(200, store.statusPage);
  }

  return problem(404, "Endpoint Not Found", `No mock handler for ${method} ${subPath}`, subPath);
}

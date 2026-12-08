import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { handleOpsRequest } from "@/lib/api/ops-router";
import { seedOpsDb } from "@/lib/db/ops-db";

function makeReq(
  subPath: string,
  opts: {
    method?: string;
    role?: string;
    actor?: string;
    ticket?: string;
    idempotencyKey?: string;
    mockForce?: string;
    body?: unknown;
  } = {}
) {
  const method = opts.method ?? "GET";
  const headers = new Headers();
  headers.set("Content-Type", "application/json");
  headers.set("x-ops-role", opts.role ?? "ops_admin");
  headers.set("x-ops-actor", opts.actor ?? "admin.one@prism-x.example.test");
  if (opts.ticket !== undefined) headers.set("x-ops-ticket", opts.ticket);
  else headers.set("x-ops-ticket", "INC-1042");
  if (opts.idempotencyKey) headers.set("idempotency-key", opts.idempotencyKey);
  if (opts.mockForce) headers.set("x-mock-force", opts.mockForce);

  const req = new NextRequest(`http://127.0.0.1:3001/api/mock/v2/ops${subPath}`, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  const cleanPath = (subPath.split("?")[0] ?? "").replace(/^\/+/, "").split("/").filter(Boolean);
  return handleOpsRequest(req, cleanPath);
}

describe("PRISMX Ops API router (/v2/ops/*)", () => {
  beforeEach(async () => {
    await seedOpsDb({ reset: true });
  });

  it("serves health, SLOs, traffic heatmap, and cost summary", async () => {
    const h = await makeReq("/health");
    expect(h.status).toBe(200);
    const hj = await h.json();
    expect(hj.openSev2).toBeGreaterThanOrEqual(1);
    expect(hj.activeKillSwitches).toBeGreaterThanOrEqual(1);

    const slo = await makeReq("/slo?window=1h");
    expect(slo.status).toBe(200);
    const sj = await slo.json();
    expect(sj.window).toBe("1h");
    expect(sj.apiP95Ms.value).toBeGreaterThan(0);
    expect(sj.apiP95Ms.provenance).toBe("measured");

    const heat = await makeReq("/traffic/heatmap");
    expect(heat.status).toBe(200);
    expect((await heat.json()).cells.length).toBe(30);

    const cost = await makeReq("/cost/summary");
    expect(cost.status).toBe(200);
    expect((await cost.json()).series.length).toBe(5);
  });

  it("supports incident list, open, RBAC/ticket checks, patch, and 404", async () => {
    const denied = await makeReq("/incidents", {
      method: "POST",
      role: "ops_viewer",
      body: { title: "Unauthorized test", severity: "SEV3" },
    });
    expect(denied.status).toBe(403);

    const noTicket = await makeReq("/incidents", {
      method: "POST",
      role: "ops_sre",
      ticket: "",
      body: { title: "Missing ticket test", severity: "SEV3" },
    });
    expect(noTicket.status).toBe(400);

    const badBody = await makeReq("/incidents", {
      method: "POST",
      role: "ops_sre",
      body: { title: "Hi", severity: "SEV2" },
    });
    expect(badBody.status).toBe(400);

    const created = await makeReq("/incidents", {
      method: "POST",
      role: "ops_sre",
      body: { title: "Edge relay latency spike", severity: "SEV2", scope: "eu" },
    });
    expect(created.status).toBe(201);
    const inc = await created.json();
    expect(inc.id).toMatch(/^INC-/);

    const patched = await makeReq(`/incidents/${inc.id}`, {
      method: "PATCH",
      role: "ops_sre",
      body: { status: "mitigated" },
    });
    expect(patched.status).toBe(200);
    expect((await patched.json()).status).toBe("mitigated");

    const missing = await makeReq("/incidents/INC-999999");
    expect(missing.status).toBe(404);
  });

  it("enforces RBAC, ticket, and Idempotency-Key replay & 409 conflict on kill switches", async () => {
    const list = await makeReq("/kill-switches");
    expect(list.status).toBe(200);
    const firstKey = (await list.json()).items[0].key;

    const denied = await makeReq(`/kill-switches/${firstKey}`, {
      method: "PUT",
      role: "ops_support",
      body: { enabled: true, reason: "Support cannot flip" },
    });
    expect(denied.status).toBe(403);

    const first = await makeReq(`/kill-switches/${firstKey}`, {
      method: "PUT",
      role: "ops_sre",
      idempotencyKey: "idem-ks-1",
      body: { enabled: true, reason: "Emergency test", ttl_seconds: 1800 },
    });
    expect(first.status).toBe(200);
    expect((await first.json()).enabled).toBe(true);

    const replay = await makeReq(`/kill-switches/${firstKey}`, {
      method: "PUT",
      role: "ops_sre",
      idempotencyKey: "idem-ks-1",
      body: { enabled: true, reason: "Emergency test", ttl_seconds: 1800 },
    });
    expect(replay.status).toBe(200);

    const conflict = await makeReq(`/kill-switches/${firstKey}`, {
      method: "PUT",
      role: "ops_sre",
      idempotencyKey: "idem-ks-1",
      body: { enabled: false, reason: "Different payload" },
    });
    expect(conflict.status).toBe(409);
  });

  it("handles tenants filtering, lifecycle mutations, device revoke, and dual-control break-glass", async () => {
    const listRes = await makeReq("/tenants?plan=autonomous_pro");
    expect(listRes.status).toBe(200);
    const { items } = await listRes.json();
    expect(items.length).toBeGreaterThan(0);
    const tid = items[0].id;

    const detailRes = await makeReq(`/tenants/${tid}`);
    expect(detailRes.status).toBe(200);
    const detail = await detailRes.json();
    expect(detail.tenant.id).toBe(tid);

    const susRes = await makeReq(`/tenants/${tid}/suspend`, {
      method: "POST",
      role: "ops_support",
      body: { reason: "Abuse check" },
    });
    expect(susRes.status).toBe(200);
    expect((await susRes.json()).tenant.status).toBe("suspended");

    const unsRes = await makeReq(`/tenants/${tid}/unsuspend`, {
      method: "POST",
      role: "ops_support",
      body: { reason: "Cleared" },
    });
    expect(unsRes.status).toBe(200);
    expect((await unsRes.json()).tenant.status).toBe("active");

    if (detail.devices.length > 0) {
      const rev = await makeReq(`/tenants/${tid}/devices/${detail.devices[0].id}/revoke`, {
        method: "POST",
        role: "ops_support",
        body: { reason: "Lost hardware" },
      });
      expect(rev.status).toBe(200);
      expect((await rev.json()).pairingStatus).toBe("revoked");
    }

    const bgReq = await makeReq(`/tenants/${tid}/break-glass`, {
      method: "POST",
      role: "ops_support",
      actor: "requester@prism-x.example.test",
      body: { reason: "Legal subpoena", durationMin: 30 },
    });
    expect(bgReq.status).toBe(201);
    const bgItem = await bgReq.json();

    // Same actor cannot self-approve even as ops_admin
    const selfApprove = await makeReq(`/staff/break-glass/${bgItem.id}/approve`, {
      method: "POST",
      role: "ops_admin",
      actor: "requester@prism-x.example.test",
    });
    expect(selfApprove.status).toBe(403);

    const approved = await makeReq(`/staff/break-glass/${bgItem.id}/approve`, {
      method: "POST",
      role: "ops_admin",
      actor: "second.admin@prism-x.example.test",
    });
    expect(approved.status).toBe(200);
    expect((await approved.json()).status).toBe("approved");
  });

  it("supports sessions, actions, safety triage, automation kills, evals EV-N01 gate, router slots, and workers", async () => {
    const sess = await (await makeReq("/sessions")).json();
    expect(sess.items.length).toBeGreaterThan(0);
    expect((await makeReq(`/sessions/${sess.items[0].id}`)).status).toBe(200);

    const acts = await (await makeReq("/actions")).json();
    expect(acts.items.length).toBeGreaterThan(0);
    expect(
      (
        await makeReq(`/actions/${acts.items[0].id}/block-intent`, {
          method: "POST",
          role: "ops_trust",
          body: { reason: "High risk intent" },
        })
      ).status
    ).toBe(200);

    const safety = await (await makeReq("/safety/queue")).json();
    const resolve = await makeReq(`/safety/queue/${safety.items[0].id}/resolve`, {
      method: "POST",
      role: "ops_trust",
      body: { decision: "block", note: "Confirmed violation" },
    });
    expect(resolve.status).toBe(200);
    expect((await resolve.json()).status).toBe("block");

    const packs = await (await makeReq("/models/packs")).json();
    const blockedPack = packs.items.find((p: { evN01Score: number }) => p.evN01Score < 100);
    if (blockedPack) {
      const failPromote = await makeReq(`/models/packs/${blockedPack.id}/promote`, {
        method: "POST",
        role: "ops_ml",
      });
      expect(failPromote.status).toBe(422);
    }

    const eligiblePack = packs.items.find((p: { evN01Score: number }) => p.evN01Score === 100);
    if (eligiblePack) {
      const okPromote = await makeReq(`/models/packs/${eligiblePack.id}/promote`, {
        method: "POST",
        role: "ops_ml",
      });
      expect(okPromote.status).toBe(200);
    }

    const slots = await (await makeReq("/router/slots")).json();
    const slotPut = await makeReq(`/router/slots/${encodeURIComponent(slots.items[0].slot)}`, {
      method: "PUT",
      role: "ops_admin",
      body: { secondaryProviderId: "local-nano-v2" },
    });
    expect(slotPut.status).toBe(200);
    expect((await slotPut.json()).secondaryProviderId).toBe("local-nano-v2");

    const jobs = await (await makeReq("/workers/jobs")).json();
    const replay = await makeReq(`/workers/jobs/${jobs.items[0].id}/replay`, {
      method: "POST",
      role: "ops_sre",
    });
    expect(replay.status).toBe(200);
    expect((await replay.json()).status).toBe("running");
  });

  it("enforces EV-U01 copy lint on banners/GTM and serves DB-backed telemetry & status", async () => {
    const badBanner = await makeReq("/banners", {
      method: "POST",
      role: "ops_support",
      body: { audience: "all", severity: "warn", text: "GPT-4o token limit reached" },
    });
    expect(badBanner.status).toBe(422);

    const okBanner = await makeReq("/banners", {
      method: "POST",
      role: "ops_support",
      body: { audience: "all", severity: "info", text: "Scheduled cloud maintenance complete." },
    });
    expect(okBanner.status).toBe(201);

    const gtmInvite = await makeReq("/gtm/invites", {
      method: "POST",
      role: "ops_support",
      body: { plan: "autonomous_pro", maxUses: 15 },
    });
    expect(gtmInvite.status).toBe(201);

    const dbStatus = await makeReq("/db/status");
    expect(dbStatus.status).toBe(200);
    const dbJson = await dbStatus.json();
    expect(dbJson.driver).toBe("sqlite");
    expect(dbJson.counts.ops_traffic_cells).toBe(30);
    expect(dbJson.counts.ops_cost_series).toBe(5);
    expect(dbJson.counts.ops_session_events).toBeGreaterThanOrEqual(60);

    const costRes = await makeReq("/cost/summary");
    expect(costRes.status).toBe(200);
    const costJson = await costRes.json();
    expect(costJson.grossMarginPct.provenance).toBe("measured");
    expect(costJson.series.length).toBe(5);

    const sloRes = await makeReq("/slo?window=24h");
    expect(sloRes.status).toBe(200);
    const sloJson = await sloRes.json();
    expect(sloJson.edgeOffloadPct.provenance).toBe("measured");
  });
});

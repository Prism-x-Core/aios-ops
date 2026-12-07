import { beforeEach, describe, expect, it } from "vitest";
import {
  dbAppendAudit,
  dbGetRow,
  dbRun,
  getDbDriver,
  getTableCounts,
  parseJsonData,
  seedOpsDb,
} from "@/lib/db/ops-db";
import type { Incident, KillSwitch } from "@/lib/contracts/schemas";

describe("Persistent SQL Ops Database (SQLite / PostgreSQL)", () => {
  beforeEach(async () => {
    await seedOpsDb({ reset: true });
  });

  it("seeds all operational tables with expected deterministic counts", async () => {
    expect(getDbDriver()).toBe("sqlite");
    const counts = await getTableCounts();
    expect(counts.ops_tenants).toBeGreaterThanOrEqual(10);
    expect(counts.ops_incidents).toBeGreaterThanOrEqual(1);
    expect(counts.ops_kill_switches).toBeGreaterThanOrEqual(5);
    expect(counts.ops_eval_suites).toBeGreaterThanOrEqual(8);
    expect(counts.ops_router_slots).toBeGreaterThanOrEqual(4);
    expect(counts.ops_worker_jobs).toBeGreaterThanOrEqual(5);
  });

  it("does not duplicate rows when seedOpsDb({ reset: false }) is called twice", async () => {
    const first = await getTableCounts();
    const second = await seedOpsDb({ reset: false });
    expect(second).toEqual(first);
  });

  it("persists real SQL updates across kill switches, incidents, and audit logs", async () => {
    const ksRow = await dbGetRow(`SELECT data FROM ops_kill_switches LIMIT 1`);
    expect(ksRow).toBeDefined();
    const ks = parseJsonData<KillSwitch>(ksRow!);
    ks.enabled = !ks.enabled;
    ks.reason = "DB persistence test";
    await dbRun(`UPDATE ops_kill_switches SET enabled = ?, data = ? WHERE key = ?`, [
      ks.enabled ? 1 : 0,
      JSON.stringify(ks),
      ks.key,
    ]);

    const reloaded = await dbGetRow(`SELECT enabled, data FROM ops_kill_switches WHERE key = ?`, [ks.key]);
    expect(Number(reloaded?.enabled)).toBe(ks.enabled ? 1 : 0);
    expect(parseJsonData<KillSwitch>(reloaded!).reason).toBe("DB persistence test");

    const inc = await dbGetRow(`SELECT data FROM ops_incidents WHERE id = ?`, ["INC-1042"]);
    expect(inc).toBeDefined();
    expect(parseJsonData<Incident>(inc!).severity).toBe("SEV2");

    const beforeAudit = (await getTableCounts()).ops_audit_log ?? 0;
    await dbAppendAudit({
      actor: "test@prism-x.example.test",
      role: "ops_admin",
      action: "db.test",
      target: ks.key,
      ticket: "INC-1042",
      reason: "SQL audit append check",
    });
    const afterAudit = (await getTableCounts()).ops_audit_log ?? 0;
    expect(afterAudit).toBe(beforeAudit + 1);
  });
});

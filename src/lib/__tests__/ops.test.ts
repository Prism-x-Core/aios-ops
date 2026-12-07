import { describe, it, expect } from "vitest";
import { can } from "@/lib/rbac/roles";
import { maskEmail, maskDisplayName, shapeOnly } from "@/lib/redaction/redact";
import { lintCustomerCopy } from "@/lib/lint/customer-copy";

describe("RBAC capability matrix", () => {
  it("denies mutations to ops_viewer", () => {
    expect(can("ops_viewer", "ops.read")).toBe(true);
    expect(can("ops_viewer", "kill_switch.write")).toBe(false);
    expect(can("ops_viewer", "tenant.gdpr_delete")).toBe(false);
  });

  it("grants kill switches to ops_sre and eval promote to ops_ml", () => {
    expect(can("ops_sre", "kill_switch.write")).toBe(true);
    expect(can("ops_sre", "models.promote")).toBe(false);
    expect(can("ops_ml", "models.promote")).toBe(true);
  });
});

describe("PII redaction helpers", () => {
  it("masks emails and display names", () => {
    expect(maskEmail("aria.vance@example.test")).toBe("a•••@e•••.test");
    expect(maskDisplayName("Aria Vance")).toBe("A. V.");
  });

  it("strips values to shape-only types", () => {
    expect(shapeOnly({ target: "Amal", dry_run: true })).toEqual({
      target: "string(••••)",
      dry_run: "boolean(••••)",
    });
  });
});

describe("EV-U01 customer-copy linter", () => {
  it("blocks banned token and model brand terms", () => {
    expect(lintCustomerCopy("Uses 500 tokens with GPT-4o").ok).toBe(false);
    expect(lintCustomerCopy("Powered by Claude Sonnet").ok).toBe(false);
    expect(lintCustomerCopy("Messaging automation temporarily paused").ok).toBe(true);
  });
});

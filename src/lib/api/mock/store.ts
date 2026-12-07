import { createSeedData, type OpsStoreData } from "./seed";
import type { OpsAuditEntry } from "@/lib/contracts/schemas";
import type { StaffRole } from "@/lib/contracts/enums";

interface CachedIdempotency {
  hash: string;
  status: number;
  body: unknown;
}

const globalForStore = globalThis as unknown as {
  __aiosOpsStore?: OpsStoreData;
  __aiosOpsIdempotency?: Map<string, CachedIdempotency>;
};

export function getStore(): OpsStoreData {
  if (!globalForStore.__aiosOpsStore) {
    globalForStore.__aiosOpsStore = createSeedData();
  }
  return globalForStore.__aiosOpsStore;
}

export function resetStore(): OpsStoreData {
  globalForStore.__aiosOpsStore = createSeedData();
  globalForStore.__aiosOpsIdempotency = new Map();
  return globalForStore.__aiosOpsStore;
}

export function getIdempotencyMap(): Map<string, CachedIdempotency> {
  if (!globalForStore.__aiosOpsIdempotency) {
    globalForStore.__aiosOpsIdempotency = new Map();
  }
  return globalForStore.__aiosOpsIdempotency;
}

export function appendOpsAudit(params: {
  actor: string;
  role: StaffRole;
  action: string;
  target: string;
  ticket: string | null;
  reason: string;
  result?: "ok" | "denied" | "error";
  diff?: Record<string, unknown>;
}): OpsAuditEntry {
  const store = getStore();
  const entry: OpsAuditEntry = {
    id: `opsaud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    ts: new Date().toISOString(),
    actor: params.actor,
    role: params.role,
    action: params.action,
    target: params.target,
    ticket: params.ticket,
    reason: params.reason,
    result: params.result ?? "ok",
    diff: params.diff,
    ip_hash: "ip_10f8a2c4",
  };
  store.opsAudit.unshift(entry);
  return entry;
}

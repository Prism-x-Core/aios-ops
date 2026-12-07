import type { StaffRole } from "@/lib/contracts/enums";

export interface OpsRequestContext {
  role: StaffRole;
  actor: string;
  ticket: string;
  mockForce?: "" | "slow" | "error" | "empty" | "stale";
}

export class OpsApiError extends Error {
  status: number;
  title: string;
  detail: string;
  instance: string;

  constructor(problem: { status: number; title: string; detail: string; instance: string }) {
    super(`${problem.status} ${problem.title}: ${problem.detail}`);
    this.status = problem.status;
    this.title = problem.title;
    this.detail = problem.detail;
    this.instance = problem.instance;
  }
}

export async function opsFetch<T>(
  path: string,
  ctx: OpsRequestContext,
  init?: RequestInit
): Promise<T> {
  const mode = process.env.NEXT_PUBLIC_OPS_API_MODE ?? "mock";
  const base = mode === "http" ? (process.env.NEXT_PUBLIC_OPS_API_BASE ?? "") : "";
  const url = `${base}/v2/ops${path.startsWith("/") ? path : `/${path}`}`;

  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  headers.set("x-ops-role", ctx.role);
  headers.set("x-ops-actor", ctx.actor);
  if (ctx.ticket) headers.set("X-Ops-Ticket", ctx.ticket);
  if (ctx.mockForce) headers.set("x-mock-force", ctx.mockForce);

  const method = (init?.method ?? "GET").toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && !headers.has("Idempotency-Key")) {
    headers.set("Idempotency-Key", crypto.randomUUID());
  }

  const res = await fetch(url, { ...init, headers, cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new OpsApiError({
      status: res.status,
      title: data.title || res.statusText,
      detail: data.detail || "Request failed",
      instance: data.instance || path,
    });
  }
  return data as T;
}

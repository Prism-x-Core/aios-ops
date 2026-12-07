import type { StaffRole } from "@/lib/contracts/enums";

export type Capability =
  | "ops.read"
  | "ticket.write"
  | "tenant.suspend"
  | "tenant.ban"
  | "tenant.gdpr_delete"
  | "device.revoke"
  | "safety.resolve"
  | "action.block_intent"
  | "automation.kill"
  | "kill_switch.write"
  | "flags.write"
  | "incidents.write"
  | "banners.write"
  | "workers.write"
  | "routing.write"
  | "billing.write"
  | "evals.write"
  | "models.promote"
  | "staff.rbac"
  | "break_glass.request"
  | "break_glass.approve"
  | "compliance.export";

// PLAN_02 alias map:
// support_specialist -> ops_support
// trust_safety_analyst -> ops_trust
// sre_oncall -> ops_sre
// super_admin -> ops_admin
export const PLAN02_ROLE_ALIAS: Record<string, StaffRole> = {
  support_specialist: "ops_support",
  trust_safety_analyst: "ops_trust",
  sre_oncall: "ops_sre",
  super_admin: "ops_admin",
};

const ROLE_CAPS: Record<StaffRole, Capability[]> = {
  ops_viewer: ["ops.read"],
  ops_support: [
    "ops.read",
    "ticket.write",
    "tenant.suspend",
    "device.revoke",
    "banners.write",
    "break_glass.request",
  ],
  ops_trust: [
    "ops.read",
    "tenant.suspend",
    "tenant.ban",
    "safety.resolve",
    "action.block_intent",
    "automation.kill",
    "break_glass.request",
  ],
  ops_sre: [
    "ops.read",
    "kill_switch.write",
    "flags.write",
    "incidents.write",
    "banners.write",
    "workers.write",
    "routing.write",
  ],
  ops_billing: ["ops.read", "billing.write"],
  ops_ml: ["ops.read", "evals.write", "models.promote", "flags.write"],
  ops_admin: [
    "ops.read",
    "ticket.write",
    "tenant.suspend",
    "tenant.ban",
    "tenant.gdpr_delete",
    "device.revoke",
    "safety.resolve",
    "action.block_intent",
    "automation.kill",
    "kill_switch.write",
    "flags.write",
    "incidents.write",
    "banners.write",
    "workers.write",
    "routing.write",
    "billing.write",
    "evals.write",
    "models.promote",
    "staff.rbac",
    "break_glass.request",
    "break_glass.approve",
    "compliance.export",
  ],
};

export function can(role: StaffRole, capability: Capability): boolean {
  return ROLE_CAPS[role].includes(capability);
}

export function requiredRoleFor(capability: Capability): StaffRole {
  const order: StaffRole[] = [
    "ops_support",
    "ops_trust",
    "ops_billing",
    "ops_ml",
    "ops_sre",
    "ops_admin",
  ];
  return order.find((r) => ROLE_CAPS[r].includes(capability)) ?? "ops_admin";
}

export interface StaffPersona {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  title: string;
}

export const STAFF_PERSONAS: StaffPersona[] = [
  { id: "stf_viewer", name: "Nadia Chen", email: "nadia.c@prism-x.example.test", role: "ops_viewer", title: "Ops Observer" },
  { id: "stf_support", name: "Liam Patel", email: "liam.p@prism-x.example.test", role: "ops_support", title: "Support Specialist" },
  { id: "stf_trust", name: "Amara Okafor", email: "amara.o@prism-x.example.test", role: "ops_trust", title: "Trust & Safety Analyst" },
  { id: "stf_sre", name: "Marcus Vance", email: "marcus.v@prism-x.example.test", role: "ops_sre", title: "SRE On-Call" },
  { id: "stf_billing", name: "Elena Rostova", email: "elena.r@prism-x.example.test", role: "ops_billing", title: "Growth & Billing Ops" },
  { id: "stf_ml", name: "Kenji Sato", email: "kenji.s@prism-x.example.test", role: "ops_ml", title: "ML & Evals Lead" },
  { id: "stf_admin", name: "Faizan B.", email: "faizan@prism-x.example.test", role: "ops_admin", title: "Principal Ops Admin" },
  { id: "stf_admin_2", name: "Sora Takahashi", email: "sora.t@prism-x.example.test", role: "ops_admin", title: "Secondary Admin (Approver)" },
];

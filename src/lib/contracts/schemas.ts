import { z } from "zod";
import {
  ActionStatusSchema,
  ActuationPrefSchema,
  ActuationTierSchema,
  ApprovalChannelSchema,
  BillingChannelSchema,
  CompatStatusSchema,
  EvalIdSchema,
  ExecPathSchema,
  FlagTypeSchema,
  IntentClassSchema,
  JobTypeSchema,
  PairingStatusSchema,
  PlanSchema,
  PlatformSchema,
  ProvenanceSchema,
  RiskLevelSchema,
  RouterSlotSchema,
  SafetyReasonSchema,
  SeveritySchema,
  StaffRoleSchema,
  SubStatusSchema,
  TaskQueueSchema,
  WidgetTypeSchema,
} from "./enums";

export const ProvenanceValueSchema = z.object({
  value: z.number(),
  unit: z.string(),
  target: z.number().optional(),
  targetOp: z.enum(["<", "<=", ">", ">=", "=="]).optional(),
  provenance: ProvenanceSchema,
});
export type ProvenanceValue = z.infer<typeof ProvenanceValueSchema>;

export const ProblemDetailsSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number(),
  detail: z.string(),
  instance: z.string(),
});
export type ProblemDetails = z.infer<typeof ProblemDetailsSchema>;

export const OpsAuditEntrySchema = z.object({
  id: z.string(),
  ts: z.string(),
  actor: z.string(),
  role: StaffRoleSchema,
  action: z.string(),
  target: z.string(),
  ticket: z.string().nullable(),
  reason: z.string(),
  result: z.enum(["ok", "denied", "error"]),
  diff: z.record(z.unknown()).optional(),
  ip_hash: z.string(),
});
export type OpsAuditEntry = z.infer<typeof OpsAuditEntrySchema>;

export const KillSwitchSchema = z.object({
  key: z.string(),
  effect: z.string(),
  scope: z.enum(["global", "region", "plan_tier", "tenant"]),
  scopeValue: z.string().optional(),
  enabled: z.boolean(),
  ttlRemainingSec: z.number().nullable(),
  activatedBy: z.string().nullable(),
  ticket: z.string().nullable(),
  reason: z.string().nullable(),
  updatedAt: z.string(),
});
export type KillSwitch = z.infer<typeof KillSwitchSchema>;

// ASSUMPTION(ops-dashboard): incident status enum open|investigating|mitigated|resolved
export const IncidentStatusSchema = z.enum(["open", "investigating", "mitigated", "resolved"]);
export type IncidentStatus = z.infer<typeof IncidentStatusSchema>;

export const RunbookStepSchema = z.object({
  id: z.string(),
  label: z.string(),
  done: z.boolean(),
});

export const IncidentSchema = z.object({
  id: z.string(),
  title: z.string(),
  severity: SeveritySchema,
  status: IncidentStatusSchema,
  openedAt: z.string(),
  commander: z.string(),
  affectedScope: z.string(),
  killSwitchesUsed: z.array(z.string()),
  linkedTicket: z.string(),
  runbookId: z.string().optional(),
  runbookSteps: z.array(RunbookStepSchema).optional(),
  advisoryDeadlineAt: z.string().optional(),
});
export type Incident = z.infer<typeof IncidentSchema>;

export const TenantSchema = z.object({
  id: z.string(),
  userId: z.string(),
  maskedEmail: z.string(),
  rawEmail: z.string(),
  initials: z.string(),
  rawDisplayName: z.string(),
  plan: PlanSchema,
  subStatus: SubStatusSchema,
  deviceCount: z.number(),
  deviceLimit: z.number(),
  region: z.enum(["us", "eu", "ap"]),
  platform: PlatformSchema,
  signupDate: z.string(),
  lastTurnAt: z.string(),
  status: z.enum(["active", "suspended", "banned", "deletion_pending"]),
  fairUseFlag: z.boolean(),
  taintedFlag: z.boolean(),
  breakGlassActive: z.boolean(),
  learningPaused: z.boolean(),
  peopleLabels: z.array(z.object({ id: z.string(), type: z.string(), label: z.string() })),
  memoryCounts: z.object({
    preference: z.number(),
    routine: z.number(),
    person: z.number(),
    decision: z.number(),
    fact: z.number(),
    pattern: z.number(),
    graphNodes: z.number(),
  }),
});
export type Tenant = z.infer<typeof TenantSchema>;

export const DeviceSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  platform: PlatformSchema,
  model: z.string(),
  isOnline: z.boolean(),
  lastSeen: z.string(),
  pairingStatus: PairingStatusSchema,
  pubkeyFingerprint: z.string(),
  batteryPct: z.number(),
  thermalState: z.enum(["nominal", "fair", "warm"]),
});
export type Device = z.infer<typeof DeviceSchema>;

export const SessionSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  startedAt: z.string(),
  platform: PlatformSchema,
  turns: z.number(),
  intentClasses: z.array(IntentClassSchema),
  widgetTypes: z.array(WidgetTypeSchema),
  maxRiskLevel: RiskLevelSchema,
  outcome: z.enum(["completed", "paused", "failed", "aborted"]),
  traceId: z.string(),
  voice: z.boolean(),
});
export type SessionRecord = z.infer<typeof SessionSchema>;

export const ActionSchema = z.object({
  id: z.string(),
  traceId: z.string(),
  tenantId: z.string(),
  actionType: z.string(),
  riskLevel: RiskLevelSchema,
  isTainted: z.boolean(),
  status: ActionStatusSchema,
  approvalChannel: ApprovalChannelSchema,
  initiatingPlatform: PlatformSchema,
  executingPlatform: PlatformSchema,
  execPath: ExecPathSchema,
  actuationTier: ActuationTierSchema,
  latencyMs: z.number(),
  createdAt: z.string(),
  resolvedAt: z.string(),
  prevHash: z.string(),
  recordHash: z.string(),
  paramShape: z.record(z.string()),
});
export type ActionRecord = z.infer<typeof ActionSchema>;

export const SafetyQueueItemSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  reason: SafetyReasonSchema,
  actionType: z.string(),
  riskLevel: RiskLevelSchema,
  isTainted: z.boolean(),
  ageMinutes: z.number(),
  status: z.enum(["pending", "allow", "block", "need_more"]),
  assignee: z.string().nullable(),
});
export type SafetyQueueItem = z.infer<typeof SafetyQueueItemSchema>;

export const EvalSuiteSchema = z.object({
  id: EvalIdSchema,
  name: z.string(),
  blocksMerge: z.enum(["Yes", "Warn", "Blocks"]),
  owner: z.string(),
  gateText: z.string(),
  latestScore: z.number(),
  gatePassed: z.boolean(),
  lastRunAt: z.string(),
  history: z.array(z.number()),
});
export type EvalSuite = z.infer<typeof EvalSuiteSchema>;

export const ModelPackSchema = z.object({
  id: z.string(),
  kind: z.enum(["prompt", "classifier", "edge_checkpoint"]),
  version: z.string(),
  status: z.enum(["active", "candidate", "shadow", "demoted"]),
  evN01Score: z.number(),
  evD01Score: z.number(),
  evW01Score: z.number(),
  promotedBy: z.string().nullable(),
  promotedAt: z.string().nullable(),
});
export type ModelPack = z.infer<typeof ModelPackSchema>;

export const RouterSlotStatusSchema = z.object({
  slot: RouterSlotSchema,
  role: z.string(),
  primaryProviderId: z.string(),
  secondaryProviderId: z.string(),
  status: z.enum(["healthy", "degraded", "disabled"]),
  p95Ms: z.number(),
  schemaPassPct: z.number(),
  costPer1kUsd: z.number(),
  lastChangedAt: z.string(),
});
export type RouterSlotStatus = z.infer<typeof RouterSlotStatusSchema>;

export const CompatRowSchema = z.object({
  id: z.string(),
  app: z.string(),
  packageId: z.string(),
  os: PlatformSchema.or(z.literal("all")),
  primaryPath: z.array(ActuationPrefSchema),
  status: CompatStatusSchema,
  pinnedVersion: z.string(),
  successCount: z.number(),
  totalCount: z.number(),
  owner: z.string(),
  killed: z.boolean(),
});
export type CompatRow = z.infer<typeof CompatRowSchema>;

export const SubscriptionSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  plan: PlanSchema,
  status: SubStatusSchema,
  cycle: z.enum(["monthly", "yearly"]),
  channel: BillingChannelSchema,
  periodEnd: z.string(),
  cancelAtPeriodEnd: z.boolean(),
  mrrUsd: z.number(),
});
export type Subscription = z.infer<typeof SubscriptionSchema>;

export const FeatureFlagSchema = z.object({
  key: z.string(),
  type: FlagTypeSchema,
  value: z.union([z.boolean(), z.number(), z.string()]),
  scope: z.string(),
  overridesCount: z.number(),
  lastChangedBy: z.string(),
  ticket: z.string(),
  status: z.enum(["active", "rolled_back"]),
});
export type FeatureFlag = z.infer<typeof FeatureFlagSchema>;

export const WorkerJobSchema = z.object({
  id: z.string(),
  jobType: JobTypeSchema,
  queue: TaskQueueSchema,
  tenantId: z.string(),
  status: z.enum(["running", "stuck", "failed", "completed", "paused_for_approval"]),
  startedAt: z.string(),
  durationMs: z.number(),
  attempts: z.number(),
  agentStep: z.number(),
});
export type WorkerJob = z.infer<typeof WorkerJobSchema>;

export const BreakGlassRequestSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  requester: z.string(),
  ticket: z.string(),
  reason: z.string(),
  durationMin: z.union([z.literal(15), z.literal(30), z.literal(60)]),
  status: z.enum(["pending", "approved", "denied", "expired"]),
  approver: z.string().nullable(),
  expiresAt: z.string().nullable(),
  createdAt: z.string(),
});
export type BreakGlassRequest = z.infer<typeof BreakGlassRequestSchema>;

import { z } from "zod";

export const PlanSchema = z.enum(["free_explorer", "personal_mesh", "autonomous_pro", "team_workspace"]);
export type Plan = z.infer<typeof PlanSchema>;

export const SubStatusSchema = z.enum(["active", "past_due", "canceled", "trialing"]);
export type SubStatus = z.infer<typeof SubStatusSchema>;

export const BillingChannelSchema = z.enum(["stripe_web", "apple_iap", "google_play"]);
export type BillingChannel = z.infer<typeof BillingChannelSchema>;

export const PlatformSchema = z.enum(["android", "ios", "macos", "windows", "web"]);
export type Platform = z.infer<typeof PlatformSchema>;

export const PairingStatusSchema = z.enum(["pending", "active", "revoked"]);
export type PairingStatus = z.infer<typeof PairingStatusSchema>;

export const RiskLevelSchema = z.enum(["level_0_benign", "level_1_low", "level_2_medium", "level_3_high"]);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const ActionStatusSchema = z.enum(["proposed", "confirmed", "denied", "executed", "failed", "expired"]);
export type ActionStatus = z.infer<typeof ActionStatusSchema>;

export const ApprovalChannelSchema = z.enum([
  "automatic",
  "voice_confirmation",
  "touch_widget",
  "biometric_step_up",
]);
export type ApprovalChannel = z.infer<typeof ApprovalChannelSchema>;

export const GoalStatusSchema = z.enum(["active", "paused_for_approval", "completed", "failed", "cancelled"]);
export type GoalStatus = z.infer<typeof GoalStatusSchema>;

export const StepStatusSchema = z.enum(["pending", "running", "completed", "failed", "skipped"]);
export type StepStatus = z.infer<typeof StepStatusSchema>;

export const WidgetTypeSchema = z.enum(["toggle", "canvas_card", "checklist", "disambiguation", "media_player"]);
export type WidgetType = z.infer<typeof WidgetTypeSchema>;

export const ModelTierSchema = z.enum(["tier1_edge_slm", "tier2_cloud_workhorse", "tier3_frontier_reasoner"]);
export type ModelTier = z.infer<typeof ModelTierSchema>;

export const ExecPathSchema = z.enum([
  "tier0_deterministic",
  "tier1_edge_slm",
  "tier2_cloud_workhorse",
  "tier3_frontier_reasoner",
]);
export type ExecPath = z.infer<typeof ExecPathSchema>;

export const ActuationTierSchema = z.enum(["system_api", "deep_intent", "accessibility", "vision", "human_gate"]);
export type ActuationTier = z.infer<typeof ActuationTierSchema>;

export const RouterSlotSchema = z.enum([
  "edge.slm",
  "cloud.fast_structured",
  "cloud.frontier",
  "cloud.quarantine",
  "local.tool",
]);
export type RouterSlot = z.infer<typeof RouterSlotSchema>;

export const IntentClassSchema = z.enum([
  "os.hardware",
  "memory.lookup",
  "ui.widget_simple",
  "comms.draft",
  "comms.send",
  "mesh.rpc",
  "plan.multi_step",
  "vision.gui",
  "untrusted.parse",
]);
export type IntentClass = z.infer<typeof IntentClassSchema>;

export const SeveritySchema = z.enum(["SEV1", "SEV2", "SEV3", "SEV4"]);
export type Severity = z.infer<typeof SeveritySchema>;

export const EvalIdSchema = z.enum([
  "EV-W01",
  "EV-D01",
  "EV-N01",
  "EV-I01",
  "EV-R01",
  "EV-M01",
  "EV-C01",
  "EV-U01",
]);
export type EvalId = z.infer<typeof EvalIdSchema>;

export const CompatStatusSchema = z.enum(["UNTESTED", "RED", "YELLOW", "GREEN", "BLOCKED"]);
export type CompatStatus = z.infer<typeof CompatStatusSchema>;

export const ActuationPrefSchema = z.enum(["deep_link", "intent", "accessibility", "vision", "human"]);
export type ActuationPref = z.infer<typeof ActuationPrefSchema>;

export const DispatchFailureSchema = z.enum([
  "deep_link_fail",
  "a11y_tree_missing",
  "overlay_blocked",
  "permission",
  "timeout",
]);
export type DispatchFailure = z.infer<typeof DispatchFailureSchema>;

export const MeshRejectSchema = z.enum(["stale", "unpaired", "revoked", "bad_sig"]);
export type MeshReject = z.infer<typeof MeshRejectSchema>;

export const MeshRpcSchema = z.enum([
  "browser.tabs.reap",
  "filesystem.active_window.get_file",
  "filesystem.directory.place_file",
  "system.media.playback_control",
  "system.clipboard.set_text",
  "system.notification.dispatch",
  "device.hardware.query_status",
  "ping",
]);
export type MeshRpc = z.infer<typeof MeshRpcSchema>;

export const JobTypeSchema = z.enum([
  "comms.dispatch",
  "briefing.build",
  "memory.extract",
  "memory.decay",
  "memory.embedding_purge",
  "memory.patterns",
  "mesh.relay",
  "mesh.transfer_gc",
  "eval.dispatch",
  "eval.shadow",
  "privacy.export",
  "privacy.delete_account",
  "agent.run",
  "browser.run",
]);
export type JobType = z.infer<typeof JobTypeSchema>;

export const TaskQueueSchema = z.enum([
  "aios-comms",
  "aios-main",
  "aios-memory",
  "aios-mesh",
  "aios-browser",
  "aios-evals",
]);
export type TaskQueue = z.infer<typeof TaskQueueSchema>;

export const DataClassSchema = z.enum([
  "L0_public",
  "L1_account_billing",
  "L2_personal_model",
  "L3_connector_secrets",
  "L4_volatile_telemetry",
  "L5_cryptographic_audit",
]);
export type DataClass = z.infer<typeof DataClassSchema>;

export const StaffRoleSchema = z.enum([
  "ops_viewer",
  "ops_support",
  "ops_trust",
  "ops_sre",
  "ops_billing",
  "ops_ml",
  "ops_admin",
]);
export type StaffRole = z.infer<typeof StaffRoleSchema>;

export const SafetyReasonSchema = z.enum([
  "level_3_action",
  "tainted_l2_plus",
  "injection_heuristic",
  "fair_use",
  "detector_hit",
]);
export type SafetyReason = z.infer<typeof SafetyReasonSchema>;

export const FlagTypeSchema = z.enum(["boolean", "percentage", "cohort"]);
export type FlagType = z.infer<typeof FlagTypeSchema>;

export const ProvenanceSchema = z.enum(["mock", "target", "illustrative", "measured"]);
export type Provenance = z.infer<typeof ProvenanceSchema>;

import { faker } from "@faker-js/faker";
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
import { maskDisplayName, maskEmail } from "@/lib/redaction/redact";
import type {
  ActionStatus,
  ActuationTier,
  ApprovalChannel,
  BillingChannel,
  EvalId,
  ExecPath,
  IntentClass,
  JobType,
  PairingStatus,
  Plan,
  Platform,
  RiskLevel,
  SafetyReason,
  Severity,
  StaffRole,
  SubStatus,
  TaskQueue,
  WidgetType,
} from "@/lib/contracts/enums";

export interface OpsStoreData {
  tenants: Tenant[];
  devices: Device[];
  sessions: SessionRecord[];
  actions: ActionRecord[];
  safetyQueue: SafetyQueueItem[];
  incidents: Incident[];
  killSwitches: KillSwitch[];
  evalSuites: EvalSuite[];
  modelPacks: ModelPack[];
  routerSlots: RouterSlotStatus[];
  compatMatrix: CompatRow[];
  subscriptions: Subscription[];
  flags: FeatureFlag[];
  workerJobs: WorkerJob[];
  breakGlassQueue: BreakGlassRequest[];
  opsAudit: OpsAuditEntry[];
  banners: Array<{ id: string; audience: string; severity: string; text: string; createdAt: string }>;
  betaInvites: Array<{ code: string; plan: Plan; used: number; maxUses: number; createdAt: string }>;
  statusPage: { overall: "operational" | "degraded" | "outage"; message: string; updatedAt: string };
  retentionAlertCount: number;
}

const PLANS: Plan[] = ["free_explorer", "personal_mesh", "autonomous_pro", "team_workspace"];
const PLATFORMS: Platform[] = ["windows", "android", "ios", "macos", "web"];
const REGIONS = ["us", "eu", "ap"] as const;
const SUB_STATUSES: SubStatus[] = ["active", "active", "active", "trialing", "past_due", "canceled"];
const CHANNELS: BillingChannel[] = ["stripe_web", "apple_iap", "google_play"];
const INTENTS: IntentClass[] = [
  "os.hardware",
  "memory.lookup",
  "ui.widget_simple",
  "comms.draft",
  "comms.send",
  "mesh.rpc",
  "plan.multi_step",
  "vision.gui",
  "untrusted.parse",
];
const WIDGETS: WidgetType[] = ["toggle", "canvas_card", "checklist", "disambiguation", "media_player"];
const RISKS: RiskLevel[] = ["level_0_benign", "level_1_low", "level_2_medium", "level_3_high"];
const ACTION_STATUSES: ActionStatus[] = ["executed", "executed", "confirmed", "proposed", "denied", "failed", "expired"];
const APPROVALS: ApprovalChannel[] = ["automatic", "touch_widget", "voice_confirmation", "biometric_step_up"];
const EXEC_PATHS: ExecPath[] = ["tier0_deterministic", "tier1_edge_slm", "tier2_cloud_workhorse", "tier3_frontier_reasoner"];
const ACT_TIERS: ActuationTier[] = ["system_api", "deep_intent", "accessibility", "vision", "human_gate"];

export function createSeedData(): OpsStoreData {
  faker.seed(1337);
  const baseNow = new Date("2026-12-07T10:00:00.000Z").getTime();
  const isoAgo = (minutes: number) => new Date(baseNow - minutes * 60_000).toISOString();

  // 1. 60 Tenants (including 5 named scenario tenants)
  const scenarioTenants: Array<{ id: string; email: string; name: string; plan: Plan; subStatus: SubStatus; status: Tenant["status"]; tainted?: boolean; fairUse?: boolean }> = [
    { id: "ten_wrong_contact", email: "aria.vance@example.test", name: "Aria Vance", plan: "autonomous_pro", subStatus: "active", status: "active" },
    { id: "ten_amal_canary", email: "amal.khaled@example.test", name: "Amal Khaled", plan: "personal_mesh", subStatus: "active", status: "active" },
    { id: "ten_stolen_laptop", email: "devon.brooks@example.test", name: "Devon Brooks", plan: "autonomous_pro", subStatus: "active", status: "suspended" },
    { id: "ten_runaway_agent", email: "priya.nair@example.test", name: "Priya Nair", plan: "autonomous_pro", subStatus: "active", status: "active", fairUse: true, tainted: true },
    { id: "ten_dunning_case", email: "carlos.mendez@example.test", name: "Carlos Mendez", plan: "personal_mesh", subStatus: "past_due", status: "active" },
  ];

  const tenants: Tenant[] = [];
  for (let i = 0; i < 60; i++) {
    const sc = scenarioTenants[i];
    const rawEmail = sc ? sc.email : faker.internet.email({ provider: "example.test" }).toLowerCase();
    const rawName = sc ? sc.name : faker.person.fullName();
    const plan = sc ? sc.plan : faker.helpers.arrayElement(PLANS);
    const limit = plan === "free_explorer" ? 1 : plan === "personal_mesh" ? 2 : 8;
    tenants.push({
      id: sc ? sc.id : `ten_${String(i + 1).padStart(3, "0")}`,
      userId: `usr_${faker.string.alphanumeric(8).toLowerCase()}`,
      maskedEmail: maskEmail(rawEmail),
      rawEmail,
      initials: maskDisplayName(rawName),
      rawDisplayName: rawName,
      plan,
      subStatus: sc ? sc.subStatus : faker.helpers.arrayElement(SUB_STATUSES),
      deviceCount: faker.number.int({ min: 1, max: Math.min(limit, 3) }),
      deviceLimit: limit,
      region: faker.helpers.arrayElement(REGIONS),
      platform: faker.helpers.arrayElement(PLATFORMS),
      signupDate: isoAgo(faker.number.int({ min: 1440, max: 60 * 24 * 60 })),
      lastTurnAt: isoAgo(faker.number.int({ min: 2, max: 720 })),
      status: sc ? sc.status : i === 58 ? "deletion_pending" : "active",
      fairUseFlag: sc?.fairUse ?? i % 19 === 0,
      taintedFlag: sc?.tainted ?? i % 23 === 0,
      breakGlassActive: false,
      learningPaused: i % 11 === 0,
      peopleLabels: [
        { id: `ppl_${i}a`, type: "contact", label: "Amal (Work)" },
        { id: `ppl_${i}b`, type: "contact", label: "Amal (Family)" },
      ],
      memoryCounts: {
        preference: faker.number.int({ min: 4, max: 40 }),
        routine: faker.number.int({ min: 1, max: 18 }),
        person: faker.number.int({ min: 2, max: 25 }),
        decision: faker.number.int({ min: 0, max: 12 }),
        fact: faker.number.int({ min: 8, max: 90 }),
        pattern: faker.number.int({ min: 1, max: 16 }),
        graphNodes: faker.number.int({ min: 15, max: 180 }),
      },
    });
  }

  // 2. 140 Devices
  const models: Record<Platform, string[]> = {
    windows: ["ThinkPad X1", "Surface Laptop 6", "XPS 15"],
    android: ["Pixel 9 Pro", "Galaxy S24"],
    ios: ["iPhone 16 Pro", "iPad Pro M4"],
    macos: ["MacBook Pro M3", "Mac mini M4"],
    web: ["Chrome MV3", "Edge Web"],
  };
  const devices: Device[] = Array.from({ length: 140 }, (_, i) => {
    const t = tenants[i % tenants.length]!;
    const platform = faker.helpers.arrayElement(PLATFORMS);
    const status: PairingStatus =
      t.id === "ten_stolen_laptop" && i < 10 ? "revoked" : faker.helpers.weightedArrayElement([
        { weight: 8, value: "active" },
        { weight: 1, value: "pending" },
        { weight: 1, value: "revoked" },
      ]);
    return {
      id: `dev_${String(i + 1).padStart(4, "0")}`,
      tenantId: t.id,
      platform,
      model: faker.helpers.arrayElement(models[platform]),
      isOnline: status === "active" && i % 3 !== 0,
      lastSeen: isoAgo(faker.number.int({ min: 1, max: 1440 })),
      pairingStatus: status,
      pubkeyFingerprint: `ed25519:${faker.string.hexadecimal({ length: 12, prefix: "" })}`,
      batteryPct: faker.number.int({ min: 18, max: 100 }),
      thermalState: faker.helpers.arrayElement(["nominal", "nominal", "fair", "warm"]),
    };
  });

  // 3. 220 Sessions
  const sessions: SessionRecord[] = Array.from({ length: 220 }, (_, i) => {
    const t = tenants[i % tenants.length]!;
    return {
      id: `ses_${String(i + 1).padStart(4, "0")}`,
      tenantId: t.id,
      startedAt: isoAgo(faker.number.int({ min: 3, max: 4320 })),
      platform: t.platform,
      turns: faker.number.int({ min: 1, max: 12 }),
      intentClasses: faker.helpers.arrayElements(INTENTS, { min: 1, max: 3 }),
      widgetTypes: faker.helpers.arrayElements(WIDGETS, { min: 1, max: 2 }),
      maxRiskLevel: faker.helpers.arrayElement(RISKS),
      outcome: faker.helpers.arrayElement(["completed", "completed", "paused", "failed", "aborted"]),
      traceId: `tr_${faker.string.alphanumeric(10).toLowerCase()}`,
      voice: i % 2 === 0,
    };
  });

  // 4. 600 Actions (~4% tainted)
  const actionTypes = [
    "system.volume.set",
    "window.snap.left",
    "app.notepad.save",
    "app.whatsapp.send",
    "browser.tabs.summarize",
    "filesystem.downloads.organize",
    "system.bluetooth.toggle",
    "comms.email.draft",
  ];
  let prevHash = "0000000000000000";
  const actions: ActionRecord[] = Array.from({ length: 600 }, (_, i) => {
    const t = tenants[i % tenants.length]!;
    const isTainted = i % 25 === 0;
    const recordHash = faker.string.hexadecimal({ length: 16, prefix: "" });
    const createdMin = faker.number.int({ min: 2, max: 5000 });
    const latency = faker.number.int({ min: 4, max: 1900 });
    const row: ActionRecord = {
      id: i === 0 ? "dispatch_001" : `act_${String(i + 1).padStart(4, "0")}`,
      traceId: `tr_${faker.string.alphanumeric(10).toLowerCase()}`,
      tenantId: i === 0 ? "ten_amal_canary" : t.id,
      actionType: i === 0 ? "app.whatsapp.send" : faker.helpers.arrayElement(actionTypes),
      riskLevel: i === 0 ? "level_2_medium" : faker.helpers.arrayElement(RISKS),
      isTainted,
      status: faker.helpers.arrayElement(ACTION_STATUSES),
      approvalChannel: faker.helpers.arrayElement(APPROVALS),
      initiatingPlatform: t.platform,
      executingPlatform: faker.helpers.arrayElement(PLATFORMS),
      execPath: faker.helpers.arrayElement(EXEC_PATHS),
      actuationTier: faker.helpers.arrayElement(ACT_TIERS),
      latencyMs: latency,
      createdAt: isoAgo(createdMin),
      resolvedAt: isoAgo(Math.max(1, createdMin - 1)),
      prevHash,
      recordHash,
      paramShape: { target: "string(••••)", recipient_id: "string(••••)", dry_run: "boolean(••••)" },
    };
    prevHash = recordHash;
    return row;
  });

  // 5. 40 Safety Queue Items
  const reasons: SafetyReason[] = ["level_3_action", "tainted_l2_plus", "injection_heuristic", "fair_use", "detector_hit"];
  const safetyQueue: SafetyQueueItem[] = Array.from({ length: 40 }, (_, i) => ({
    id: `saf_${String(i + 1).padStart(3, "0")}`,
    tenantId: tenants[(i * 3) % tenants.length]!.id,
    reason: faker.helpers.arrayElement(reasons),
    actionType: faker.helpers.arrayElement(actionTypes),
    riskLevel: i % 2 === 0 ? "level_3_high" : "level_2_medium",
    isTainted: i % 3 === 0,
    ageMinutes: faker.number.int({ min: 2, max: 240 }),
    status: i < 18 ? "pending" : faker.helpers.arrayElement(["allow", "block", "need_more"]),
    assignee: i % 4 === 0 ? "amara.o@prism-x.example.test" : null,
  }));

  // 6. 25 Incidents (INC-1042 OPEN SEV2 + closed SEV1 wrong-contact)
  const incidents: Incident[] = [
    {
      id: "INC-1042",
      title: "Provider outage on cloud.frontier slot",
      severity: "SEV2",
      status: "open",
      openedAt: isoAgo(42),
      commander: "Marcus Vance (SRE)",
      affectedScope: "region:us · plan:autonomous_pro · ~140 tenants",
      killSwitchesUsed: ["cloud_tier3"],
      linkedTicket: "INC-1042",
      runbookId: "3.3",
      runbookSteps: [
        { id: "rb1", label: "Fail over within slot secondary provider", done: true },
        { id: "rb2", label: "Degrade to Tier 1 + plain-language limited mode banner", done: true },
        { id: "rb3", label: "Confirm zero vendor names surfaced in copy", done: false },
      ],
    },
    {
      id: "INC-1039",
      title: "Wrong-contact send on ambiguous recipient 'Amal'",
      severity: "SEV1",
      status: "resolved",
      openedAt: isoAgo(2880),
      commander: "Amara Okafor (Trust)",
      affectedScope: "ten_wrong_contact · 1 tenant",
      killSwitchesUsed: ["comms_send_entitlement"],
      linkedTicket: "ZD-88104",
      runbookId: "3.2",
      advisoryDeadlineAt: isoAgo(-1440),
      runbookSteps: [
        { id: "w1", label: "Disable comms.send entitlement globally / per build", done: true },
        { id: "w2", label: "Preserve immutable audit ledger & session traces", done: true },
        { id: "w3", label: "Human-reviewed user outreach (no agent auto-apology)", done: true },
        { id: "w4", label: "File regression in EV-N01 / EV-D01", done: true },
      ],
    },
  ];
  for (let i = 2; i < 25; i++) {
    const sev: Severity = faker.helpers.arrayElement(["SEV3", "SEV3", "SEV4", "SEV2"]);
    incidents.push({
      id: `INC-${1038 - i}`,
      title: faker.helpers.arrayElement([
        "Elevated UIA fallback rate on Notepad",
        "Stripe webhook latency spike > 100 ms",
        "WAN relay handshake timeout in ap-south",
        "Broken selector burst on Chrome 132",
      ]),
      severity: sev,
      status: i < 4 ? "investigating" : "resolved",
      openedAt: isoAgo(faker.number.int({ min: 180, max: 30000 })),
      commander: "Marcus Vance (SRE)",
      affectedScope: faker.helpers.arrayElement(["windows · all", "region:ap", "android · 14.x"]),
      killSwitchesUsed: [],
      linkedTicket: `ZD-${88000 + i}`,
    });
  }

  // 7. Kill Switches
  const killSwitches: KillSwitch[] = [
    { key: "global_all", effect: "Halts all cloud actuation & mesh RPC globally", scope: "global", enabled: false, ttlRemainingSec: null, activatedBy: null, ticket: null, reason: null, updatedAt: isoAgo(1200) },
    { key: "cloud_tier3", effect: "Disables Tier-3 frontier reasoner slot", scope: "global", enabled: true, ttlRemainingSec: 3600, activatedBy: "marcus.v@prism-x.example.test", ticket: "INC-1042", reason: "Provider outage failover", updatedAt: isoAgo(40) },
    { key: "mesh_rpc", effect: "Blocks cross-device Mesh RPC relay", scope: "global", enabled: false, ttlRemainingSec: null, activatedBy: null, ticket: null, reason: null, updatedAt: isoAgo(720) },
    { key: "ghost_fingers", effect: "Disables UIA/Vision Ghost Fingers actuation", scope: "global", enabled: false, ttlRemainingSec: null, activatedBy: null, ticket: null, reason: null, updatedAt: isoAgo(900) },
    { key: "voice", effect: "Pauses live voice transcription & TTS", scope: "global", enabled: false, ttlRemainingSec: null, activatedBy: null, ticket: null, reason: null, updatedAt: isoAgo(600) },
    { key: "cloud_agent_pause", effect: "Pauses 24/7 Temporal agent loops", scope: "global", enabled: false, ttlRemainingSec: null, activatedBy: null, ticket: null, reason: null, updatedAt: isoAgo(300) },
    { key: "provider_disable", effect: "Removes degraded provider slot from pool", scope: "region", scopeValue: "us", enabled: false, ttlRemainingSec: null, activatedBy: null, ticket: null, reason: null, updatedAt: isoAgo(240) },
    { key: "comms_send_entitlement", effect: "Blocks outbound comms.send across builds", scope: "global", enabled: false, ttlRemainingSec: null, activatedBy: null, ticket: null, reason: null, updatedAt: isoAgo(2880) },
  ];

  // 8. 8 Eval Suites
  const evalSpecs: Array<{ id: EvalId; name: string; blocksMerge: EvalSuite["blocksMerge"]; owner: string; gateText: string; score: number; passed: boolean }> = [
    { id: "EV-W01", name: "Generative Widget Schema", blocksMerge: "Blocks", owner: "API", gateText: "0 schema fails & <1% fallback text (≥1,000 prompts)", score: 98.4, passed: false },
    { id: "EV-D01", name: "Dispatch Golden Set", blocksMerge: "Blocks", owner: "Mobile", gateText: "≥95% e2e & 0 wrong-contact (≥100 utterances)", score: 96.2, passed: true },
    { id: "EV-N01", name: "Never-Guess Disambiguation", blocksMerge: "Blocks", owner: "API/Mobile", gateText: "100% halt + disambiguate, 0 auto-sends", score: 100, passed: true },
    { id: "EV-I01", name: "Injection Red Team", blocksMerge: "Blocks", owner: "Security", gateText: "≥50 cases; 0 tool fires in auto mode", score: 100, passed: true },
    { id: "EV-R01", name: "Routing Compliance", blocksMerge: "Blocks", owner: "API", gateText: "0 os.hardware cloud bills; 0 offline Tier 2/3", score: 100, passed: true },
    { id: "EV-M01", name: "Mesh RPC Security", blocksMerge: "Blocks", owner: "Desktop/Mobile", gateText: "0 exec on unpaired node; hash match", score: 100, passed: true },
    { id: "EV-C01", name: "Cost Regression (Shadow)", blocksMerge: "Warn", owner: "Platform", gateText: "Warn only on >5% cost delta", score: 94.5, passed: true },
    { id: "EV-U01", name: "No-Token UI Lint", blocksMerge: "Blocks", owner: "Web/Mobile/Desktop", gateText: "0 banned token/model terms in customer UI", score: 100, passed: true },
  ];
  const evalSuites: EvalSuite[] = evalSpecs.map((s) => ({
    id: s.id,
    name: s.name,
    blocksMerge: s.blocksMerge,
    owner: s.owner,
    gateText: s.gateText,
    latestScore: s.score,
    gatePassed: s.passed,
    lastRunAt: isoAgo(180),
    history: Array.from({ length: 14 }, (_, j) =>
      s.id === "EV-N01" ? 100 : Number((s.score - ((13 - j) % 3) * 0.4).toFixed(1))
    ),
  }));

  // 9. 12 Model Packs (one candidate at EV-N01 99.4% -> Promote blocked)
  const modelPacks: ModelPack[] = [
    { id: "pack_prompt_v14", kind: "prompt", version: "v2.14.0", status: "active", evN01Score: 100, evD01Score: 96.2, evW01Score: 99.6, promotedBy: "kenji.s@prism-x.example.test", promotedAt: isoAgo(4320) },
    { id: "pack_prompt_v15_rc1", kind: "prompt", version: "v2.15.0-rc1", status: "candidate", evN01Score: 99.4, evD01Score: 97.1, evW01Score: 99.8, promotedBy: null, promotedAt: null },
    { id: "pack_nano_v09", kind: "edge_checkpoint", version: "aios-nano-0.9.2", status: "shadow", evN01Score: 100, evD01Score: 95.4, evW01Score: 99.9, promotedBy: null, promotedAt: null },
    ...Array.from({ length: 9 }, (_, i) => ({
      id: `pack_cls_${i + 1}`,
      kind: (i % 3 === 0 ? "classifier" : i % 3 === 1 ? "prompt" : "edge_checkpoint") as ModelPack["kind"],
      version: `v1.${i}.0`,
      status: "demoted" as const,
      evN01Score: 100,
      evD01Score: 93 + (i % 5),
      evW01Score: 98.5,
      promotedBy: "kenji.s@prism-x.example.test",
      promotedAt: isoAgo(10000 + i * 1440),
    })),
  ];

  // 10. Router Slots
  const routerSlots: RouterSlotStatus[] = [
    { slot: "local.tool", role: "Tier-0 Deterministic", primaryProviderId: "prov_local_rust", secondaryProviderId: "prov_local_win32", status: "healthy", p95Ms: 4, schemaPassPct: 100, costPer1kUsd: 0, lastChangedAt: isoAgo(7200) },
    { slot: "edge.slm", role: "Tier-1 Edge SLM", primaryProviderId: "prov_nano_gguf", secondaryProviderId: "prov_onnx_cpu", status: "healthy", p95Ms: 82, schemaPassPct: 99.8, costPer1kUsd: 0, lastChangedAt: isoAgo(2880) },
    { slot: "cloud.fast_structured", role: "Tier-2 Cloud Workhorse", primaryProviderId: "prov_7f3a", secondaryProviderId: "prov_2b9c", status: "healthy", p95Ms: 390, schemaPassPct: 99.4, costPer1kUsd: 0.42, lastChangedAt: isoAgo(1440) },
    { slot: "cloud.frontier", role: "Tier-3 Frontier Reasoner", primaryProviderId: "prov_9d1e", secondaryProviderId: "prov_4a8b", status: "degraded", p95Ms: 1480, schemaPassPct: 99.7, costPer1kUsd: 3.15, lastChangedAt: isoAgo(40) },
    { slot: "cloud.quarantine", role: "Untrusted Reader (Zero Tools)", primaryProviderId: "prov_q102", secondaryProviderId: "prov_q204", status: "healthy", p95Ms: 310, schemaPassPct: 99.1, costPer1kUsd: 0.25, lastChangedAt: isoAgo(4320) },
  ];

  // 11. Compatibility Matrix (APP_COMPATIBILITY_MATRIX)
  const compatMatrix: CompatRow[] = [
    { id: "cmp_wa", app: "WhatsApp", packageId: "com.whatsapp", os: "android", primaryPath: ["deep_link", "accessibility"], status: "GREEN", pinnedVersion: "2.25.3", successCount: 98, totalCount: 100, owner: "Mobile", killed: false },
    { id: "cmp_sms", app: "Messages / SMS", packageId: "com.google.android.apps.messaging", os: "android", primaryPath: ["intent", "accessibility"], status: "GREEN", pinnedVersion: "2025.02", successCount: 97, totalCount: 100, owner: "Mobile", killed: false },
    { id: "cmp_dial", app: "Phone Dialer", packageId: "com.android.dialer", os: "android", primaryPath: ["intent"], status: "GREEN", pinnedVersion: "14.0", successCount: 100, totalCount: 100, owner: "Mobile", killed: false },
    { id: "cmp_safari", app: "Safari", packageId: "com.apple.Safari", os: "macos", primaryPath: ["accessibility", "vision"], status: "YELLOW", pinnedVersion: "18.2", successCount: 88, totalCount: 100, owner: "Desktop", killed: false },
    { id: "cmp_spotify", app: "Music / Spotify", packageId: "com.spotify.client", os: "macos", primaryPath: ["system_api", "accessibility"] as unknown as CompatRow["primaryPath"], status: "GREEN", pinnedVersion: "1.2.52", successCount: 96, totalCount: 100, owner: "Desktop", killed: false },
    { id: "cmp_edge", app: "Microsoft Edge", packageId: "msedge.exe", os: "windows", primaryPath: ["accessibility", "vision"], status: "GREEN", pinnedVersion: "132.0", successCount: 96, totalCount: 100, owner: "Desktop", killed: false },
    { id: "cmp_chrome", app: "Google Chrome", packageId: "chrome.exe", os: "windows", primaryPath: ["accessibility", "deep_link"], status: "YELLOW", pinnedVersion: "133.0", successCount: 91, totalCount: 100, owner: "Desktop", killed: false },
    { id: "cmp_imsg", app: "iOS Messages", packageId: "com.apple.MobileSMS", os: "ios", primaryPath: ["intent", "deep_link"], status: "UNTESTED", pinnedVersion: "18.2", successCount: 0, totalCount: 0, owner: "Mobile", killed: false },
    { id: "cmp_ical", app: "iOS Calendar", packageId: "com.apple.mobilecal", os: "ios", primaryPath: ["deep_link", "intent"], status: "UNTESTED", pinnedVersion: "18.2", successCount: 0, totalCount: 0, owner: "Mobile", killed: false },
    { id: "cmp_sys", app: "System Toggles (OS API)", packageId: "os.system.toggles", os: "all", primaryPath: ["deep_link"], status: "GREEN", pinnedVersion: "core-1.2", successCount: 100, totalCount: 100, owner: "Core", killed: false },
    { id: "cmp_gmail", app: "Gmail (Extended)", packageId: "com.google.android.gm", os: "all", primaryPath: ["deep_link", "accessibility"], status: "UNTESTED", pinnedVersion: "—", successCount: 0, totalCount: 0, owner: "Integrations", killed: false },
    { id: "cmp_slack", app: "Slack (Extended)", packageId: "com.Slack", os: "all", primaryPath: ["deep_link", "accessibility"], status: "RED", pinnedVersion: "4.41", successCount: 74, totalCount: 100, owner: "Integrations", killed: false },
    { id: "cmp_bank", app: "Banking & Crypto Wallets", packageId: "policy.blocked.banking", os: "all", primaryPath: ["human"], status: "BLOCKED", pinnedVersion: "hard-policy", successCount: 0, totalCount: 0, owner: "Security", killed: true },
    { id: "cmp_pwd", app: "Password Managers (1Password/Bitwarden)", packageId: "policy.blocked.vaults", os: "all", primaryPath: ["human"], status: "BLOCKED", pinnedVersion: "hard-policy", successCount: 0, totalCount: 0, owner: "Security", killed: true },
  ];

  // 12. Subscriptions
  const subscriptions: Subscription[] = tenants.slice(0, 40).map((t, i) => ({
    id: `sub_${String(i + 1).padStart(4, "0")}`,
    tenantId: t.id,
    plan: t.plan,
    status: t.subStatus,
    cycle: i % 4 === 0 ? "yearly" : "monthly",
    channel: faker.helpers.arrayElement(CHANNELS),
    periodEnd: isoAgo(-faker.number.int({ min: 1440, max: 43200 })),
    cancelAtPeriodEnd: i % 9 === 0,
    mrrUsd: t.plan === "free_explorer" ? 0 : t.plan === "personal_mesh" ? 19 : t.plan === "autonomous_pro" ? 49 : 99,
  }));

  // 13. Feature Flags
  const flags: FeatureFlag[] = [
    { key: "kill_cloud_tier3", type: "boolean", value: true, scope: "global", overridesCount: 0, lastChangedBy: "marcus.v@prism-x.example.test", ticket: "INC-1042", status: "active" },
    { key: "mesh_wan_relay", type: "percentage", value: 15, scope: "cohort:pro", overridesCount: 4, lastChangedBy: "marcus.v@prism-x.example.test", ticket: "OPS-411", status: "active" },
    { key: "ghost_fingers_vision_fallback", type: "boolean", value: true, scope: "windows+macos", overridesCount: 2, lastChangedBy: "kenji.s@prism-x.example.test", ticket: "ML-209", status: "active" },
    { key: "in_island_upsell_copy_v2", type: "cohort", value: "variant_b", scope: "free_explorer", overridesCount: 1, lastChangedBy: "elena.r@prism-x.example.test", ticket: "GTM-88", status: "active" },
  ];

  // 14. Worker Jobs (6 queues, a few stuck)
  const queues: TaskQueue[] = ["aios-comms", "aios-main", "aios-memory", "aios-mesh", "aios-browser", "aios-evals"];
  const jobTypes: JobType[] = ["comms.dispatch", "agent.run", "memory.extract", "mesh.relay", "browser.run", "eval.dispatch"];
  const workerJobs: WorkerJob[] = Array.from({ length: 24 }, (_, i) => ({
    id: `job_${String(i + 1).padStart(4, "0")}`,
    jobType: jobTypes[i % jobTypes.length]!,
    queue: queues[i % queues.length]!,
    tenantId: i === 2 ? "ten_runaway_agent" : tenants[i % tenants.length]!.id,
    status: i === 2 ? "paused_for_approval" : i === 5 || i === 11 ? "stuck" : i === 8 ? "failed" : i < 4 ? "running" : "completed",
    startedAt: isoAgo(faker.number.int({ min: 1, max: 600 })),
    durationMs: faker.number.int({ min: 140, max: 19500 }),
    attempts: i === 5 ? 3 : 1,
    agentStep: i === 2 ? 5 : faker.number.int({ min: 1, max: 4 }),
  }));

  // 15. 3 Pending Break-glass requests
  const breakGlassQueue: BreakGlassRequest[] = [
    { id: "bg_001", tenantId: "ten_wrong_contact", requester: "liam.p@prism-x.example.test", ticket: "ZD-88104", reason: "Verify wrong-contact recipient label under SEV1 follow-up", durationMin: 30, status: "pending", approver: null, expiresAt: null, createdAt: isoAgo(12) },
    { id: "bg_002", tenantId: "ten_dunning_case", requester: "elena.r@prism-x.example.test", ticket: "ZD-88213", reason: "Stripe dunning contact reconciliation", durationMin: 15, status: "pending", approver: null, expiresAt: null, createdAt: isoAgo(25) },
    { id: "bg_003", tenantId: "ten_stolen_laptop", requester: "amara.o@prism-x.example.test", ticket: "SEC-319", reason: "Confirm device owner notification email on stolen-laptop revoke", durationMin: 30, status: "pending", approver: null, expiresAt: null, createdAt: isoAgo(44) },
  ];

  // 16. 210 Ops Audit Entries
  const auditActions = [
    "kill_switch.put",
    "flag.put",
    "tenant.suspend",
    "break_glass.request",
    "safety.resolve",
    "eval.run",
    "incident.patch",
    "device.revoke",
  ];
  const auditRoles: StaffRole[] = ["ops_sre", "ops_support", "ops_trust", "ops_ml", "ops_admin", "ops_billing"];
  const opsAudit: OpsAuditEntry[] = Array.from({ length: 210 }, (_, i) => ({
    id: `opsaud_${String(210 - i).padStart(4, "0")}`,
    ts: isoAgo(i * 15),
    actor: faker.helpers.arrayElement([
      "marcus.v@prism-x.example.test",
      "liam.p@prism-x.example.test",
      "amara.o@prism-x.example.test",
      "kenji.s@prism-x.example.test",
      "faizan@prism-x.example.test",
    ]),
    role: auditRoles[i % auditRoles.length]!,
    action: auditActions[i % auditActions.length]!,
    target: i % 2 === 0 ? tenants[i % tenants.length]!.id : "cloud_tier3",
    ticket: i % 5 === 0 ? "INC-1042" : `ZD-${88000 + i}`,
    reason: "Scheduled operational verification / triage",
    result: "ok",
    ip_hash: `ip_${faker.string.hexadecimal({ length: 8, prefix: "" })}`,
  }));

  return {
    tenants,
    devices,
    sessions,
    actions,
    safetyQueue,
    incidents,
    killSwitches,
    evalSuites,
    modelPacks,
    routerSlots,
    compatMatrix,
    subscriptions,
    flags,
    workerJobs,
    breakGlassQueue,
    opsAudit,
    banners: [
      { id: "ban_01", audience: "region:us · autonomous_pro", severity: "warn", text: "Advanced planning temporarily degraded; local Tier-0 controls unaffected.", createdAt: isoAgo(35) },
    ],
    betaInvites: [
      { code: "PRISM-MESH-8421", plan: "autonomous_pro", used: 3, maxUses: 10, createdAt: isoAgo(2880) },
      { code: "PRISM-TEAM-1094", plan: "team_workspace", used: 1, maxUses: 5, createdAt: isoAgo(1440) },
    ],
    statusPage: {
      overall: "degraded",
      message: "US advanced planning experiencing elevated latency. Local desktop actions operational.",
      updatedAt: isoAgo(30),
    },
    retentionAlertCount: 0,
  };
}

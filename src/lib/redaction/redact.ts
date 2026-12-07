export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "••••";
  const dParts = domain.split(".");
  const dHead = dParts[0]?.[0] ?? "x";
  const tld = dParts.slice(1).join(".") || "test";
  return `${local[0] ?? "u"}•••@${dHead}•••.${tld}`;
}

export function maskDisplayName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "••";
  return parts.map((p) => `${p[0]?.toUpperCase() ?? ""}.`).join(" ");
}

export function maskDeviceLabel(platform: string, model: string): string {
  return `${platform} · ${model}`;
}

export function shapeOnly(obj: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = Array.isArray(v) ? "array(••••)" : `${typeof v}(••••)`;
  }
  return out;
}

export const ZERO_KNOWLEDGE_EXCLUDED = [
  "Edge Vault / Local-First SQLCipher Memory Content",
  "Connector OAuth Secrets (L3)",
  "Raw Voice Audio & Screen Frames (L4)",
  "WAN Relay Encrypted Payloads",
  "User Biometric Templates",
] as const;

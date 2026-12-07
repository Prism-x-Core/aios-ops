"use client";

import { OpsPageHeader, OpsPanel } from "@/components/ops/PageHeader";

export default function PlatformPage() {
  return (
    <div className="space-y-6">
      <OpsPageHeader
        eyebrow="PLATFORM // CONTRACTS & CANARIES"
        title="Developer & Platform"
        description="@aios/contracts version skew matrix (N±1), webhook debugger, and synthetic dispatch canaries."
      />
      <OpsPanel title="Contract Skew & Synthetic Canaries" accent="neon">
        <div className="space-y-2 font-mono text-xs">
          <p className="text-neon">@aios/contracts semver: 0.4.2 (Desktop · Android · iOS · Web)</p>
          <p className="text-ink-muted">Skew rule: reject client protocol newer than N+1 or older than N-1.</p>
          <p className="text-ink-muted">Synthetic Canary &quot;Amal ×2&quot; Never-Guess: PASS (100%)</p>
        </div>
      </OpsPanel>
    </div>
  );
}

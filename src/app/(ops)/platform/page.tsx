"use client";

export default function PlatformPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl font-bold text-ink">Developer &amp; Platform</h1>
        <p className="text-xs text-ink-muted">
          @aios/contracts version skew matrix (N±1), webhook debugger, and synthetic dispatch canaries.
        </p>
      </div>
      <div className="rounded-panel border border-border bg-surface-1 p-4 font-mono text-xs">
        <p className="text-neon">@aios/contracts semver: 0.4.2 (Desktop · Android · iOS · Web)</p>
        <p className="mt-2 text-ink-muted">Skew rule: reject client protocol newer than N+1 or older than N-1.</p>
        <p className="mt-2 text-ink-muted">Synthetic Canary &quot;Amal ×2&quot; Never-Guess: PASS (100%)</p>
      </div>
    </div>
  );
}

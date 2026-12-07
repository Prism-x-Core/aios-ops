"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint, Lock, ShieldCheck } from "lucide-react";
import { STAFF_PERSONAS } from "@/lib/rbac/roles";
import { useOps } from "@/components/ops/OpsProvider";

export default function OpsLoginPage() {
  const router = useRouter();
  const { setPersona, setSignedIn } = useOps();
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bg p-4">
      {/* Dark circuit motif at 5% opacity max */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 600"
        fill="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.05]"
      >
        <path d="M0 180 H320 L380 120 H760 L820 180 H1200" stroke="#00FF6A" strokeWidth="2" />
        <path d="M0 420 H410 L460 470 H880 L940 420 H1200" stroke="#00FF6A" strokeWidth="2" />
      </svg>

      <div className="relative z-10 w-full max-w-md space-y-6 rounded-panel border border-border-strong bg-surface-1 p-7">
        <div className="space-y-2">
          <p className="font-display text-xl font-bold tracking-[0.16em] text-white">
            PRISM<span className="text-neon">X</span> · OPS
          </p>
          <p className="font-mono text-xs text-ink-muted">
            Surface 3 — Internal Operations Control Plane
          </p>
        </div>

        <div className="rounded-ops border border-sem-warn/40 bg-sem-warn/10 p-3 text-xs text-sem-warn">
          Prism staff &amp; contractors only · Private VPC / Cloudflare Access · IP allowlist enforced.
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-ops bg-neon text-xs font-semibold text-black hover:bg-neon-hover"
          >
            <ShieldCheck className="h-4 w-4" />
            Continue with Okta SSO
          </button>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-ops border border-border-strong bg-surface-2 text-xs font-medium text-ink hover:border-neon/50"
          >
            <Lock className="h-4 w-4 text-neon" />
            Continue with Google Workspace
          </button>
        </div>

        <div className="rounded-ops border border-border bg-surface-2 p-3 text-xs text-ink-muted">
          <p className="flex items-center gap-1.5 font-mono text-[11px] text-ink">
            <Fingerprint className="h-3.5 w-3.5 text-neon" />
            WebAuthn Step-Up Required for Destructive Ops
          </p>
          <p className="mt-1">
            Global kill switches, GDPR deletes, RBAC edits, and Temporal terminates prompt for hardware key verification.
          </p>
        </div>
      </div>

      {/* 8-Persona Mock SSO Picker Modal */}
      {pickerOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg rounded-panel border border-border-strong bg-surface-1 p-5">
            <h2 className="font-display text-base font-semibold text-ink">Select Mock Staff Persona</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Simulates Okta / Google Workspace SSO claim with least-privilege RBAC.
            </p>
            <div className="mt-4 grid max-h-80 gap-2 overflow-y-auto">
              {STAFF_PERSONAS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPersona(p);
                    setSignedIn(true);
                    router.push("/");
                  }}
                  className="flex items-center justify-between rounded-ops border border-border bg-surface-2 px-3 py-2 text-left hover:border-neon/60"
                >
                  <div>
                    <p className="text-xs font-semibold text-ink">{p.name}</p>
                    <p className="font-mono text-[11px] text-ink-muted">{p.title} · {p.email}</p>
                  </div>
                  <span className="rounded bg-neon-deep/60 px-2 py-0.5 font-mono text-[11px] text-neon">
                    {p.role}
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="h-8 rounded-ops border border-border-strong px-3 text-xs text-ink-muted"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

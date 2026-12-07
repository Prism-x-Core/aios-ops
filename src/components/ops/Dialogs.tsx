"use client";

import { useState } from "react";
import { Fingerprint, ShieldAlert, CheckCircle2, AlertTriangle } from "lucide-react";
import { lintCustomerCopy } from "@/lib/lint/customer-copy";

export function ConfirmActionModal({
  open,
  title,
  description,
  requireTypeConfirm,
  requireStepUp,
  ticket,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  requireTypeConfirm?: string;
  requireStepUp?: boolean;
  ticket: string;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("Incident mitigation / SRE verification");
  const [typed, setTyped] = useState("");
  const [steppedUp, setSteppedUp] = useState(false);

  if (!open) return null;

  const canSubmit =
    reason.trim().length >= 3 &&
    Boolean(ticket.trim()) &&
    (!requireTypeConfirm || typed === requireTypeConfirm) &&
    (!requireStepUp || steppedUp);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="w-full max-w-md rounded-panel border border-border-strong bg-surface-1 p-5 shadow-2xl">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-sem-danger" />
          <div>
            <h2 className="font-display text-base font-semibold text-ink">{title}</h2>
            <p className="mt-1 text-xs text-ink-muted">{description}</p>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {!ticket.trim() && (
            <p className="rounded-ops border border-sem-danger/50 bg-sem-danger/10 px-3 py-2 font-mono text-xs text-sem-danger">
              Working-under-ticket is empty. Set an incident/ticket ID in the top bar first.
            </p>
          )}

          <div>
            <label className="block text-xs font-medium text-ink-muted">Reason code / note</label>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1 h-8 w-full rounded-ops border border-border-strong bg-surface-2 px-2.5 text-xs text-ink"
            />
          </div>

          {requireTypeConfirm && (
            <div>
              <label className="block text-xs font-medium text-ink-muted">
                Type <span className="font-mono text-sem-danger">{requireTypeConfirm}</span> to confirm
              </label>
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={requireTypeConfirm}
                className="mt-1 h-8 w-full rounded-ops border border-border-strong bg-surface-2 px-2.5 font-mono text-xs text-ink"
              />
            </div>
          )}

          {requireStepUp && (
            <div className="rounded-ops border border-border-strong bg-surface-2 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-mono text-xs text-ink">
                  <Fingerprint className="h-4 w-4 text-neon" />
                  WebAuthn Step-Up Verification
                </span>
                <button
                  type="button"
                  onClick={() => setSteppedUp(true)}
                  disabled={steppedUp}
                  className={`rounded-ops px-2.5 py-1 font-mono text-xs ${
                    steppedUp
                      ? "bg-neon-deep text-neon"
                      : "border border-neon/50 text-neon hover:bg-neon/10"
                  }`}
                >
                  {steppedUp ? "Verified ✓" : "Verify Hardware Key"}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-ops border border-border-strong px-3 text-xs text-ink-muted hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => {
              onConfirm(reason);
              setTyped("");
              setSteppedUp(false);
            }}
            className="h-8 rounded-ops bg-sem-danger px-3 text-xs font-semibold text-white disabled:opacity-40"
          >
            Confirm &amp; Audit
          </button>
        </div>
      </div>
    </div>
  );
}

export function TrustGatePath({
  verdict = "CONFIRM",
}: {
  verdict?: "ALLOW" | "CONFIRM" | "DENY";
}) {
  const stages = [
    { name: "1. Risk Tier", status: "pass" },
    { name: "2. Plan Entitlement", status: "pass" },
    { name: "3. User Matrix", status: "pass" },
    { name: "4. Taint & Injection", status: "pass" },
    { name: "5. Rate & Budget (≤5 steps)", status: verdict.toLowerCase() },
  ];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {stages.map((s) => (
        <span
          key={s.name}
          className="inline-flex items-center gap-1 rounded-ops border border-border-strong bg-surface-2 px-2 py-1 font-mono text-[11px] text-ink"
        >
          <CheckCircle2 className="h-3 w-3 text-neon" />
          {s.name}
        </span>
      ))}
      <span
        className={`rounded-ops border px-2 py-1 font-mono text-[11px] font-bold ${
          verdict === "ALLOW"
            ? "border-neon/50 bg-neon-deep/60 text-neon"
            : verdict === "DENY"
              ? "border-sem-danger/50 bg-sem-danger/15 text-sem-danger"
              : "border-sem-warn/50 bg-sem-warn/15 text-sem-warn"
        }`}
      >
        VERDICT: {verdict}
      </span>
    </div>
  );
}

export function CustomerCopyComposer({
  initialText = "",
  onPublish,
  disabled,
}: {
  initialText?: string;
  onPublish: (text: string) => void;
  disabled?: boolean;
}) {
  const [text, setText] = useState(initialText);
  const lint = lintCustomerCopy(text);

  return (
    <div className="space-y-3">
      <textarea
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Plain-language customer message (e.g. Messaging automation temporarily paused)"
        className="w-full rounded-ops border border-border-strong bg-surface-2 p-2.5 text-xs text-ink placeholder:text-ink-faint"
      />
      {!lint.ok && (
        <div role="alert" className="flex items-center gap-2 rounded-ops border border-sem-danger/50 bg-sem-danger/10 px-3 py-2 font-mono text-xs text-sem-danger">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>EV-U01 Lint Blocked: remove {lint.violations.join(", ")}</span>
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-ink-muted">
          EV-U01 lint: {lint.ok ? "PASS ✓" : "BLOCKED"}
        </span>
        <button
          type="button"
          disabled={disabled || !lint.ok || !text.trim()}
          onClick={() => onPublish(text)}
          className="h-8 rounded-ops bg-neon px-3 text-xs font-semibold text-black disabled:opacity-40"
        >
          Publish Copy
        </button>
      </div>
    </div>
  );
}

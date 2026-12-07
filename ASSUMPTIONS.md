# Assumptions & Known Doc Conflicts

## Non-Doc Decisions (`ASSUMPTIONS`)
- **Incident status enum:** `open | investigating | mitigated | resolved`.
- **Hard ban role:** Requires `ops_trust` or `ops_admin`.
- **GDPR-delete enqueue:** Requires `ops_admin` + `X-Ops-Ticket` + type-to-confirm + WebAuthn step-up.
- **Banners / status page:** `ops_sre` and `ops_support` may publish banners (after EV-U01 lint).
- **Break-glass dual control:** Approver must be a different `ops_admin` than the requester.

## Known Doc Conflicts Preserved
1. **Two tier systems:** `ExecPath` (`tier0_deterministic` / `ModelTier`) and `ActuationTier` (`system_api`…`human_gate`) are kept as separate columns and never merged.
2. **Role names:** Uses `ops_*` (`INTERNAL_DASHBOARD`) with `PLAN02_ROLE_ALIAS` documented in `src/lib/rbac/roles.ts`.
3. **Endpoint aliases:** Mock router implements both API_DESIGN §12 and PLAN_02 path aliases (`/safety/queue` & `/safety/flagged`, `/cost/summary` & `/cost-margin`, `/traffic` & `/traffic/heatmap`).
4. **Actuator halt target:** Documented in `/kill-switches` footnote (`<200 ms` OPS_RUNBOOK vs `<50 ms` DEVICE_AUTOMATION vs `<25 ms` PLAN_05).
5. **Margin scenarios:** 65% offload mix and $4.19 / $17.94 COGS figures are marked `ILLUSTRATIVE` only.

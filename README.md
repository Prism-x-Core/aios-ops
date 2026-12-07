# PRISMX · OPS (Surface 3 — Internal Ops Dashboard)

Internal operations control plane for Prism-x staff (SRE, Support, Trust & Safety, Billing, ML Ops, Admin).

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3001](http://localhost:3001).

## Architecture & Swapping `HttpOpsApi`

- All UI components consume `OpsApi` via `useOpsApi()` in `src/lib/api/ops-api.ts`.
- By default (`NEXT_PUBLIC_OPS_API_MODE=mock`), `next.config.ts` rewrites `/v2/ops/*` to `/api/mock/v2/ops/*` backed by a deterministic seeded store (`seed 1337`).
- To connect a real Hono `/v2/ops/*` backend:
  1. Set `NEXT_PUBLIC_OPS_API_MODE=http` and `NEXT_PUBLIC_OPS_API_BASE=https://ops-api.internal`.
  2. `HttpOpsApi` (`src/lib/api/http/http-ops-api.ts`) sends `Authorization: Bearer <ops_jwt>`, `Idempotency-Key`, and `X-Ops-Ticket` headers against `/v2/ops/*` with zero UI changes.

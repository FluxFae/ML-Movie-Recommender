# ML Movie Recommender

Portfolio web application designed to showcase **Machine Learning (ML)** and **Small Language Model (SLM)** workflows—recommendations, review sentiment analysis, and conversational discovery—powered initially by the **TMDB API** and architected for zero-cost deployment on **Cloudflare Workers**.

## Architecture

- **Monorepo (`pnpm` workspaces):**
  - `packages/contracts`: Shared **Zod** schemas and TypeScript DTOs acting as the single source of truth between frontend and backend.
  - `backend/`: **Cloudflare Worker BFF** built with **Hono**. Proxies TMDB requests (keeping tokens server-side), applies short-TTL edge caching via Cloudflare Cache API, defines Hexagonal ports (`RecommendationProvider`, `ChatProvider`, `SentimentProvider`) implemented by both local stubs and the MLOps serving adapters, and serves the built SPA via Workers Static Assets.
  - `frontend/`: **React + Vite + TypeScript + Tailwind CSS v4 + TanStack Query**, styled with the **Flux** brand design system.

## Prerequisites

- **Node.js** `>= 22`
- **pnpm** `>= 10`
- A **TMDB v4 Read Access Token** (for Phase 2+ TMDB integration)

## Local Setup

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Configure local Worker environment variables:
   ```bash
   cp backend/.dev.vars.example backend/.dev.vars
   ```
   Add your `TMDB_READ_TOKEN` inside `backend/.dev.vars` (gitignored). The optional `MLOPS_*` variables in the same file connect the Worker to the live MLOps serving service; leave them unset to keep the local stub adapters.
3. Initialize the local Cloudflare D1 (SQLite) database:
   ```bash
   pnpm db:migrate:local
   ```
4. Run the backend Worker BFF and frontend dev server in separate terminals:
   ```bash
   pnpm dev:backend
   pnpm dev:frontend
   ```
   Vite proxies `/api/*` requests to `http://127.0.0.1:8787`.

## Scripts

- `pnpm lint` — Run ESLint across all workspace packages
- `pnpm format:check` — Verify Prettier formatting
- `pnpm typecheck` — Build contracts and typecheck all workspaces
- `pnpm test` — Run Vitest suites across contracts, backend, and frontend
- `pnpm build` — Build contracts, frontend bundle, and dry-run the Cloudflare Worker bundle
- `pnpm db:migrate:local` — Apply D1 SQLite migrations locally
- `pnpm db:migrate:remote` — Apply D1 SQLite migrations to the remote Cloudflare D1 database

## MLOps Serving Integration

The Worker consumes the deployed serving service (`https://mlops.fluxfae-dev.com`, repo
`prj-ml-movie-mlops`) through the projections documented in that repo's
`docs/app-handoff.md`:

- **Sentiment** — `POST /v1/sentiment` plus `GET /metrics` (sentiment metrics document,
  cached 5 minutes; a `metrics_unavailable` 404 keeps the ACL-IMDB preview metrics).
- **Recommendations** — `GET /v1/recommendations/{movie_id}`; neighbour and plot-similarity
  rows are hydrated from TMDB, exposing `provider: "ml-model"`, `modelVersion` and per-item
  `score`; `strategy: "none"` falls back to the TMDB recommendation provider.
- **Recommender evaluation metrics** — `GET /v1/recommendations/metrics` (raw
  `recommender_metrics.json`, cached 5 minutes) is projected to the K=10 camelCase slice and
  exposed by the app at `GET /api/recommendations/metrics`; a 404 `metrics_unavailable`
  (unconfigured or upstream 404) makes the evaluation panel fall back to the bundled dossier
  block.
- **Plot chat** — `POST /v1/chat` (`topK` is sent as `top_k`); transient 503 codes
  (`generation_unavailable`, `embedding_unavailable`, `database_unavailable`) are retried
  once; the chat `provider` label is read from the service wire. Live chat requires the MLOps
  service to serve that additive `provider` field.
- **Degradation** — MLOps failures answer typed `ApiError` envelopes: `MLOPS_TIMEOUT`
  (504), `MLOPS_UNREACHABLE` (503), `MLOPS_INVALID_RESPONSE` (502), and upstream envelope
  codes preserved with status 503 or 502. `GET /api/health` includes an `mlops` readiness
  block (`configured`, `ready`, `pending`) from a bounded `GET /ready` probe.

When `MLOPS_BASE_URL` and `MLOPS_API_KEY` are not both set, the Worker keeps the local stubs
and the TMDB recommendation provider.

## CI/CD & Production Deployment

- **Custom Domain & Access Enforcement:** `backend/wrangler.jsonc` binds the Worker to `movie.fluxfae-dev.com` (`custom_domain: true`) and disables `workers_dev` (`workers_dev: false`) so all production traffic routes through Cloudflare Access. In `APP_ENV=production`, every `/api/*` endpoint (except `/api/health`) requires a valid `RS256` `Cf-Access-Jwt-Assertion` header or `CF_Authorization` cookie verified against `${CF_ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`.
- **Cloudflare Worker Secrets / Vars:**
  - `TMDB_READ_TOKEN` (Worker secret via `wrangler secret put TMDB_READ_TOKEN`)
  - `CF_ACCESS_TEAM_DOMAIN` (`https://<your-team>.cloudflareaccess.com`, Worker secret or `wrangler.jsonc` `vars`)
  - `CF_ACCESS_AUD` (Cloudflare Access Application AUD tag, Worker secret or `wrangler.jsonc` `vars`)
  - `MLOPS_BASE_URL` (`vars` in `wrangler.jsonc`, `https://mlops.fluxfae-dev.com`; override with `wrangler secret put` only if the service moves)
  - `MLOPS_API_KEY` (Worker secret: bearer the MLOps service expects)
  - `MLOPS_CF_ACCESS_CLIENT_ID`, `MLOPS_CF_ACCESS_CLIENT_SECRET` (Worker secrets: Cloudflare Access service token `movie-worker2` presented to the MLOps edge)
- **GitHub Actions Secrets:**
  - `CLOUDFLARE_API_TOKEN` (with `Workers Scripts: Edit` and `D1: Edit` permissions)
  - `CLOUDFLARE_ACCOUNT_ID`
- **CI (`.github/workflows/ci.yml`):** Runs `lint`, `format:check`, `typecheck`, `test`, and `build` on pull requests and feature branch pushes.
- **Deploy (`.github/workflows/deploy.yml`):** Runs verification, builds all workspaces, applies remote D1 migrations (`wrangler d1 migrations apply ml-movie-db --remote`), and deploys to Cloudflare Workers on `main`.

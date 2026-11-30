# ML Movie Recommender

Portfolio web application designed to showcase **Machine Learning (ML)** and **Small Language Model (SLM)** workflows—recommendations, review sentiment analysis, and conversational discovery—powered initially by the **TMDB API** and architected for zero-cost deployment on **Cloudflare Workers**.

## Architecture

- **Monorepo (`pnpm` workspaces):**
  - `packages/contracts`: Shared **Zod** schemas and TypeScript DTOs acting as the single source of truth between frontend and backend.
  - `backend/`: **Cloudflare Worker BFF** built with **Hono**. Proxies TMDB requests (keeping tokens server-side), applies short-TTL edge caching via Cloudflare Cache API, defines Hexagonal ports (`RecommendationProvider`, `ChatProvider`) for future ML/SLM services, and serves the built SPA via Workers Static Assets.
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
   Add your `TMDB_READ_TOKEN` inside `backend/.dev.vars` (gitignored).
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

## CI/CD

- **CI (`.github/workflows/ci.yml`):** Runs `lint`, `typecheck`, `test`, and `build` on pull requests and feature branch pushes.
- **Deploy (`.github/workflows/deploy.yml`):** Runs the full verification pipeline on `main` and deploys to Cloudflare Workers via Wrangler (`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets required).

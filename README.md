# ML Movie

A movie discovery web app that showcases **Machine Learning** and **Small Language Model** features end to end: personalised recommendations, review sentiment analysis and a plot RAG chat — served from a single Cloudflare Worker at zero infrastructure cost.

![ML Movie catalog](assets/screenshots/homepage-ml-movie-recommender.webp)

## What it does

- **Catalog** — browse TMDB movies in a genre-diversified, paginated grid.
- **Recommendations** — item-to-item neighbours from the recommender service, with per-candidate scores and offline evaluation evidence (`Precision@K`, `Recall@K`, `NDCG@K`).
- **Review & sentiment** — write a review and let the sentiment model score its tone before you save it.
- **Plot RAG chat** — ask questions about a film's plot and get answers backed by retrieved passages with their cosine similarity scores.
- **User settings** — profile, watchlist, favourites and saved reviews persisted in Cloudflare D1.

## Screenshots

| Suggestions & evaluation                                         | Review & sentiment                                                        | Plot RAG retrieval                                                         |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| ![Recommendations](assets/screenshots/ml-recommender-panel.webp) | ![Review sentiment](assets/screenshots/ml-review-sentiment-ml-movie.webp) | ![Plot RAG chunks](assets/screenshots/retrieved-plot-chunks-ml-movie.webp) |

## The ML behind it

This repository is the application: the React frontend plus the Cloudflare Worker backend, which keeps every model call behind typed ports (`RecommendationProvider`, `ChatProvider`, `SentimentProvider`).

The data and model side lives in the public **[ML Movie Dataset](https://github.com/FluxFae/ML-Movie-Dataset)** repository, and all model inference runs in the **ML Movie MLOps** serving layer — sentiment scoring, recommendation neighbours and the plot RAG endpoints.

Joining those pieces is the whole point: this app, the dataset and the model are meant to be wired into one working product, so standing up the MLOps serving layer that connects them is the exercise. The Worker BFF talks to that layer through the typed ports and falls back to deterministic local stubs when it is not configured, so the app runs end to end with no ML infrastructure at all while you build it.

## Architecture

| Package              | Role                                                                                                                                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend/`          | React 19 + Vite + TypeScript + Tailwind CSS v4 + TanStack Query                                                                                                                                                                                   |
| `backend/`           | Cloudflare Worker BFF on Hono: proxies TMDB (keeping the token server-side), owns the `RecommendationProvider` / `ChatProvider` / `SentimentProvider` ports, stores user data in D1 SQLite and serves the built SPA through Workers Static Assets |
| `packages/contracts` | Shared Zod schemas and TypeScript DTOs — the single source of truth for both sides                                                                                                                                                                |

## Getting started

Prerequisites: Node.js `>= 22`, pnpm `>= 10`, and a **TMDB v4 Read Access Token**.

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Create the local Worker environment file from `backend/.dev.vars.example` and add your `TMDB_READ_TOKEN`. The optional `MLOPS_*` variables connect the live MLOps service — leave them unset to keep the local stub adapters.
3. Apply the local D1 migrations:
   ```bash
   pnpm db:migrate:local
   ```
4. Start the Worker BFF and the frontend dev server in separate terminals:
   ```bash
   pnpm dev:backend
   pnpm dev:frontend
   ```
   Vite proxies `/api/*` to `http://127.0.0.1:8787`; the app runs at `http://localhost:5173`.

### Scripts

- `pnpm lint` — ESLint across all workspace packages
- `pnpm format:check` — Prettier check
- `pnpm typecheck` — typecheck every workspace
- `pnpm test` — Vitest suites for contracts, backend and frontend
- `pnpm build` — build contracts, the SPA bundle and a Worker dry run

## Production notes

The Worker binds to a custom domain behind **Cloudflare Access**, so in production every `/api/*` endpoint except `/api/health` requires a verified `Cf-Access-Jwt-Assertion`. The sidebar's **Log out** control ends that Access session: set the frontend environment variable `VITE_CF_ACCESS_TEAM_DOMAIN` (a bare team name such as `fluxfae`, even one containing dots such as `flux.fae`, or a full `https://<team>.cloudflareaccess.com`) to sign out through your team login page; leave it unset and the browser uses the same-origin `/cdn-cgi/access/logout` endpoint.

## Data & attribution

Movie metadata and artwork come from TMDB. This product uses the TMDb API but is not endorsed or certified by TMDb.

## Built with Gentle Shell

This project was built with **Gentle Shell**.

<a href="https://github.com/Gentleman-Programming/gentle-ai">
  <img width="220" src="https://raw.githubusercontent.com/Gentleman-Programming/gentle-ai/main/docs/assets/brand/built-with-gentle-ai.png" alt="Built with Gentle-AI" />
</a>
